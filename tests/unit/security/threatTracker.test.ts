import { describe, it, expect } from 'vitest';
import { sanitizeSecurityConfig } from '../../../server/src/domain/securityPolicy';
import { ThreatTracker } from '../../../server/src/domain/threatTracker';

describe('ThreatTracker rate limits, strike bans, and bounded memory (T010)', () => {
  it('enforces tiered rate limits without cross-bucket interference or blocking legitimate asset loads', () => {
    const config = sanitizeSecurityConfig({
      windowMs: 10_000,
      assetLimitPerWindow: 25,
      pageLimitPerWindow: 10,
      healthLimitPerWindow: 5,
      wsUpgradeLimitPerWindow: 4,
      banStrikeThreshold: 5,
    });
    const tracker = new ThreatTracker(config);

    // 25 asset requests succeed smoothly for first-time 3D scene load
    for (let i = 0; i < 25; i++) {
      expect(tracker.checkAndConsume('198.51.100.1', 'ASSET', 1000).allowed).toBe(true);
    }
    const overAsset = tracker.checkAndConsume('198.51.100.1', 'ASSET', 1000);
    expect(overAsset.allowed).toBe(false);
    expect(overAsset.statusCode).toBe(429);

    // Another user IP stays completely unaffected
    expect(tracker.checkAndConsume('198.51.100.2', 'PAGE', 1000).allowed).toBe(true);

    // After windowMs elapses, quota resets cleanly
    expect(tracker.checkAndConsume('198.51.100.1', 'ASSET', 12_000).allowed).toBe(true);
  });

  it('triggers progressive escalating bans on repeated probe strikes and bypasses allowlist IPs (FR-003, FR-004)', () => {
    const config = sanitizeSecurityConfig({
      banStrikeThreshold: 4,
      strikeWindowMs: 60_000,
      baseBanMs: 10_000,
      maxBanMs: 30_000,
      allowlistIps: ['10.0.0.5'],
    });
    const tracker = new ThreatTracker(config);

    // First 2-strike probe -> not banned yet
    const s1 = tracker.recordViolation('203.0.113.8', 'PROBE_PATH', 2, 1000);
    expect(s1.newlyBanned).toBe(false);

    // Second 2-strike probe reaches threshold=4 -> banned for baseBanMs (10s)
    const s2 = tracker.recordViolation('203.0.113.8', 'PROBE_PATH', 2, 1200);
    expect(s2.newlyBanned).toBe(true);
    expect(s2.bannedUntilMs).toBe(11_200);

    // Rejected while banned
    const blocked = tracker.checkAndConsume('203.0.113.8', 'PAGE', 5_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.statusCode).toBe(403);
    expect(blocked.violation).toBe('BANNED');
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(6);

    // After 10s ban expires, repeat offender gets escalated 2x ban (20s)
    expect(tracker.checkAndConsume('203.0.113.8', 'PAGE', 12_000).allowed).toBe(true);
    tracker.recordViolation('203.0.113.8', 'PROBE_PATH', 2, 12_100);
    const s3 = tracker.recordViolation('203.0.113.8', 'PROBE_PATH', 2, 12_200);
    expect(s3.newlyBanned).toBe(true);
    expect(s3.bannedUntilMs).toBe(32_200); // 12_200 + 20_000

    // Allowlisted IP is never rate-limited or banned
    for (let i = 0; i < 20; i++) {
      expect(tracker.recordViolation('10.0.0.5', 'PROBE_PATH', 2, 1000).newlyBanned).toBe(false);
      expect(tracker.checkAndConsume('10.0.0.5', 'PAGE', 1000).allowed).toBe(true);
    }
  });

  it('bounds memory strictly to maxTrackedIps under 20,000 randomized DDoS IPs and sweeps expired records (SC-005)', () => {
    const config = sanitizeSecurityConfig({
      maxTrackedIps: 500,
      windowMs: 5_000,
      strikeWindowMs: 5_000,
    });
    const tracker = new ThreatTracker(config);

    for (let i = 0; i < 20_000; i++) {
      const a = (i >> 8) & 255;
      const b = i & 255;
      tracker.checkAndConsume(`192.0.${a}.${b}`, 'PAGE', 1000 + i);
    }

    const stats = tracker.getStats(25_000);
    expect(stats.trackedIpCount).toBeLessThanOrEqual(500);

    // Advance past TTL and sweep
    const swept = tracker.sweepExpired(200_000);
    expect(swept).toBeGreaterThan(0);
    expect(tracker.getStats(200_000).trackedIpCount).toBe(0);
  });

  it('enforces maxConcurrentWsPerIp cleanly and releases slots on disconnect', () => {
    const config = sanitizeSecurityConfig({ maxConcurrentWsPerIp: 2 });
    const tracker = new ThreatTracker(config);

    expect(tracker.tryAcquireWsSlot('198.51.100.7', 1000).allowed).toBe(true);
    expect(tracker.tryAcquireWsSlot('198.51.100.7', 1000).allowed).toBe(true);
    const third = tracker.tryAcquireWsSlot('198.51.100.7', 1000);
    expect(third.allowed).toBe(false);
    expect(third.violation).toBe('WS_ABUSE');

    tracker.releaseWsSlot('198.51.100.7');
    expect(tracker.tryAcquireWsSlot('198.51.100.7', 1000).allowed).toBe(true);
  });
});
