import { describe, it, expect } from 'vitest';
import { SecurityLogCoalescer } from '../../../server/src/domain/securityLogCoalescer';

describe('SecurityLogCoalescer anti-log-flood (T016, SC-004)', () => {
  it('coalesces 1,000 duplicate attack events into concise summary records (>= 95% reduction)', () => {
    const coalescer = new SecurityLogCoalescer(5_000, 100);

    for (let i = 0; i < 1000; i++) {
      coalescer.record(
        '203.0.113.88',
        'PROBE_PATH',
        `//admin/kcfinder/upload_${i % 10}.php`,
        1000 + i * 2,
        i === 999 ? 61_000 : 0
      );
    }

    // Before 5000ms elapses, nothing flushes prematurely unless forced
    expect(coalescer.flush(3_000).length).toBe(0);

    const summary = coalescer.flush(6_500);
    expect(summary.length).toBe(1);
    expect(summary[0].ip).toBe('203.0.113.88');
    expect(summary[0].category).toBe('PROBE_PATH');
    expect(summary[0].count).toBe(1000);
    expect(summary[0].bannedUntilMs).toBe(61_000);
    expect(summary[0].samplePath).toBe('//admin/kcfinder/upload_0.php');
  });

  it('bounds internal buffer strictly to maxEntries under distributed IP scans', () => {
    const coalescer = new SecurityLogCoalescer(5_000, 50);

    for (let i = 0; i < 300; i++) {
      coalescer.record(`198.51.${(i >> 8) & 255}.${i & 255}`, 'PROBE_PATH', '/.env', 1000);
    }

    const flushed = coalescer.flush(1000, true);
    expect(flushed.length).toBeLessThanOrEqual(50);
  });
});
