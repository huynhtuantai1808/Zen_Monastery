import { describe, expect, it } from 'vitest';
import {
  LEGACY_DEFAULT_MONK_NAME,
  VALID_ACCESSORIES,
  VALID_GENDERS,
  VALID_HAIR_STYLES,
  VALID_ROBE_COLORS,
} from '../../../src/community/domain/entities';
import {
  generateRandomDharmaName,
  generateRandomMonkAppearance,
} from '../../../src/community/domain/randomIdentity';
import { validatePlayerAppearance } from '../../../src/community/domain/validators';

describe('Random Zen Identity Generator (T053, Constitution I, II & III)', () => {
  it('generates distinct valid Vietnamese Zen Dharma names <= 24 chars and avoids legacy default', () => {
    const names = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const name = generateRandomDharmaName();
      expect(name.length).toBeGreaterThanOrEqual(4);
      expect(name.length).toBeLessThanOrEqual(24);
      expect(name).not.toBe(LEGACY_DEFAULT_MONK_NAME);
      names.add(name);
    }
    expect(names.size).toBeGreaterThan(25);
  });

  it('produces appearances that strictly pass validatePlayerAppearance and valid enum whitelists', () => {
    for (let i = 0; i < 20; i++) {
      const app = generateRandomMonkAppearance();
      expect(VALID_GENDERS).toContain(app.gender);
      expect(VALID_ROBE_COLORS).toContain(app.robeColor);
      expect(VALID_HAIR_STYLES).toContain(app.hairStyle);
      expect(VALID_ACCESSORIES).toContain(app.accessory);

      const validated = validatePlayerAppearance(app);
      expect(validated.ok).toBe(true);
      if (validated.ok) {
        expect(validated.value).toEqual(app);
      }
    }
  });

  it('guards non-finite or out-of-range RNG inputs safely per Constitution III', () => {
    const nanName = generateRandomDharmaName(() => Number.NaN);
    expect(nanName.length).toBeGreaterThan(0);

    const outOfRangeApp = generateRandomMonkAppearance(() => 99);
    expect(VALID_ROBE_COLORS).toContain(outOfRangeApp.robeColor);
    expect(validatePlayerAppearance(outOfRangeApp).ok).toBe(true);
  });
});
