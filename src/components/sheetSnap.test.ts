import { describe, expect, it } from 'vitest';
import { nextSheetSnap, sheetSnapFromDelta } from './sheetSnap';

describe('MobileBottomSheet snap logic', () => {
  it('cycles collapsed -> mid -> expanded -> collapsed on tap', () => {
    expect(nextSheetSnap('collapsed')).toBe('mid');
    expect(nextSheetSnap('mid')).toBe('expanded');
    expect(nextSheetSnap('expanded')).toBe('collapsed');
  });

  it('expands on upward drag and collapses on downward drag', () => {
    expect(sheetSnapFromDelta('collapsed', -70)).toBe('mid');
    expect(sheetSnapFromDelta('mid', -70)).toBe('expanded');
    expect(sheetSnapFromDelta('expanded', 70)).toBe('mid');
    expect(sheetSnapFromDelta('mid', 70)).toBe('collapsed');
    expect(sheetSnapFromDelta('mid', -10)).toBe('mid');
  });
});
