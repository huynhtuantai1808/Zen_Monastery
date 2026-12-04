export interface ZoneActionItem {
  readonly title: string;
  readonly icon: string;
  readonly action: () => void;
}

/**
 * Normalizes and deduplicates contextual zone interaction pills into a single unified list.
 * Drops invalid entries with blank titles and keeps insertion order for the first occurrence.
 */
export function buildZoneNearActions(
  actions: ReadonlyArray<ZoneActionItem>
): ZoneActionItem[] {
  if (!Array.isArray(actions) || actions.length === 0) {
    return [];
  }

  const seenTitles = new Set<string>();
  const normalized: ZoneActionItem[] = [];

  for (let i = 0; i < actions.length; i++) {
    const item = actions[i];
    if (!item || typeof item.title !== 'string' || typeof item.action !== 'function') {
      continue;
    }
    const cleanTitle = item.title.trim();
    if (cleanTitle.length === 0) {
      continue;
    }
    const key = cleanTitle.toLowerCase();
    if (seenTitles.has(key)) {
      continue;
    }
    seenTitles.add(key);

    const cleanIcon =
      typeof item.icon === 'string' && item.icon.trim().length > 0
        ? item.icon.trim()
        : '✨';

    normalized.push({
      title: cleanTitle,
      icon: cleanIcon,
      action: item.action,
    });
  }

  return normalized;
}
