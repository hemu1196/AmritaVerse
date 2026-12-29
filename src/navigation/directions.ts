/** Turn-by-turn directions from a route polyline. Pure, unit-tested.
 * Coordinates are local metres: X east, Z south (north = -Z). */
export type TurnKind = 'start' | 'straight' | 'slight-left' | 'slight-right' |
  'left' | 'right' | 'sharp-left' | 'sharp-right' | 'u-turn' | 'arrive';

export interface DirectionStep {
  kind: TurnKind;
  instruction: string;
  distanceM: number;
  bearingDeg: number;
}

const COMPASS = ['north','north-east','east','south-east','south','south-west','west','north-west'];
export function compassOf(bearingDeg: number): string {
  return COMPASS[Math.round((((bearingDeg % 360) + 360) % 360) / 45) % 8];
}
/** Bearing clockwise from north for a delta in local metres. */
export function bearingOf(dx: number, dz: number): number {
  return ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
}
function turnKind(deltaDeg: number): TurnKind {
  const d = ((deltaDeg + 540) % 360) - 180; // -180..180, + = right
  const a = Math.abs(d);
  if (a < 18) return 'straight';
  if (a > 160) return 'u-turn';
  const side = d > 0 ? 'right' : 'left';
  if (a < 45) return `slight-${side}` as TurnKind;
  if (a < 120) return side as TurnKind;
  return `sharp-${side}` as TurnKind;
}
const TURN_TEXT: Record<TurnKind, string> = {
  start: 'Head', straight: 'Continue straight', 'slight-left': 'Bear slightly left',
  'slight-right': 'Bear slightly right', left: 'Turn left', right: 'Turn right',
  'sharp-left': 'Turn sharply left', 'sharp-right': 'Turn sharply right',
  'u-turn': 'Make a U-turn', arrive: 'Arrive at your destination',
};
export function formatStepDistance(m: number): string {
  return m < 1000 ? `${Math.max(5, Math.round(m / 5) * 5)} m` : `${(m / 1000).toFixed(2)} km`;
}

/**
 * Simplify a polyline into legs: drop near-duplicate points, merge
 * near-collinear segments, then emit one step per leg with the turn at
 * its start. `destinationName` labels the arrival step.
 */
export function directionsFromRoute(
  points: [number, number][],
  destinationName = 'your destination',
): DirectionStep[] {
  const pts: [number, number][] = [];
  for (const p of points) {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 2) pts.push(p);
  }
  if (pts.length < 2) {
    return [{ kind: 'arrive', instruction: `You are at ${destinationName}.`, distanceM: 0, bearingDeg: 0 }];
  }
  interface Leg { bearing: number; distance: number }
  const legs: Leg[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0];
    const dz = pts[i + 1][1] - pts[i][1];
    const distance = Math.hypot(dx, dz);
    if (distance < 0.5) continue;
    const bearing = bearingOf(dx, dz);
    const prev = legs[legs.length - 1];
    if (prev) {
      const delta = Math.abs(((bearing - prev.bearing + 540) % 360) - 180);
      if (delta < 14) { // near-collinear: extend the leg
        const total = prev.distance + distance;
        prev.bearing = (prev.bearing * prev.distance + bearing * distance) / total;
        prev.distance = total;
        continue;
      }
    }
    legs.push({ bearing, distance });
  }
  const steps: DirectionStep[] = legs.map((leg, i) => {
    if (i === 0) {
      return {
        kind: 'start' as TurnKind,
        instruction: `Head ${compassOf(leg.bearing)} for ${formatStepDistance(leg.distance)}.`,
        distanceM: leg.distance, bearingDeg: leg.bearing,
      };
    }
    const kind = turnKind(leg.bearing - legs[i - 1].bearing);
    return {
      kind,
      instruction: `${TURN_TEXT[kind]}, then continue ${compassOf(leg.bearing)} for ${formatStepDistance(leg.distance)}.`,
      distanceM: leg.distance, bearingDeg: leg.bearing,
    };
  });
  steps.push({
    kind: 'arrive',
    instruction: `Arrive at ${destinationName}.`,
    distanceM: 0, bearingDeg: legs[legs.length - 1]?.bearing ?? 0,
  });
  return steps;
}

/** Total climb proxy: we have no verified elevation profile, so this
 * returns null (unknown) rather than inventing ascent figures. */
export function routeClimbM(): number | null { return null; }
