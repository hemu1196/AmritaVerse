import { describe, expect, it } from 'vitest';
import { clearExplored, exploredPercent, loadExplored, markExplored } from './progress';

function memStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
}

describe('campus exploration progress tracker', () => {
  it('deduplicates visited ids and persists to storage', () => {
    const s = memStorage();
    let list = loadExplored(s);
    expect(list).toEqual([]);
    list = markExplored(list, 'way/380925364', s);
    list = markExplored(list, 'way/380925364', s);
    list = markExplored(list, 'way/380702790', s);
    expect(list).toEqual(['way/380925364', 'way/380702790']);
    expect(loadExplored(s)).toEqual(list);
    expect(clearExplored(s)).toEqual([]);
    expect(loadExplored(s)).toEqual([]);
  });

  it('computes bounded exploration percentage safely', () => {
    expect(exploredPercent(0, 44)).toBe(0);
    expect(exploredPercent(11, 44)).toBe(25);
    expect(exploredPercent(50, 44)).toBe(100);
    expect(exploredPercent(3, 0)).toBe(0);
  });
});
