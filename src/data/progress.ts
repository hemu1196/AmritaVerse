/**
 * Local-only campus exploration progress tracker (zero telemetry, zero backend).
 */
export const PROGRESS_STORAGE_KEY = 'av-explored';

export function loadExplored(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): string[] {
  try {
    const raw = storage?.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((v): v is string => typeof v === 'string' && v.length > 0))];
  } catch {
    return [];
  }
}

export function markExplored(
  current: readonly string[],
  id: string,
  storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage,
): string[] {
  if (!id || current.includes(id)) return [...current];
  const next = [...current, id];
  try {
    storage?.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in private browsing.
  }
  return next;
}

export function clearExplored(storage: Pick<Storage, 'removeItem'> | undefined = globalThis.localStorage): string[] {
  try {
    storage?.removeItem(PROGRESS_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
  return [];
}

export function exploredPercent(count: number, total: number): number {
  if (total <= 0 || count <= 0) return 0;
  return Math.min(100, Math.round((count / total) * 100));
}
