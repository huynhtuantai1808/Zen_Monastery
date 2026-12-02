import {
  Kafka,
  logLevel,
  Partitioners,
  type Consumer,
  type Producer,
  type ProducerConfig,
} from 'kafkajs';
import type { ChatMessage } from '../../../src/community/domain/entities';
import type { CoalescedPresenceUpdate } from '../../../src/community/domain/eventCoalescer';
import type { EventBusPort, SessionLifecycleEvent } from '../application/ports';

export const TOPIC_PRESENCE = 'sanctuary.presence.events';
export const TOPIC_CHAT = 'sanctuary.chat.events';
export const TOPIC_LIFECYCLE = 'sanctuary.session.lifecycle';

export interface CoordinatorWarmupOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * Explicit KafkaJS v2 producer configuration using DefaultPartitioner
 * to eliminate the legacy partitioner warning on startup.
 */
export function buildKafkaProducerConfig(): ProducerConfig {
  return {
    allowAutoTopicCreation: true,
    createPartitioner: Partitioners.DefaultPartitioner,
  };
}

/**
 * Polls GroupCoordinator readiness via Admin.describeGroups before starting
 * the consumer loop, preventing cold-start "The group coordinator is not available" errors
 * while __consumer_offsets completes initial leader election.
 */
export async function waitForGroupCoordinator(
  admin: { describeGroups(groupIds: string[]): Promise<unknown> },
  groupId: string,
  options: CoordinatorWarmupOptions = {}
): Promise<void> {
  const maxAttempts = options.maxAttempts ?? 12;
  const baseDelayMs = options.baseDelayMs ?? 300;
  const sleep =
    options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await admin.describeGroups([groupId]);
      return;
    } catch (err) {
      lastErr = err;
      if (attempt === maxAttempts) break;
      await sleep(Math.min(2_000, baseDelayMs * attempt));
    }
  }
  throw lastErr instanceof Error
    ? lastErr
    : new Error(String(lastErr ?? 'Kafka GroupCoordinator unavailable'));
}

const REQUIRED_TOPICS = [
  { topic: TOPIC_PRESENCE, numPartitions: 3, replicationFactor: 1 },
  { topic: TOPIC_CHAT, numPartitions: 1, replicationFactor: 1 },
  { topic: TOPIC_LIFECYCLE, numPartitions: 1, replicationFactor: 1 },
];

/**
 * Checks existing topics via Admin.listTopics() first and creates only missing topics
 * so restarts do not emit noisy KafkaJS "Topic creation errors" on pre-existing topics.
 */
export async function ensureRequiredTopics(admin: {
  listTopics(): Promise<string[]>;
  createTopics(options: {
    waitForLeaders?: boolean;
    topics: Array<{ topic: string; numPartitions: number; replicationFactor: number }>;
  }): Promise<boolean>;
}): Promise<void> {
  const existing = new Set(await admin.listTopics());
  const missing = REQUIRED_TOPICS.filter((t) => !existing.has(t.topic));
  if (missing.length === 0) return;

  await admin.createTopics({
    waitForLeaders: true,
    topics: missing,
  });
}

class InMemoryEventPipeline implements EventBusPort {
  public readonly mode = 'IN_MEMORY' as const;
  private presenceHandlers: Array<(updates: CoalescedPresenceUpdate[]) => void> = [];
  private chatHandlers: Array<(message: ChatMessage) => void> = [];
  private lifecycleHandlers: Array<(event: SessionLifecycleEvent) => void> = [];

  public async start(): Promise<void> {}
  public async close(): Promise<void> {}

  public async publishPresenceBatch(updates: CoalescedPresenceUpdate[]): Promise<void> {
    if (updates.length === 0) return;
    for (const h of this.presenceHandlers) h(updates);
  }

  public async publishChatEvent(message: ChatMessage): Promise<void> {
    for (const h of this.chatHandlers) h(message);
  }

  public async publishLifecycleEvent(event: SessionLifecycleEvent): Promise<void> {
    for (const h of this.lifecycleHandlers) h(event);
  }

  public subscribePresenceBatch(handler: (updates: CoalescedPresenceUpdate[]) => void): void {
    this.presenceHandlers.push(handler);
  }

  public subscribeChatEvent(handler: (message: ChatMessage) => void): void {
    this.chatHandlers.push(handler);
  }

  public subscribeLifecycleEvent(handler: (event: SessionLifecycleEvent) => void): void {
    this.lifecycleHandlers.push(handler);
  }
}

class KafkaEventPipeline implements EventBusPort {
  public readonly mode = 'KAFKA' as const;
  private readonly kafka: Kafka;
  private readonly producer: Producer;
  private readonly consumer: Consumer;
  private readonly groupId: string;
  private presenceHandlers: Array<(updates: CoalescedPresenceUpdate[]) => void> = [];
  private chatHandlers: Array<(message: ChatMessage) => void> = [];
  private lifecycleHandlers: Array<(event: SessionLifecycleEvent) => void> = [];
  private removeCrashListener: (() => void) | null = null;

  constructor(brokers: string[]) {
    this.groupId = `sanctuary-relay-${process.pid}-${Date.now()}`;
    this.kafka = new Kafka({
      clientId: 'tinh-tam-sanctuary-relay',
      brokers,
      logLevel: logLevel.WARN,
      retry: {
        initialRetryTime: 300,
        retries: 10,
        maxRetryTime: 3_000,
      },
    });
    this.producer = this.kafka.producer(buildKafkaProducerConfig());
    this.consumer = this.kafka.consumer({
      groupId: this.groupId,
      retry: {
        initialRetryTime: 300,
        retries: 10,
        maxRetryTime: 3_000,
        restartOnFailure: async () => true,
      },
    });
  }

