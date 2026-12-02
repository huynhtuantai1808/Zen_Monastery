import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EPHEMERAL_TOKEN_TTL_MS,
  parseEphemeralToken,
  serializeEphemeralToken,
} from '../../../src/community/domain/ephemeralToken';
import { hasActiveEphemeralSessionToken } from '../../../src/community/infrastructure/wsCommunityClient';

describe('Ephemeral 10-minute Session Token (FR-003, Constitution II & III)', () => {
  it('resumes valid anonymous session within 10 minutes (600_000 ms) without retaining PII', () => {
    const baseTime = 1_700_000_000_000;
    const raw = serializeEphemeralToken('monk_abc12345', baseTime);
    const parsed = parseEphemeralToken(raw, baseTime + EPHEMERAL_TOKEN_TTL_MS - 1_000);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.sessionId).toBe('monk_abc12345');
      expect(parsed.value.lastActiveAt).toBe(baseTime);
      expect(Object.keys(parsed.value).sort()).toEqual(['lastActiveAt', 'sessionId']);
    }
  });

  it('strips any unexpected extra fields so zero PII leaks through parsed tokens', () => {
    const now = 1_700_000_050_000;
    const payload = JSON.stringify({
      sessionId: 'monk_safe9988',
      lastActiveAt: now - 5_000,
      email: 'should-not-exist@example.com',
      displayName: 'Personal Name',
    });
    const parsed = parseEphemeralToken(payload, now);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value).toEqual({
        sessionId: 'monk_safe9988',
        lastActiveAt: now - 5_000,
      });
    }
  });

  it('rejects expired tokens past 10 minutes (600_000 ms)', () => {
    const baseTime = 1_700_000_000_000;
    const raw = serializeEphemeralToken('monk_expired12', baseTime);
    const parsed = parseEphemeralToken(raw, baseTime + EPHEMERAL_TOKEN_TTL_MS + 1);

    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.code).toBe('TOKEN_EXPIRED');
    }
  });

  it('rejects malformed payloads, bad JSON, invalid sessionId, and non-finite timestamps', () => {
    const now = 1_700_000_000_000;
    expect(parseEphemeralToken(null, now).ok).toBe(false);
    expect(parseEphemeralToken('', now).ok).toBe(false);
    expect(parseEphemeralToken('{bad-json', now).ok).toBe(false);
    expect(parseEphemeralToken('[]', now).ok).toBe(false);
    expect(
      parseEphemeralToken(JSON.stringify({ sessionId: 'bad', lastActiveAt: now }), now).ok
    ).toBe(false);
    expect(
      parseEphemeralToken(JSON.stringify({ sessionId: 'monk_valid123', lastActiveAt: -10 }), now).ok
    ).toBe(false);
    expect(
      parseEphemeralToken(JSON.stringify({ sessionId: 'monk_valid123', lastActiveAt: 'NaN' }), now).ok
    ).toBe(false);
  });

  describe('hasActiveEphemeralSessionToken (Session 2026-12-02 Q1)', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('returns true only when an unexpired 10-minute token exists in localStorage', () => {
      const baseTime = 1_700_000_000_000;
      const store = new Map<string, string>();
      store.set('tinh-tam-ephemeral-session-token', serializeEphemeralToken('monk_keepme11', baseTime));

      vi.stubGlobal('window', {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
        },
      });

      expect(hasActiveEphemeralSessionToken(baseTime + EPHEMERAL_TOKEN_TTL_MS - 1_000)).toBe(true);
      expect(hasActiveEphemeralSessionToken(baseTime + EPHEMERAL_TOKEN_TTL_MS + 1_000)).toBe(false);

      store.clear();
      expect(hasActiveEphemeralSessionToken(baseTime)).toBe(false);
    });
  });
});
