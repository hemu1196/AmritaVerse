/**
 * Automatic quality controller: if FPS stays below target, step the tier
 * down (ultra → high → medium → low); never auto-step up (avoids oscillation).
 * Pure logic, unit-tested; the scene feeds it measured FPS each second.
 */
export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';

export const TIER_ORDER: QualityTier[] = ['low', 'medium', 'high', 'ultra'];

export interface QualityController {
  tier: QualityTier;
  /** Feed one FPS sample (per second). Returns the tier to apply, or null. */
  sample: (fps: number) => QualityTier | null;
}

export function createQualityController(
  initial: QualityTier,
  opts: { targetFps?: number; lowSamplesToDrop?: number } = {},
): QualityController {
  const target = opts.targetFps ?? 28;
  const needed = opts.lowSamplesToDrop ?? 3;
  let tier = initial;
  let lowStreak = 0;
  return {
    get tier() {
      return tier;
    },
    sample(fps: number) {
      if (!Number.isFinite(fps) || fps <= 0) return null;
      if (fps >= target) {
        lowStreak = 0;
        return null;
      }
      lowStreak++;
      if (lowStreak < needed) return null;
      const idx = TIER_ORDER.indexOf(tier);
      if (idx <= 0) {
        lowStreak = 0;
        return null; // already lowest; stay
      }
      tier = TIER_ORDER[idx - 1];
      lowStreak = 0;
      return tier;
    },
  };
}
