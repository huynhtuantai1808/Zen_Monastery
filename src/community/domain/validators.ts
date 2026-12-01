import type { CharacterAppearance, GenderType, RobeColorType, HairStyleType, AccessoryType } from '../../types/game';
import {
  MAX_CHAT_LENGTH,
  MAX_NAME_LENGTH,
  MAX_SIGNAL_PAYLOAD_BYTES,
  SANCTUARY_BOUNDS,
  VALID_ACCESSORIES,
  VALID_GENDERS,
  VALID_HAIR_STYLES,
  VALID_POSES,
  VALID_ROBE_COLORS,
  VALID_SIGNAL_TYPES,
  type MonkPose,
  type PlayerTransform,
  type PlayerVoiceState,
  type ValidatedWebRtcSignal,
  type VoiceScope,
  type WebRtcSignalType,
} from './entities';

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: string; reason: string };

const SESSION_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

function normalizeYaw(yaw: number): number {
  let wrapped = yaw % (Math.PI * 2);
  if (wrapped > Math.PI) wrapped -= Math.PI * 2;
  if (wrapped < -Math.PI) wrapped += Math.PI * 2;
  return wrapped;
}

export function sanitizePlainText(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    // Replace ASCII C0/C1 control characters with space and drop angle brackets (<, >)
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      out += ' ';
    } else if (code !== 60 && code !== 62) {
      out += raw[i];
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function validateSessionId(raw: unknown): ValidationResult<string> {
  if (typeof raw !== 'string') {
    return { ok: false, code: 'INVALID_SESSION_ID', reason: 'Session ID must be a string' };
  }
  const trimmed = raw.trim();
  if (!SESSION_ID_REGEX.test(trimmed)) {
    return {
      ok: false,
      code: 'INVALID_SESSION_ID',
      reason: 'Session ID must match ^[a-zA-Z0-9_-]{8,64}$',
    };
  }
  return { ok: true, value: trimmed };
}

export function validatePlayerAppearance(raw: unknown): ValidationResult<CharacterAppearance> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, code: 'INVALID_APPEARANCE', reason: 'Appearance must be an object' };
  }
  const obj = raw as Record<string, unknown>;

  if (typeof obj.name !== 'string') {
    return { ok: false, code: 'INVALID_NAME', reason: 'Character name must be a string' };
  }
  const cleanName = sanitizePlainText(obj.name).slice(0, MAX_NAME_LENGTH).trim();
  const finalName = cleanName.length > 0 ? cleanName : 'Hành Giả';

  const gender: GenderType = VALID_GENDERS.includes(obj.gender as GenderType)
    ? (obj.gender as GenderType)
    : 'male';
  const robeColor: RobeColorType = VALID_ROBE_COLORS.includes(obj.robeColor as RobeColorType)
    ? (obj.robeColor as RobeColorType)
    : 'lam';
  const hairStyle: HairStyleType = VALID_HAIR_STYLES.includes(obj.hairStyle as HairStyleType)
    ? (obj.hairStyle as HairStyleType)
    : 'short';
  const accessory: AccessoryType = VALID_ACCESSORIES.includes(obj.accessory as AccessoryType)
    ? (obj.accessory as AccessoryType)
    : 'beads';

  return {
    ok: true,
    value: {
      name: finalName,
      gender,
      robeColor,
      hairStyle,
      accessory,
    },
  };
}

export function validatePositionUpdate(raw: unknown): ValidationResult<PlayerTransform> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, code: 'INVALID_TRANSFORM', reason: 'Transform must be an object' };
  }
  const obj = raw as Record<string, unknown>;
  const { x, y, z, yaw, pose, isMoving } = obj;

  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    typeof z !== 'number' ||
    typeof yaw !== 'number' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(z) ||
    !Number.isFinite(yaw)
  ) {
    return {
      ok: false,
      code: 'NON_FINITE_COORDINATE',
      reason: 'Coordinates and yaw must be finite numbers',
    };
  }

  const safePose: MonkPose = VALID_POSES.includes(pose as MonkPose) ? (pose as MonkPose) : 'STAND';

  return {
    ok: true,
    value: {
      x: clamp(x, SANCTUARY_BOUNDS.minX, SANCTUARY_BOUNDS.maxX),
      y: clamp(y, SANCTUARY_BOUNDS.minY, SANCTUARY_BOUNDS.maxY),
      z: clamp(z, SANCTUARY_BOUNDS.minZ, SANCTUARY_BOUNDS.maxZ),
      yaw: normalizeYaw(yaw),
      pose: safePose,
      isMoving: Boolean(isMoving),
    },
  };
}

