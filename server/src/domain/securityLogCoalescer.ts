import type { SecurityViolationCategory } from './securityPolicy';

export interface CoalescedSecurityLogEntry {
  readonly ip: string;
  readonly category: SecurityViolationCategory;
  readonly count: number;
  readonly samplePath: string;
  readonly firstSeenAtMs: number;
  readonly lastSeenAtMs: number;
  readonly bannedUntilMs: number;
}

interface MutableLogEntry {
  ip: string;
  category: SecurityViolationCategory;
  count: number;
  samplePath: string;
  firstSeenAtMs: number;
  lastSeenAtMs: number;
  bannedUntilMs: number;
}

function sanitizeSamplePath(raw: string): string {
  const cleaned = raw.replace(/[\r\n\t\0]/g, ' ').trim();
  if (cleaned.length <= 160) return cleaned || '/';
  return `${cleaned.slice(0, 157)}...`;
}

export class SecurityLogCoalescer {
  private readonly windowMs: number;
  private readonly maxEntries: number;
  private readonly entries: Map<string, MutableLogEntry> = new Map();
  private windowStartedAtMs = 0;

  constructor(windowMs: number = 5_000, maxEntries: number = 200) {
    this.windowMs =
      Number.isFinite(windowMs) && windowMs >= 500 ? Math.floor(windowMs) : 5_000;
    this.maxEntries =
      Number.isFinite(maxEntries) && maxEntries >= 10 ? Math.floor(maxEntries) : 200;
  }

  public record(
    ip: string,
    category: SecurityViolationCategory,
    samplePath: string,
    nowMs: number,
    bannedUntilMs: number = 0
  ): void {
    if (this.windowStartedAtMs === 0) {
      this.windowStartedAtMs = nowMs;
    }

    const key = `${ip}|${category}`;
    const existing = this.entries.get(key);
    if (existing) {
      existing.count++;
      existing.lastSeenAtMs = nowMs;
      if (bannedUntilMs > existing.bannedUntilMs) {
        existing.bannedUntilMs = bannedUntilMs;
      }
      return;
    }

    while (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      this.entries.delete(oldestKey);
    }

    this.entries.set(key, {
      ip,
      category,
      count: 1,
      samplePath: sanitizeSamplePath(samplePath),
      firstSeenAtMs: nowMs,
      lastSeenAtMs: nowMs,
      bannedUntilMs,
    });
  }

  public flush(nowMs: number, force: boolean = false): CoalescedSecurityLogEntry[] {
    if (this.entries.size === 0) {
      return [];
    }
    if (!force && nowMs - this.windowStartedAtMs < this.windowMs) {
      return [];
    }

    const out: CoalescedSecurityLogEntry[] = [];
    for (const entry of this.entries.values()) {
      out.push({
        ip: entry.ip,
        category: entry.category,
        count: entry.count,
        samplePath: entry.samplePath,
        firstSeenAtMs: entry.firstSeenAtMs,
        lastSeenAtMs: entry.lastSeenAtMs,
        bannedUntilMs: entry.bannedUntilMs,
      });
    }
    this.entries.clear();
    this.windowStartedAtMs = nowMs;
    return out;
  }
}
