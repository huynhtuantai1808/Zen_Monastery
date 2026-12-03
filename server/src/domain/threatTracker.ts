import type {
  SecurityShieldConfig,
  SecurityViolationCategory,
  TrafficBucket,
} from './securityPolicy';

export interface ClientThreatRecord {
  ip: string;
  windowStartedAtMs: number;
  counts: {
    ASSET: number;
    PAGE: number;
    HEALTH: number;
    WS_UPGRADE: number;
  };
  strikes: number;
  strikeWindowStartedAtMs: number;
  escalationLevel: number;
  bannedUntilMs: number;
  activeWsConnections: number;
  lastSeenAtMs: number;
}

export interface ShieldDecision {
  readonly allowed: boolean;
  readonly statusCode: 200 | 403 | 429;
  readonly retryAfterSec: number;
  readonly violation: SecurityViolationCategory | null;
  readonly newlyBanned: boolean;
  readonly bannedUntilMs: number;
}

export interface SecurityStatsSnapshot {
  readonly totalChecked: number;
  readonly totalBlockedProbes: number;
  readonly totalRateLimited: number;
  readonly totalWsRejected: number;
  readonly currentlyBannedIps: number;
  readonly trackedIpCount: number;
}

const ALLOW_DECISION: ShieldDecision = Object.freeze({
  allowed: true,
  statusCode: 200,
  retryAfterSec: 0,
  violation: null,
  newlyBanned: false,
  bannedUntilMs: 0,
});

export class ThreatTracker {
  private readonly config: SecurityShieldConfig;
  private readonly records: Map<string, ClientThreatRecord> = new Map();
  private totalChecked = 0;
  private totalBlockedProbes = 0;
  private totalRateLimited = 0;
  private totalWsRejected = 0;

  constructor(config: SecurityShieldConfig) {
    this.config = config;
  }

  private isExempt(ip: string): boolean {
    return !this.config.enabled || !ip || this.config.allowlistIps.has(ip);
  }

  private getOrCreateRecord(ip: string, nowMs: number): ClientThreatRecord {
    const existing = this.records.get(ip);
    if (existing) {
      // Promote LRU order
      this.records.delete(ip);
      this.records.set(ip, existing);
      existing.lastSeenAtMs = nowMs;
      return existing;
    }

    while (this.records.size >= this.config.maxTrackedIps) {
      const oldestKey = this.records.keys().next().value;
      if (oldestKey === undefined) break;
      this.records.delete(oldestKey);
    }

    const created: ClientThreatRecord = {
      ip,
      windowStartedAtMs: nowMs,
      counts: {
        ASSET: 0,
        PAGE: 0,
        HEALTH: 0,
        WS_UPGRADE: 0,
      },
      strikes: 0,
      strikeWindowStartedAtMs: nowMs,
      escalationLevel: 0,
      bannedUntilMs: 0,
      activeWsConnections: 0,
      lastSeenAtMs: nowMs,
    };
    this.records.set(ip, created);
    return created;
  }

  private getBucketLimit(bucket: TrafficBucket): number {
    switch (bucket) {
      case 'ASSET':
        return this.config.assetLimitPerWindow;
      case 'HEALTH':
        return this.config.healthLimitPerWindow;
      case 'WS_UPGRADE':
        return this.config.wsUpgradeLimitPerWindow;
      case 'PAGE':
      default:
        return this.config.pageLimitPerWindow;
    }
  }

  public checkAndConsume(
    ip: string,
    bucket: TrafficBucket,
    nowMs: number
  ): ShieldDecision {
    this.totalChecked++;
    if (this.isExempt(ip)) {
      return ALLOW_DECISION;
    }

    const record = this.getOrCreateRecord(ip, nowMs);

    if (record.bannedUntilMs > nowMs) {
      return {
        allowed: false,
        statusCode: 403,
        retryAfterSec: Math.max(1, Math.ceil((record.bannedUntilMs - nowMs) / 1000)),
        violation: 'BANNED',
        newlyBanned: false,
        bannedUntilMs: record.bannedUntilMs,
      };
    }

    if (nowMs - record.windowStartedAtMs >= this.config.windowMs) {
      record.windowStartedAtMs = nowMs;
      record.counts.ASSET = 0;
      record.counts.PAGE = 0;
      record.counts.HEALTH = 0;
      record.counts.WS_UPGRADE = 0;
    }

    record.counts[bucket]++;
    const limit = this.getBucketLimit(bucket);
    if (record.counts[bucket] > limit) {
      const strikeRes = this.recordViolation(ip, 'RATE_LIMIT', 1, nowMs);
      const retryWindowSec = Math.max(
        1,
        Math.ceil((this.config.windowMs - (nowMs - record.windowStartedAtMs)) / 1000)
      );
      return {
        allowed: false,
        statusCode: strikeRes.newlyBanned ? 403 : 429,
        retryAfterSec: strikeRes.newlyBanned ? strikeRes.retryAfterSec : retryWindowSec,
        violation: 'RATE_LIMIT',
        newlyBanned: strikeRes.newlyBanned,
        bannedUntilMs: strikeRes.bannedUntilMs,
      };
    }

    return ALLOW_DECISION;
  }