  public async start(): Promise<void> {
    const admin = this.kafka.admin();
    await admin.connect();
    try {
      await ensureRequiredTopics(admin);
      await waitForGroupCoordinator(admin, this.groupId);
    } finally {
      await admin.disconnect().catch(() => {});
    }

    await this.producer.connect();
    await this.consumer.connect();
    await this.consumer.subscribe({ topic: TOPIC_PRESENCE, fromBeginning: false });
    await this.consumer.subscribe({ topic: TOPIC_CHAT, fromBeginning: false });
    await this.consumer.subscribe({ topic: TOPIC_LIFECYCLE, fromBeginning: false });

    let offJoin: () => void = () => {};
    let offStartupCrash: () => void = () => {};
    const joinReady = new Promise<void>((resolve, reject) => {
      let settled = false;
      offJoin = this.consumer.on(this.consumer.events.GROUP_JOIN, () => {
        if (settled) return;
        settled = true;
        offJoin();
        offStartupCrash();
        resolve();
      });
      offStartupCrash = this.consumer.on(this.consumer.events.CRASH, (event) => {
        if (settled) return;
        settled = true;
        offJoin();
        offStartupCrash();
        reject(event.payload.error);
      });
    });

    this.removeCrashListener = this.consumer.on(this.consumer.events.CRASH, (event) => {
      console.error('[KafkaConsumer] Consumer crashed:', event.payload.error?.message ?? event.payload.error);
    });

    try {
      await this.consumer.run({
        eachMessage: async ({ topic, message }) => {
          if (!message.value) return;
          try {
            const parsed = JSON.parse(message.value.toString('utf8'));
            if (topic === TOPIC_PRESENCE) {
              const batch = parsed as CoalescedPresenceUpdate[];
              for (const h of this.presenceHandlers) h(batch);
            } else if (topic === TOPIC_CHAT) {
              const chatMsg = parsed as ChatMessage;
              for (const h of this.chatHandlers) h(chatMsg);
            } else if (topic === TOPIC_LIFECYCLE) {
              const lifeEvent = parsed as SessionLifecycleEvent;
              for (const h of this.lifecycleHandlers) h(lifeEvent);
            }
          } catch (err) {
            console.error('[KafkaConsumer] Failed to parse message:', err);
          }
        },
      });

      await joinReady;
    } finally {
      offJoin();
      offStartupCrash();
    }
  }

  public async close(): Promise<void> {
    this.removeCrashListener?.();
    this.removeCrashListener = null;
    await this.consumer.disconnect();
    await this.producer.disconnect();
  }

  public async publishPresenceBatch(updates: CoalescedPresenceUpdate[]): Promise<void> {
    if (updates.length === 0) return;
    await this.producer.send({
      topic: TOPIC_PRESENCE,
      messages: [
        {
          key: 'global-batch',
          value: JSON.stringify(updates),
        },
      ],
    });
  }

  public async publishChatEvent(message: ChatMessage): Promise<void> {
    const key =
      message.channel === 'DIRECT' && message.toSessionId
        ? [message.fromSessionId, message.toSessionId].sort().join(':')
        : 'global';
    await this.producer.send({
      topic: TOPIC_CHAT,
      messages: [{ key, value: JSON.stringify(message) }],
    });
  }

  public async publishLifecycleEvent(event: SessionLifecycleEvent): Promise<void> {
    const key = event.kind === 'JOINED' ? event.player.sessionId : event.sessionId;
    await this.producer.send({
      topic: TOPIC_LIFECYCLE,
      messages: [{ key, value: JSON.stringify(event) }],
    });
  }

  public subscribePresenceBatch(handler: (updates: CoalescedPresenceUpdate[]) => void): void {
    this.presenceHandlers.push(handler);
  }

  public subscribeChatEvent(handler: (message: ChatMessage) => void): void {
    this.chatHandlers.push(handler);
  }

  public subscribeLifecycleEvent(handler: (event: SessionLifecycleEvent) => void): void {
    this.lifecycleHandlers.push(handler);
  }
}

export async function createEventBus(
  kafkaPipelineFactory: (brokers: string[]) => EventBusPort = (brokers) =>
    new KafkaEventPipeline(brokers)
): Promise<EventBusPort> {
  const kafkaEnabled = process.env.KAFKA_ENABLED === 'true';
  const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (kafkaEnabled && brokers.length > 0) {
    const kafkaBus = kafkaPipelineFactory(brokers);
    try {
      await kafkaBus.start();
      console.info(`[EventBus] Connected to Apache Kafka brokers: ${brokers.join(', ')}`);
      return kafkaBus;
    } catch (err) {
      console.warn(
        '[EventBus] Kafka unavailable, falling back to InMemoryEventPipeline:',
        err instanceof Error ? err.message : err
      );
      try {
        await kafkaBus.close();
      } catch {
        // Ignore cleanup errors on failed init
      }
    }
  }

  const memoryBus = new InMemoryEventPipeline();
  await memoryBus.start();
  console.info('[EventBus] Running in InMemoryEventPipeline fallback mode (set KAFKA_ENABLED=true for Kafka)');
  return memoryBus;
}
