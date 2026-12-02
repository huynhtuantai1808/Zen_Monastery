import type { CharacterAppearance } from '../../types/game';
import {
  LEGACY_DEFAULT_MONK_NAME,
  MAX_NAME_LENGTH,
  VALID_ACCESSORIES,
  VALID_GENDERS,
  VALID_HAIR_STYLES,
  VALID_ROBE_COLORS,
} from './entities';

const DHARMA_PREFIXES = [
  'Minh',
  'Tuệ',
  'Tịnh',
  'Thanh',
  'Chân',
  'Thiện',
  'Quảng',
  'Diệu',
  'Bảo',
  'Đức',
  'Phúc',
  'An',
  'Huệ',
  'Từ',
] as const;

const DHARMA_SUFFIXES = [
  'An',
  'Tâm',
  'Hải',
  'Như',
  'Đức',
  'Quang',
  'Hòa',
  'Nhiên',
  'Tịnh',
  'Hạnh',
  'Pháp',
  'Trí',
  'Viên',
  'Liên',
] as const;

function normalizeUnitRng(rng: () => number): number {
  const raw = rng();
  if (!Number.isFinite(raw)) return 0.5;
  if (raw < 0) return 0;
  if (raw >= 1) return 0.999999;
  return raw;
}

function pickRandom<T>(items: readonly T[], rng: () => number): T {
  const idx = Math.floor(normalizeUnitRng(rng) * items.length);
  return items[idx] ?? items[0];
}

/**
 * Generates a unique, respectful Vietnamese Zen Dharma name paired with a
 * two-digit monastic suffix so anonymous players entering the common space
 * do not collide on a single static name.
 */
export function generateRandomDharmaName(rng: () => number = Math.random): string {
  const prefix = pickRandom(DHARMA_PREFIXES, rng);
  let suffix = pickRandom(DHARMA_SUFFIXES, rng);
  if (suffix === prefix) {
    suffix = DHARMA_SUFFIXES[(DHARMA_SUFFIXES.indexOf(suffix) + 1) % DHARMA_SUFFIXES.length];
  }
  const tag = 10 + Math.floor(normalizeUnitRng(rng) * 90);
  const candidate = `${prefix} ${suffix} ${tag}`.slice(0, MAX_NAME_LENGTH).trim();
  return candidate === LEGACY_DEFAULT_MONK_NAME ? `${prefix} Viên ${tag}` : candidate;
}

/**
 * Creates a randomized anonymous monk appearance strictly within allowed enums.
 */
export function generateRandomMonkAppearance(
  rng: () => number = Math.random
): CharacterAppearance {
  return {
    name: generateRandomDharmaName(rng),
    gender: pickRandom(VALID_GENDERS, rng),
    robeColor: pickRandom(VALID_ROBE_COLORS, rng),
    hairStyle: pickRandom(VALID_HAIR_STYLES, rng),
    accessory: pickRandom(VALID_ACCESSORIES, rng),
  };
}
