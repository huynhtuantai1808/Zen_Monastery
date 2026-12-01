import type { CharacterAppearance } from '../../types/game';
import type { CoalescedPresenceUpdate } from '../domain/eventCoalescer';
import type { OutboundVoiceRoutingPolicy } from '../domain/proximityVoice';
import type {
  ChatMessage,
  CommunityConnectionState,
  EphemeralPlayerSession,
  PlayerTransform,
  VoiceScope,
  WebRtcSignalType,
} from '../domain/entities';

export type ClientToServerFrame =
  | {
      type: 'join';
      sessionId: string;
      appearance: CharacterAppearance;
      transform: PlayerTransform;
    }
  | { type: 'heartbeat'; sessionId: string }
  | { type: 'move'; sessionId: string; transform: PlayerTransform }
  | { type: 'chat_public'; sessionId: string; text: string }
  | { type: 'chat_direct'; sessionId: string; toSessionId: string; text: string }
  | {
      type: 'voice_state';
      sessionId: string;
      publicMicEnabled: boolean;
      activeDirectPeerId: string | null;
      isSpeaking: boolean;
    }
  | {
      type: 'webrtc_signal';
      sessionId: string;
      toSessionId: string;
      scope: VoiceScope;
      signalType: WebRtcSignalType;
      payload: string | null;
    };

export type ServerToClientFrame =
  | {
      type: 'world_snapshot';
      selfSessionId: string;
      players: EphemeralPlayerSession[];
      recentMessages: ChatMessage[];
      graceTimeoutMs: number;
    }
  | { type: 'player_joined'; player: EphemeralPlayerSession }
  | { type: 'presence_batch'; updates: CoalescedPresenceUpdate[] }
  | { type: 'player_grace'; sessionId: string; disconnectedAt: number }
  | { type: 'player_expired'; sessionId: string }
  | { type: 'chat_public'; message: ChatMessage }
  | { type: 'chat_direct'; message: ChatMessage }
  | {
      type: 'webrtc_signal';
      fromSessionId: string;
      scope: VoiceScope;
      signalType: WebRtcSignalType;
      payload: string | null;
    }
  | { type: 'validation_error'; code: string; message: string };

export interface CommunityTransportPort {
  connect(onFrame: (frame: ServerToClientFrame) => void, onStateChange: (state: CommunityConnectionState) => void): void;
  send(frame: ClientToServerFrame): void;
  disconnect(): void;
}

export interface VoiceMediaPort {
  enableMicrophone(): Promise<boolean>;
  disableMicrophone(): void;
  setOutboundRouting(policy: OutboundVoiceRoutingPolicy): void;
  syncPeers(activePeerIds: string[], localSessionId: string): void;
  handleSignal(
    fromSessionId: string,
    scope: VoiceScope,
    signalType: WebRtcSignalType,
    payload: string | null
  ): Promise<void>;
  setPeerAudioGain(peerSessionId: string, gain: number): void;
  removePeer(peerSessionId: string): void;
  dispose(): void;
}
