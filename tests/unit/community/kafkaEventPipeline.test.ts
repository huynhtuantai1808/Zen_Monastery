import { describe, expect, it, vi } from 'vitest';
import { Partitioners } from 'kafkajs';
import {
  buildKafkaProducerConfig,
  createEventBus,
  waitForGroupCoordinator,
} from '../../../server/src/infrastructure/kafkaEventPipeline';

describe('KafkaEventPipeline Coordinator Warmup & Partitioner (T043, T044)', () => {
  it('configures explicit DefaultPartitioner on KafkaJS producer to prevent v2 warning', () => {
    const config = buildKafkaProducerConfig();
    expect(config.allowAutoTopicCreation).toBe(true);
    expect(config.createPartitioner).toBe(Partitioners.DefaultPartitioner);
  });

  it('retries transient "The group coordinator is not available" errors until coordinator is ready', async () => {
    let calls = 0;
    const mockAdmin = {
      describeGroups: vi.fn(async () => {
        calls++;
        if (calls < 3) {
          throw new Error('The group coordinator is not available');
        }
        return { groups: [] };
      }),
    };

    const sleepMock = vi.fn(async () => {});
    await waitForGroupCoordinator(mockAdmin, 'sanctuary-relay-group', {
      maxAttempts: 5,
      baseDelayMs: 10,
      sleep: sleepMock,
    });

    expect(mockAdmin.describeGroups).toHaveBeenCalledTimes(3);
    expect(mockAdmin.describeGroups).toHaveBeenCalledWith(['sanctuary-relay-group']);
    expect(sleepMock).toHaveBeenCalledTimes(2);
  });

  it('throws after maxAttempts if GroupCoordinator stays unavailable', async () => {
    const mockAdmin = {
      describeGroups: vi.fn(async () => {
        throw new Error('The group coordinator is not available');
      }),
    };

    await expect(
      waitForGroupCoordinator(mockAdmin, 'sanctuary-relay-group', {
        maxAttempts: 3,
        baseDelayMs: 5,
        sleep: async () => {},
      })
    ).rejects.toThrow('The group coordinator is not available');

    expect(mockAdmin.describeGroups).toHaveBeenCalledTimes(3);
  });

  it('falls back cleanly to InMemoryEventPipeline when Kafka startup fails', async () => {
    const prevEnabled = process.env.KAFKA_ENABLED;
    process.env.KAFKA_ENABLED = 'true';

    try {
      const failingFactory = () => ({
        mode: 'KAFKA' as const,
        start: vi.fn(async () => {
          throw new Error('The group coordinator is not available');
        }),
        close: vi.fn(async () => {}),
        publishPresenceBatch: vi.fn(async () => {}),
        publishChatEvent: vi.fn(async () => {}),
        publishLifecycleEvent: vi.fn(async () => {}),
        subscribePresenceBatch: vi.fn(),
        subscribeChatEvent: vi.fn(),
        subscribeLifecycleEvent: vi.fn(),
      });

      const bus = await createEventBus(failingFactory);
      expect(bus.mode).toBe('IN_MEMORY');
    } finally {
      if (prevEnabled === undefined) {
        delete process.env.KAFKA_ENABLED;
      } else {
        process.env.KAFKA_ENABLED = prevEnabled;
      }
    }
  });
});
