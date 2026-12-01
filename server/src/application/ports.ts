import type { ChatMessage, EphemeralPlayerSession } from '../../../src/community/domain/entities';
import type { CoalescedPresenceUpdate } from '../../../src/community/domain/eventCoalescer';

export type SessionLifecycleEvent =
  | { kind: 'JOINED'; player: EphemeralPlayerSession; wasReconnect: boolean }
  | { kind: 'DISCONNECTED_GRACE'; sessionId: string; disconnectedAt: number }
  | { kind: 'EXPIRED'; sessionId: string };

export interface EventBusPort {
  readonly mode: 'KAFKA' | 'IN_MEMORY';
  start(): Promise<void>;
  close(): Promise<void>;
  publishPresenceBatch(updates: CoalescedPresenceUpdate[]): Promise<void>;
  publishChatEvent(message: ChatMessage): Promise<void>;
  publishLifecycleEvent(event: SessionLifecycleEvent): Promise<void>;
  subscribePresenceBatch(handler: (updates: CoalescedPresenceUpdate[]) => void): void;
  subscribeChatEvent(handler: (message: ChatMessage) => void): void;
  subscribeLifecycleEvent(handler: (event: SessionLifecycleEvent) => void): void;
}
