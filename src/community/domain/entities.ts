import type { CharacterAppearance, GenderType, RobeColorType, HairStyleType, AccessoryType } from '../../types/game';

export const COMMON_SPACE_ID = 'sanctuary:global' as const;
export const DEFAULT_SESSION_GRACE_MS = 600_000; // 10 minutes
export const DEFAULT_SWEEP_INTERVAL_MS = 15_000;
export const MAX_CHAT_LENGTH = 240;
export const MAX_NAME_LENGTH = 24;
export const MAX_SIGNAL_PAYLOAD_BYTES = 16_384;
export const MAX_PUBLIC_HISTORY = 100;
export const LEGACY_DEFAULT_MONK_NAME = 'Tuệ Minh';

export const SANCTUARY_BOUNDS = {
  minX: -51.5,
  maxX: 51.5,
  minY: -2.0,
  maxY: 18.0,
  minZ: -58.0,
  maxZ: 96.0,
} as const;

export type MonkPose = 'STAND' | 'LIE_DOWN' | 'SIT_EDGE' | 'INCENSE_BOW';
export type PresenceStatus = 'ACTIVE' | 'DISCONNECTED_GRACE';
export type ChatChannel = 'COMMUNITY' | 'DIRECT';
export type VoiceScope = 'PROXIMITY' | 'DIRECT';
export type WebRtcSignalType =
  | 'offer'
  | 'answer'
  | 'ice'
  | 'call_request'
  | 'call_accept'
  | 'call_reject'
  | 'call_end';

export const VALID_POSES: readonly MonkPose[] = ['STAND', 'LIE_DOWN', 'SIT_EDGE', 'INCENSE_BOW'];
export const VALID_GENDERS: readonly GenderType[] = ['male', 'female'];
export const VALID_ROBE_COLORS: readonly RobeColorType[] = ['lam', 'nau', 'xam', 'bach'];
export const VALID_HAIR_STYLES: readonly HairStyleType[] = ['short', 'bun', 'shaved'];
export const VALID_ACCESSORIES: readonly AccessoryType[] = ['beads', 'bag', 'hat', 'none'];
export const VALID_SIGNAL_TYPES: readonly WebRtcSignalType[] = [
  'offer',
  'answer',
  'ice',
  'call_request',
  'call_accept',
  'call_reject',
  'call_end',
];

export interface PlayerTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pose: MonkPose;
  isMoving: boolean;
}

export interface PlayerVoiceState {
  publicMicEnabled: boolean;
  activeDirectPeerId: string | null;
  isSpeaking: boolean;
}

export interface EphemeralPlayerSession {
  sessionId: string;
  spaceId: typeof COMMON_SPACE_ID;
  appearance: CharacterAppearance;
  transform: PlayerTransform;
  voiceState: PlayerVoiceState;
  status: PresenceStatus;
  lastActiveAt: number;
  disconnectedAt: number | null;
}

export interface ChatMessage {
  id: string;
  channel: ChatChannel;
  fromSessionId: string;
  fromName: string;
  toSessionId: string | null;
  text: string;
  sentAt: number;
}

export type DirectCallStatus = 'IDLE' | 'RINGING_OUT' | 'RINGING_IN' | 'CONNECTED';

export interface DirectVoiceCallSession {
  peerSessionId: string;
  peerName: string;
  status: DirectCallStatus;
  isSelfMuted: boolean;
  isPeerMuted: boolean;
}

export interface ValidatedWebRtcSignal {
  fromSessionId: string;
  toSessionId: string;
  scope: VoiceScope;
  signalType: WebRtcSignalType;
  payload: string | null;
}

export type CommunityConnectionState = 'OFFLINE_SOLO' | 'CONNECTING' | 'CONNECTED';
