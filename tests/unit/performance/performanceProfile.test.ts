import { describe, it, expect } from 'vitest';
import {
  normalizeQualityTier,
  toLegacyGraphicsQuality,
  resolvePerformanceProfile,
  sanitizePerformanceSettings,
  detectInitialPerformanceSettings,
} from '../../../src/performance/domain/performanceProfile';

describe('performanceProfile domain & strict input validation (T003, T027)', () => {
  it('normalizes valid tiers and migrates legacy LOW/HIGH values safely', () => {
    expect(normalizeQualityTier('SAVER')).toBe('SAVER');
    expect(normalizeQualityTier('BALANCED')).toBe('BALANCED');
    expect(normalizeQualityTier('HIGH')).toBe('HIGH');
    expect(normalizeQualityTier('LOW')).toBe('SAVER');
    expect(normalizeQualityTier('ULTRA', 'BALANCED')).toBe('BALANCED');
    expect(normalizeQualityTier(null)).toBe('SAVER');
    expect(normalizeQualityTier(123)).toBe('SAVER');

    expect(toLegacyGraphicsQuality('SAVER')).toBe('LOW');
    expect(toLegacyGraphicsQuality('BALANCED')).toBe('HIGH');
    expect(toLegacyGraphicsQuality('HIGH')).toBe('HIGH');
  });

  it('resolves immutable PerformanceProfile values within clamped ranges', () => {
    const saver = resolvePerformanceProfile({
      quality: 'SAVER',
      autoScale: true,
      liteUi: true,
      targetFps: 30,
    });
    expect(saver.tier).toBe('SAVER');
    expect(saver.renderScaleCap).toBeGreaterThanOrEqual(0.65);
    expect(saver.renderScaleCap).toBeLessThanOrEqual(1.0);
    expect(saver.shadowsEnabled).toBe(false);
    expect(saver.particleDensity).toBeGreaterThanOrEqual(0.2);
    expect(saver.particleDensity).toBeLessThan(0.6);
    expect(saver.detailDistanceScale).toBeGreaterThanOrEqual(0.4);
    expect(saver.farClipDistance).toBeGreaterThanOrEqual(260);
    expect(saver.farClipDistance).toBeLessThanOrEqual(650);
    expect(saver.maxRemoteAvatars).toBe(6);
    expect(saver.liteUi).toBe(true);
    expect(saver.targetFps).toBe(30);
    expect(saver.useLightweightTrees).toBe(true);

    const balanced = resolvePerformanceProfile({
      quality: 'BALANCED',
      autoScale: true,
      liteUi: false,
      targetFps: 60,
    });
    expect(balanced.tier).toBe('BALANCED');
    expect(balanced.maxRemoteAvatars).toBe(12);
    expect(balanced.particleDensity).toBeGreaterThan(saver.particleDensity);

    const high = resolvePerformanceProfile({
      quality: 'HIGH',
      autoScale: false,
      liteUi: false,
      targetFps: 60,
    });
    expect(high.tier).toBe('HIGH');
    expect(high.shadowsEnabled).toBe(true);
    expect(high.shadowMapSize).toBe(1024);
    expect(high.renderScaleCap).toBeLessThanOrEqual(1.5);
    expect(high.maxRemoteAvatars).toBe(24);
    expect(high.useLightweightTrees).toBe(false);
  });

  it('sanitizes malformed/corrupted persisted settings deterministically (FR-009, SC-005)', () => {
    const fromLegacyLow = sanitizePerformanceSettings(undefined, 'LOW');
    expect(fromLegacyLow).toEqual({
      quality: 'SAVER',
      autoScale: true,
      liteUi: true,
      targetFps: 30,
    });

    const fromLegacyHigh = sanitizePerformanceSettings(null, 'HIGH');
    expect(fromLegacyHigh).toEqual({
      quality: 'HIGH',
      autoScale: true,
      liteUi: false,
      targetFps: 60,
    });

    const corrupted = sanitizePerformanceSettings({
      quality: 'ULTRA',
      autoScale: 'yes',
      liteUi: 123,
      targetFps: -10,
    });
    expect(corrupted).toEqual({
      quality: 'SAVER',
      autoScale: true,
      liteUi: true,
      targetFps: 30,
    });

    const corruptedNaN = sanitizePerformanceSettings({
      quality: 'BALANCED',
      autoScale: false,
      liteUi: true,
      targetFps: Number.NaN,
    });
    expect(corruptedNaN).toEqual({
      quality: 'BALANCED',
      autoScale: false,
      liteUi: true,
      targetFps: 60,
    });

    // Rejects arrays, primitives, non-boolean strings, and unsupported targetFps (144)
    expect(sanitizePerformanceSettings(['HIGH'], 'HIGH')).toEqual({
      quality: 'HIGH',
      autoScale: true,
      liteUi: false,
      targetFps: 60,
    });
    expect(
      sanitizePerformanceSettings({
        quality: '',
        autoScale: 0,
        liteUi: 'false',
        targetFps: 144,
      })
    ).toEqual({
      quality: 'SAVER',
      autoScale: true,
      liteUi: true,
      targetFps: 30,
    });
  });

  it('detects safe initial settings from sanitized hardware capability signals (FR-007)', () => {
    expect(detectInitialPerformanceSettings(undefined).quality).toBe('SAVER');
    expect(
      detectInitialPerformanceSettings({
        hardwareConcurrency: 2,
        deviceMemoryGb: 4,
        viewportWidth: 1366,
      }).quality
    ).toBe('SAVER');
    expect(
      detectInitialPerformanceSettings({
        hardwareConcurrency: 8,
        deviceMemoryGb: 16,
        viewportWidth: 1920,
        prefersReducedMotion: true,
      }).quality
    ).toBe('SAVER');
    expect(
      detectInitialPerformanceSettings({
        hardwareConcurrency: 8,
        deviceMemoryGb: 8,
        viewportWidth: 1920,
        isTouchDevice: false,
      }).quality
    ).toBe('BALANCED');
    // Invalid NaN hardware signals fallback safely
    expect(
      detectInitialPerformanceSettings({
        hardwareConcurrency: Number.NaN,
        deviceMemoryGb: -4,
        viewportWidth: 0,
      }).quality
    ).toBe('SAVER');
  });
});
