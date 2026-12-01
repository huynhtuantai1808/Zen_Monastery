import { DEFAULT_SESSION_GRACE_MS } from './entities';
import { validateSessionId, type ValidationResult } from './validators';

/**
 * 10-minute ephemeral token TTL matching server-side grace window (600,000 ms).
 * Contains strictly an anonymous random sessionId + activity timestamp (zero PII).
 */
export const EPHEMERAL_TOKEN_TTL_MS = DEFAULT_SESSION_GRACE_MS;

export interface EphemeralSessionToken {
  sessionId: string;
  lastActiveAt: number;
}

/**
 * Serializes an anonymous ephemeral token to JSON without retaining any personal attributes.
 */
export function serializeEphemeralToken(sessionId: string, nowMs: number = Date.now()): string {
  const checked = validateSessionId(sessionId);
  if (!checked.ok) {
    throw new Error(checked.reason);
  }
  const safeNow = Number.isFinite(nowMs) && nowMs > 0 ? Math.floor(nowMs) : Date.now();
  return JSON.stringify({
    sessionId: checked.value,
    lastActiveAt: safeNow,
  });
}

/**
 * Validates and parses a client-side ephemeral token payload against the 10-minute expiration TTL.
 * Strips all extra properties so zero PII is ever retained or propagated.
 */
export function parseEphemeralToken(
  raw: unknown,
  nowMs: number = Date.now(),
  ttlMs: number = EPHEMERAL_TOKEN_TTL_MS
): ValidationResult<EphemeralSessionToken> {
  if (!Number.isFinite(nowMs) || !Number.isFinite(ttlMs) || ttlMs <= 0) {
    return { ok: false, code: 'INVALID_TIME_WINDOW', reason: 'Invalid clock or TTL window' };
  }

  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) {
      return { ok: false, code: 'EMPTY_TOKEN', reason: 'Ephemeral token payload is empty' };
    }
    try {
      parsed = JSON.parse(trimmed) as unknown;
    } catch {
      return { ok: false, code: 'MALFORMED_TOKEN_JSON', reason: 'Token is not valid JSON' };
    }
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, code: 'INVALID_TOKEN_SHAPE', reason: 'Token payload must be an object' };
  }

  const record = parsed as Record<string, unknown>;
  const sidResult = validateSessionId(record.sessionId);
  if (!sidResult.ok) {
    return sidResult;
  }

  if (typeof record.lastActiveAt !== 'number' || !Number.isFinite(record.lastActiveAt) || record.lastActiveAt <= 0) {
    return {
      ok: false,
      code: 'INVALID_TIMESTAMP',
      reason: 'Token lastActiveAt must be a positive finite timestamp',
    };
  }

  const ageMs = nowMs - record.lastActiveAt;
  // Reject tokens too far in the future (clock tamper) or expired past TTL
  if (ageMs < -60_000) {
    return { ok: false, code: 'INVALID_CLOCK_SKEW', reason: 'Token timestamp is too far in the future' };
  }
  if (ageMs > ttlMs) {
    return { ok: false, code: 'TOKEN_EXPIRED', reason: 'Ephemeral 10-minute session token expired' };
  }

  return {
    ok: true,
    value: {
      sessionId: sidResult.value,
      lastActiveAt: record.lastActiveAt,
    },
  };
}