export function validateChatMessage(raw: unknown, maxLength = MAX_CHAT_LENGTH): ValidationResult<string> {
  if (typeof raw !== 'string') {
    return { ok: false, code: 'INVALID_CHAT_TYPE', reason: 'Tin nhắn phải là chuỗi ký tự' };
  }
  const cleaned = sanitizePlainText(raw);
  if (cleaned.length === 0) {
    return { ok: false, code: 'EMPTY_MESSAGE', reason: 'Nội dung tin nhắn không được để trống' };
  }
  if (cleaned.length > maxLength) {
    return {
      ok: false,
      code: 'MESSAGE_TOO_LONG',
      reason: `Tin nhắn vượt quá ${maxLength} ký tự`,
    };
  }
  return { ok: true, value: cleaned };
}

export function validateDirectChatTarget(
  fromSessionId: unknown,
  toSessionId: unknown
): ValidationResult<{ fromSessionId: string; toSessionId: string }> {
  const fromRes = validateSessionId(fromSessionId);
  if (!fromRes.ok) return fromRes;

  const toRes = validateSessionId(toSessionId);
  if (!toRes.ok) {
    return { ok: false, code: 'INVALID_TARGET', reason: 'Mã người nhận không hợp lệ' };
  }

  if (fromRes.value === toRes.value) {
    return {
      ok: false,
      code: 'SELF_TARGET_FORBIDDEN',
      reason: 'Không thể tự nhắn riêng hoặc tự gọi thoại cho chính mình',
    };
  }

  return {
    ok: true,
    value: { fromSessionId: fromRes.value, toSessionId: toRes.value },
  };
}

export function validateVoiceState(raw: unknown): ValidationResult<PlayerVoiceState> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, code: 'INVALID_VOICE_STATE', reason: 'Voice state must be an object' };
  }
  const obj = raw as Record<string, unknown>;
  let activeDirectPeerId: string | null = null;
  if (obj.activeDirectPeerId !== null && obj.activeDirectPeerId !== undefined) {
    const peerRes = validateSessionId(obj.activeDirectPeerId);
    if (!peerRes.ok) {
      return { ok: false, code: 'INVALID_VOICE_PEER', reason: 'Direct peer session ID invalid' };
    }
    activeDirectPeerId = peerRes.value;
  }

  return {
    ok: true,
    value: {
      publicMicEnabled: Boolean(obj.publicMicEnabled),
      activeDirectPeerId,
      isSpeaking: Boolean(obj.isSpeaking),
    },
  };
}

export function validateWebRtcSignal(raw: unknown): ValidationResult<ValidatedWebRtcSignal> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, code: 'INVALID_SIGNAL', reason: 'Signal must be an object' };
  }
  const obj = raw as Record<string, unknown>;

  const targetRes = validateDirectChatTarget(obj.fromSessionId, obj.toSessionId);
  if (!targetRes.ok) return targetRes;

  const scope = obj.scope as VoiceScope;
  if (scope !== 'PROXIMITY' && scope !== 'DIRECT') {
    return { ok: false, code: 'INVALID_SIGNAL_SCOPE', reason: 'Scope must be PROXIMITY or DIRECT' };
  }

  const signalType = obj.signalType as WebRtcSignalType;
  if (!VALID_SIGNAL_TYPES.includes(signalType)) {
    return { ok: false, code: 'INVALID_SIGNAL_TYPE', reason: 'Unsupported WebRTC signalType' };
  }

  let safePayload: string | null = null;
  if (obj.payload !== null && obj.payload !== undefined) {
    if (typeof obj.payload !== 'string') {
      return { ok: false, code: 'INVALID_SIGNAL_PAYLOAD', reason: 'Signal payload must be string' };
    }
    if (obj.payload.length > MAX_SIGNAL_PAYLOAD_BYTES) {
      return {
        ok: false,
        code: 'SIGNAL_PAYLOAD_TOO_LARGE',
        reason: `Signal payload exceeds ${MAX_SIGNAL_PAYLOAD_BYTES} bytes`,
      };
    }
    safePayload = obj.payload;
  }

  return {
    ok: true,
    value: {
      fromSessionId: targetRes.value.fromSessionId,
      toSessionId: targetRes.value.toSessionId,
      scope,
      signalType,
      payload: safePayload,
    },
  };
}
