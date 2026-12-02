import { describe, it, expect } from 'vitest';
import { createFrameHealthMonitor } from '../../../src/performance/domain/frameHealthMonitor';

describe('frameHealthMonitor domain (T022)', () => {
  it('suppresses auto-downgrade during 5000ms warmup and triggers after 4000ms sustained < 24 FPS', () => {
    const monitor = createFrameHealthMonitor(1000);

    // Feed 55ms frames (~18 FPS) during warmup (1000..5900ms) -> must not downgrade yet
    let decision = monitor.recordFrame(55, 1100, 'HIGH', true);
    for (let t = 1200; t <= 5900; t += 55) {
      decision = monitor.recordFrame(55, t, 'HIGH', true);
      expect(decision.downgraded).toBe(false);
    }

    // Now past warmup (6000ms); low FPS timer starts around 6000ms and fires >= 10000ms
    let triggeredTier: string | null = null;
    for (let t = 6055; t <= 10300; t += 55) {
      decision = monitor.recordFrame(55, t, 'HIGH', true);
      if (decision.downgraded) {
        triggeredTier = decision.nextTier;
        break;
      }
    }
    expect(triggeredTier).toBe('BALANCED');

    // Immediately after downgrade, 20000ms cooldown prevents chaining directly to SAVER
    for (let t = 10400; t <= 22000; t += 55) {
      const duringCooldown = monitor.recordFrame(55, t, 'BALANCED', true);
      expect(duringCooldown.downgraded).toBe(false);
    }

    // After 20000ms cooldown expires (>= 30000ms) + 4000ms sustained drop -> steps BALANCED -> SAVER
    let secondTier: string | null = null;
    for (let t = 30100; t <= 36000; t += 55) {
      const res = monitor.recordFrame(55, t, 'BALANCED', true);
      if (res.downgraded) {
        secondTier = res.nextTier;
        break;
      }
    }
    expect(secondTier).toBe('SAVER');
  });

  it('ignores invalid frame samples and never auto-downgrades when disabled or already SAVER', () => {
    const monitor = createFrameHealthMonitor(0);

    for (let i = 0; i < 30; i++) {
      expect(monitor.recordFrame(Number.NaN, 6000 + i * 20, 'HIGH', true).downgraded).toBe(false);
      expect(monitor.recordFrame(-10, 7000 + i * 20, 'HIGH', true).downgraded).toBe(false);
      expect(monitor.recordFrame(99999, 8000 + i * 20, 'HIGH', true).downgraded).toBe(false);
    }

    for (let t = 10000; t <= 16000; t += 55) {
      expect(monitor.recordFrame(55, t, 'HIGH', false).downgraded).toBe(false);
      expect(monitor.recordFrame(55, t, 'SAVER', true).downgraded).toBe(false);
    }

    // Healthy 60 FPS resets below-threshold tracking cleanly
    monitor.reset(20000);
    for (let t = 25100; t <= 28000; t += 16.6) {
      const ok = monitor.recordFrame(16.6, t, 'HIGH', true);
      expect(ok.downgraded).toBe(false);
    }
    expect(monitor.getRollingFps()).toBeGreaterThan(50);
  });
});
