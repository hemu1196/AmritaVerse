/**
 * Exact metric coordinate bridge between the authorized reference campus GLB
 * (origin 10.9027, 76.9006) and AmritaVerse local coordinates (origin 10.9036, 76.8997).
 */
export const AV_ORIGIN = { lat: 10.9036, lon: 76.8997 } as const;
export const REF_ORIGIN = { lat: 10.9027, lon: 76.9006 } as const;
const EARTH_R_AV = 6_371_008.8;

const RAD = Math.PI / 180;

/** Metres east (+X) and south (+Z) from AmritaVerse origin to reference origin. */
export const REF_OFFSET_X = (REF_ORIGIN.lon - AV_ORIGIN.lon) * RAD * EARTH_R_AV * Math.cos(AV_ORIGIN.lat * RAD);
export const REF_OFFSET_Z = -(REF_ORIGIN.lat - AV_ORIGIN.lat) * RAD * EARTH_R_AV;

export function refToAmritaVerseXZ(rx: number, rz: number): [number, number] {
  return [rx + REF_OFFSET_X, rz + REF_OFFSET_Z];
}

export function amritaVerseToRefXZ(ax: number, az: number): [number, number] {
  return [ax - REF_OFFSET_X, az - REF_OFFSET_Z];
}

export interface AgentQualityBudget {
  pedestrians: number;
  vehicles: number;
  trees: number;
}

export const QUALITY_AGENT_BUDGETS: Record<'low' | 'medium' | 'high' | 'ultra', AgentQualityBudget> = {
  low: { pedestrians: 20, vehicles: 10, trees: 2000 },
  medium: { pedestrians: 60, vehicles: 25, trees: 4500 },
  high: { pedestrians: 120, vehicles: 50, trees: 8395 },
  ultra: { pedestrians: 200, vehicles: 80, trees: 8395 },
};

export type SimulationPreset = 'morning' | 'afternoon' | 'evening' | 'night';

export const SIMULATION_PRESET_FACTORS: Record<SimulationPreset, { pedFactor: number; vehFactor: number; label: string }> = {
  morning: { pedFactor: 1.0, vehFactor: 0.95, label: 'Morning rush (simulated)' },
  afternoon: { pedFactor: 0.85, vehFactor: 0.8, label: 'Afternoon classes (simulated)' },
  evening: { pedFactor: 0.95, vehFactor: 0.75, label: 'Evening stroll (simulated)' },
  night: { pedFactor: 0.3, vehFactor: 0.35, label: 'Quiet night (simulated)' },
};
