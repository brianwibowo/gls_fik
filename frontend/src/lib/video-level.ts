const ENGLISH_CATEGORY_NAMES: Record<string, string> = {
  'cat-fx': 'Floor Exercise',
  'cat-ph': 'Pommel Horse',
  'cat-sr': 'Still Rings',
  'cat-vt': 'Vault',
  'cat-pb': 'Parallel Bars',
  'cat-hb': 'Horizontal Bar',
};

export function englishCategoryName(categoryId: string, fallbackName?: string): string {
  if (ENGLISH_CATEGORY_NAMES[categoryId]) {
    return ENGLISH_CATEGORY_NAMES[categoryId];
  }
  const cleaned = (fallbackName || '').replace(/\s*\([^)]*\)\s*/g, '').trim();
  return cleaned || fallbackName || '';
}

export function videoLevelLabel(value: string): string {
  const level = value.trim();
  const numbered = level.match(/^(?:level\s*)?(\d+)$/i);
  if (numbered) return `Level ${Number(numbered[1])}`;
  const legacyLevels: Record<string, string> = {
    dasar: 'Level 1', beginner: 'Level 1', foundation: 'Level 1',
    menengah: 'Level 2', intermediate: 'Level 2',
    mahir: 'Level 3', advanced: 'Level 3',
  };
  return legacyLevels[level.toLowerCase()] || level || 'Level belum diatur';
}

export function videoDisplayTitle(categoryId: string, level: string, fallbackCategoryName?: string, episodeNum?: number): string {
  const name = englishCategoryName(categoryId, fallbackCategoryName);
  const levelLabel = level?.trim()
    ? videoLevelLabel(level)
    : episodeNum
      ? `Level ${episodeNum}`
      : '';
  return `${name} ${levelLabel}`.trim().toUpperCase();
}
