export interface ExecutionPoint {
  criteria: string;
  point: string;
}

export function parseExecutionPoints(raw?: string): ExecutionPoint[] {
  const trimmed = (raw || '').trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is ExecutionPoint => item && typeof item.criteria === 'string')
          .map((item) => ({
            criteria: item.criteria.trim(),
            point: typeof item.point === 'string' ? item.point.trim() : String(item.point ?? '').trim(),
          }))
          .filter((item) => item.criteria || item.point);
      }
    } catch {
      // Fallback to line parsing below
    }
  }
  return trimmed
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
      if (match) {
        return { criteria: match[1].trim(), point: match[2].trim() };
      }
      return { criteria: line, point: '' };
    });
}

export function serializeExecutionPoints(points: ExecutionPoint[]): string {
  const cleaned = points
    .map((item) => ({
      criteria: item.criteria.trim(),
      point: item.point.trim(),
    }))
    .filter((item) => item.criteria || item.point);
  return JSON.stringify(cleaned);
}
