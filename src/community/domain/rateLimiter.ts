export class SlidingWindowRateLimiter {
  private readonly maxEvents: number;
  private readonly windowMs: number;
  private readonly buckets: Map<string, number[]> = new Map();

  constructor(maxEvents: number = 5, windowMs: number = 5_000) {
    this.maxEvents = Math.max(1, Math.floor(maxEvents));
    this.windowMs = Math.max(100, Math.floor(windowMs));
  }

  public tryConsume(key: string, nowMs: number = Date.now()): { allowed: boolean; retryAfterMs: number } {
    if (!key || !Number.isFinite(nowMs) || nowMs < 0) {
      return { allowed: false, retryAfterMs: this.windowMs };
    }

    const list = this.buckets.get(key) ?? [];
    const cutoff = nowMs - this.windowMs;
    while (list.length > 0 && list[0] <= cutoff) {
      list.shift();
    }

    if (list.length >= this.maxEvents) {
      const retryAfterMs = Math.max(1, list[0] + this.windowMs - nowMs);
      this.buckets.set(key, list);
      return { allowed: false, retryAfterMs };
    }

    list.push(nowMs);
    this.buckets.set(key, list);
    return { allowed: true, retryAfterMs: 0 };
  }

  public clearKey(key: string): void {
    this.buckets.delete(key);
  }
}