  public recordViolation(
    ip: string,
    category: SecurityViolationCategory,
    weight: number,
    nowMs: number
  ): ShieldDecision {
    if (category === 'RATE_LIMIT') {
      this.totalRateLimited++;
    } else if (category === 'WS_ABUSE' || category === 'WS_ORIGIN_DENIED') {
      this.totalWsRejected++;
    } else if (category !== 'BANNED') {
      this.totalBlockedProbes++;
    }

    if (this.isExempt(ip)) {
      return ALLOW_DECISION;
    }

    const record = this.getOrCreateRecord(ip, nowMs);
    if (record.bannedUntilMs > nowMs) {
      return {
        allowed: false,
        statusCode: 403,
        retryAfterSec: Math.max(1, Math.ceil((record.bannedUntilMs - nowMs) / 1000)),
        violation: category,
        newlyBanned: false,
        bannedUntilMs: record.bannedUntilMs,
      };
    }

    if (nowMs - record.strikeWindowStartedAtMs >= this.config.strikeWindowMs) {
      record.strikeWindowStartedAtMs = nowMs;
      record.strikes = 0;
    }

    const safeWeight = Number.isFinite(weight) && weight > 0 ? Math.floor(weight) : 1;
    record.strikes += safeWeight;

    if (record.strikes >= this.config.banStrikeThreshold) {
      record.escalationLevel = Math.min(8, record.escalationLevel + 1);
      const banDurationMs = Math.min(
        this.config.maxBanMs,
        this.config.baseBanMs * Math.pow(2, record.escalationLevel - 1)
      );
      record.bannedUntilMs = nowMs + banDurationMs;
      record.strikes = 0;

      return {
        allowed: false,
        statusCode: 403,
        retryAfterSec: Math.max(1, Math.ceil(banDurationMs / 1000)),
        violation: category,
        newlyBanned: true,
        bannedUntilMs: record.bannedUntilMs,
      };
    }

    return {
      allowed: false,
      statusCode: 403,
      retryAfterSec: 0,
      violation: category,
      newlyBanned: false,
      bannedUntilMs: 0,
    };
  }

  public tryAcquireWsSlot(ip: string, nowMs: number): ShieldDecision {
    if (this.isExempt(ip)) {
      return ALLOW_DECISION;
    }

    const record = this.getOrCreateRecord(ip, nowMs);
    if (record.bannedUntilMs > nowMs) {
      return {
        allowed: false,
        statusCode: 403,
        retryAfterSec: Math.max(1, Math.ceil((record.bannedUntilMs - nowMs) / 1000)),
        violation: 'BANNED',
        newlyBanned: false,
        bannedUntilMs: record.bannedUntilMs,
      };
    }

    if (record.activeWsConnections >= this.config.maxConcurrentWsPerIp) {
      const strikeRes = this.recordViolation(ip, 'WS_ABUSE', 1, nowMs);
      return {
        allowed: false,
        statusCode: 429,
        retryAfterSec: Math.max(5, strikeRes.retryAfterSec),
        violation: 'WS_ABUSE',
        newlyBanned: strikeRes.newlyBanned,
        bannedUntilMs: strikeRes.bannedUntilMs,
      };
    }

    record.activeWsConnections++;
    return ALLOW_DECISION;
  }

  public releaseWsSlot(ip: string): void {
    const record = this.records.get(ip);
    if (!record) return;
    if (record.activeWsConnections > 0) {
      record.activeWsConnections--;
    }
  }

  public sweepExpired(nowMs: number): number {
    const ttlMs = Math.max(this.config.windowMs, this.config.strikeWindowMs);
    let removed = 0;
    for (const [ip, rec] of this.records.entries()) {
      if (
        rec.activeWsConnections <= 0 &&
        rec.bannedUntilMs <= nowMs &&
        nowMs - rec.lastSeenAtMs > ttlMs
      ) {
        this.records.delete(ip);
        removed++;
      }
    }
    return removed;
  }

  public getStats(nowMs: number = Date.now()): SecurityStatsSnapshot {
    let currentlyBannedIps = 0;
    for (const rec of this.records.values()) {
      if (rec.bannedUntilMs > nowMs) {
        currentlyBannedIps++;
      }
    }
    return {
      totalChecked: this.totalChecked,
      totalBlockedProbes: this.totalBlockedProbes,
      totalRateLimited: this.totalRateLimited,
      totalWsRejected: this.totalWsRejected,
      currentlyBannedIps,
      trackedIpCount: this.records.size,
    };
  }
}
