export type SheetSnap = 'collapsed' | 'mid' | 'expanded';

export function nextSheetSnap(current: SheetSnap): SheetSnap {
  return current === 'collapsed' ? 'mid' : current === 'mid' ? 'expanded' : 'collapsed';
}

export function sheetSnapFromDelta(current: SheetSnap, deltaY: number, threshold = 48): SheetSnap {
  // Negative deltaY = dragged UP (expand); positive = dragged DOWN (collapse).
  if (deltaY <= -threshold) {
    return current === 'collapsed' ? 'mid' : 'expanded';
  }
  if (deltaY >= threshold) {
    return current === 'expanded' ? 'mid' : 'collapsed';
  }
  return current;
}
