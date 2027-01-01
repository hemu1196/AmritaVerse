/** Environment presets for AmritaVerse. Pure config, unit-tested.
 * Sun azimuth: degrees clockwise from north; elevation above horizon.
 * IST Now maps Asia/Kolkata local time to a preset (illustrative, not an
 * ephemeris — labelled as such in the UI). */
export type EnvironmentPresetId =
  | 'morning' | 'midday' | 'golden' | 'sunset' | 'night' | 'overcast' | 'rain';

export interface EnvironmentPreset {
  id: EnvironmentPresetId;
  label: string;
  sky: string;
  fog: string;
  fogNear: number;
  fogFar: number;
  sunColor: string;
  sunIntensity: number;
  sunAzimuthDeg: number;
  sunElevationDeg: number;
  hemisphereIntensity: number;
  exposure: number;
  lampIntensity: number;
  windowGlow: number; // 0..1 lit-window emissive strength
  stars: number; // 0..1
  rain: boolean;
  cloudOpacity: number;
}

export const ENVIRONMENT_PRESETS: Record<EnvironmentPresetId, EnvironmentPreset> = {
  morning: { id:'morning', label:'Morning', sky:'#bcd9eb', fog:'#cadfe9', fogNear:950, fogFar:3800, sunColor:'#ffe5bc', sunIntensity:2.35, sunAzimuthDeg:95, sunElevationDeg:30, hemisphereIntensity:1.15, exposure:1.08, lampIntensity:0.25, windowGlow:0.05, stars:0, rain:false, cloudOpacity:0.65 },
  midday: { id:'midday', label:'Afternoon', sky:'#9ec8e8', fog:'#c4dae9', fogNear:1100, fogFar:4200, sunColor:'#fff5e4', sunIntensity:2.65, sunAzimuthDeg:180, sunElevationDeg:68, hemisphereIntensity:1.15, exposure:1.08, lampIntensity:0.08, windowGlow:0, stars:0, rain:false, cloudOpacity:0.72 },
  golden: { id:'golden', label:'Evening', sky:'#e8b588', fog:'#d7b194', fogNear:900, fogFar:3600, sunColor:'#ffc178', sunIntensity:2.55, sunAzimuthDeg:260, sunElevationDeg:22, hemisphereIntensity:0.96, exposure:1.14, lampIntensity:1.15, windowGlow:0.35, stars:0.05, rain:false, cloudOpacity:0.68 },
  sunset: { id:'sunset', label:'Evening', sky:'#d9976f', fog:'#be9184', fogNear:880, fogFar:3500, sunColor:'#ffab6b', sunIntensity:2.25, sunAzimuthDeg:270, sunElevationDeg:15, hemisphereIntensity:0.9, exposure:1.15, lampIntensity:1.9, windowGlow:0.55, stars:0.12, rain:false, cloudOpacity:0.65 },
  night: { id:'night', label:'Night', sky:'#0d1b2e', fog:'#13283f', fogNear:520, fogFar:2600, sunColor:'#9db8dd', sunIntensity:0.42, sunAzimuthDeg:300, sunElevationDeg:38, hemisphereIntensity:0.28, exposure:0.96, lampIntensity:3.2, windowGlow:1, stars:1, rain:false, cloudOpacity:0.25 },
  overcast: { id:'overcast', label:'Overcast', sky:'#b8c4c9', fog:'#b8c4c9', fogNear:720, fogFar:3200, sunColor:'#e8ecec', sunIntensity:1.2, sunAzimuthDeg:170, sunElevationDeg:55, hemisphereIntensity:1.25, exposure:0.94, lampIntensity:0.65, windowGlow:0.15, stars:0, rain:false, cloudOpacity:0.95 },
  rain: { id:'rain', label:'Rainy', sky:'#95abb8', fog:'#a3b8c2', fogNear:580, fogFar:2500, sunColor:'#d7e0e4', sunIntensity:0.95, sunAzimuthDeg:170, sunElevationDeg:50, hemisphereIntensity:1.12, exposure:0.92, lampIntensity:1.45, windowGlow:0.4, stars:0, rain:true, cloudOpacity:0.95 },
};

/** Four primary selectable environment modes requested in the streamlined topbar. */
export const FOUR_ENVIRONMENTS: EnvironmentPresetId[] = ['morning', 'midday', 'golden', 'rain'];

export const ENVIRONMENT_ORDER: EnvironmentPresetId[] =
  ['morning','midday','golden','sunset','night','overcast','rain'];

/** Map an IST hour (0-23.99) to a preset. Illustrative bands. */
export function presetForIstHour(hour: number): EnvironmentPresetId {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5.5 && h < 9) return 'morning';
  if (h >= 9 && h < 16) return 'midday';
  if (h >= 16 && h < 18) return 'golden';
  if (h >= 18 && h < 19.25) return 'sunset';
  return 'night';
}

/** Current preset for Asia/Kolkata time at the given instant. */
export function istNowPreset(now: Date = new Date()): EnvironmentPresetId {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', hour: 'numeric', minute: 'numeric', hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return presetForIstHour(hour + minute / 60);
}

/** Sun position in local metres (X east, Y up, Z south; north = -Z). */
export function sunPosition(preset: EnvironmentPreset, radius = 1400): { x: number; y: number; z: number } {
  const az = (preset.sunAzimuthDeg * Math.PI) / 180;
  const el = (preset.sunElevationDeg * Math.PI) / 180;
  return {
    x: Math.sin(az) * Math.cos(el) * radius,
    y: Math.max(40, Math.sin(el) * radius),
    z: -Math.cos(az) * Math.cos(el) * radius,
  };
}
