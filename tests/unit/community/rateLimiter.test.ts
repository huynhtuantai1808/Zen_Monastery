import { describe, expect, it } from 'vitest';
import { SlidingWindowRateLimiter } from '../../../src/community/domain/rateLimiter';

describe('SlidingWindowRateLimiter (US2 Anti-Spam)', () => {
  it('allows up to maxEvents within windowMs and blocks excess burst messages', () => {
    const limiter = new SlidingWindowRateLimiter(5, 5_000);
    for (let i = 0; i < 5; i++) {
      expect(limiter.tryConsume('sess_12345678', 10_000 + i * 200).allowed).toBe(true);
    }

    const blocked = limiter.tryConsume('sess_12345678', 11_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);

    // Once earliest message ages past 5_000 ms, next message succeeds
    expect(limiter.tryConsume('sess_12345678', 15_001).allowed).toBe(true);
  });

  it('rejects empty key or non-finite timestamp safely', () => {
    const limiter = new SlidingWindowRateLimiter(3, 1_000);
    expect(limiter.tryConsume('', 1_000).allowed).toBe(false);
    expect(limiter.tryConsume('sess_12345678', NaN).allowed).toBe(false);
    expect(limiter.tryConsume('sess_12345678', -5).allowed).toBe(false);
  });
});
