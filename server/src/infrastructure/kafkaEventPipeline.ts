import { Kafka, logLevel, type Consumer, type Producer } from 'kafkajs';
import type { ChatMessage } from '../../../src/community/domain/entities';
import type { CoalescedPresenceUpdate } from '../../../src/community/domain/eventCoalescer';
import type { EventBusPort, SessionLifecycleEvent } from '../application/ports';

export const TOPIC_PRESENCE = 'sanctuary.presence.events';
export const TOPIC_CHAT = 'sanctuary.chat.events';
export const TOPIC_LIFECYCLE = 'sanctuary.session.lifecycle';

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
  private presenceHandlers: Array<(updates: CoalescedPresenceUpdate[]) => void> = [];
  private chatHandlers: Array<(message: ChatMessage) => void> = [];
  private lifecycleHandlers: Array<(event: SessionLifecycleEvent) => void> = [];

  constructor(brokers: string[]) {
    this.kafka = new Kafka({
      clientId: 'tinh-tam-sanctuary-relay',
      brokers,
      logLevel: logLevel.WARN,
    });
    this.producer = this.kafka.producer({ allowAutoTopicCreation: true });
    this.consumer = this.kafka.consumer({
      groupId: `sanctuary-relay-${process.pid}-${Date.now()}`,
    });
  }

  public async start(): Promise<void> {
    const admin = this.kafka.admin();
    await admin.connect();
    await admin.createTopics({
      waitForLeaders: true,
      topics: [
        { topic: TOPIC_PRESENCE, numPartitions: 3, replicationFactor: 1 },
        { topic: TOPIC_CHAT, numPartitions: 1, replicationFactor: 1 },
        { topic: TOPIC_LIFECYCLE, numPartitions: 1, replicationFactor: 1 },
      ],
    });
    await admin.disconnect();

    await this.producer.connect();
    await this.consumer.connect();
    await this.consumer.subscribe({ topic: TOPIC_PRESENCE, fromBeginning: false });
    await this.consumer.subscribe({ topic: TOPIC_CHAT, fromBeginning: false });
    await this.consumer.subscribe({ topic: TOPIC_LIFECYCLE, fromBeginning: false });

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
  }

  public async close(): Promise<void> {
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

export async function createEventBus(): Promise<EventBusPort> {
  const kafkaEnabled = process.env.KAFKA_ENABLED === 'true';
  const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (kafkaEnabled && brokers.length > 0) {
    const kafkaBus = new KafkaEventPipeline(brokers);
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
