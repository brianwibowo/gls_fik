import curriculum from './assessment-curriculum.json';
import type { AthleteReportItem, ChecklistDefinition } from './types';

export const WORD_SCORING_VERSION = curriculum.version;

export function wordChecklist(categoryId: string, level: string, episodeNum?: number): ChecklistDefinition[] | undefined {
  const aliases: Record<string, number> = { foundation: 1, beginner: 1, dasar: 1, intermediate: 2, menengah: 2, advanced: 3, mahir: 3 };
  const normalized = level.trim().toLowerCase();
  const numbered = normalized.match(/^(?:level\s*)?([123])$/);
  const number = numbered ? Number(numbered[1]) : aliases[normalized] || (!normalized ? episodeNum : undefined);
  return curriculum.levels.find(entry => entry.categoryId === categoryId && entry.level === number)?.items;
}

export function itemPoints(item: Pick<ChecklistDefinition, 'points'>, count: number): number {
  if (typeof item.points === 'number' && Number.isFinite(item.points)) return item.points;
  return count > 0 ? 10 / count : 0;
}

export function assessmentScore(items: Array<Pick<AthleteReportItem, 'points' | 'status'>>) {
  let earned = 0;
  let maximum = 0;
  for (const item of items) {
    const points = itemPoints(item, items.length);
    maximum += points;
    if (item.status === 'understood') earned += points;
  }
  return { earned, maximum, percentage: maximum > 0 ? Math.round(earned / maximum * 10000) / 100 : 0 };
}
