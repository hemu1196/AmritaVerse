/** Environment presets for AmritaVerse AI 3.0. Pure config, unit-tested.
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
  morning: { id:'morning', label:'Early morning', sky:'#cfe6f2', fog:'#dcebf0', fogNear:900, fogFar:4200, sunColor:'#ffe3b3', sunIntensity:2.1, sunAzimuthDeg:95, sunElevationDeg:24, hemisphereIntensity:0.95, exposure:1.02, lampIntensity:0.35, windowGlow:0.08, stars:0, rain:false, cloudOpacity:0.75 },
  midday: { id:'midday', label:'Midday', sky:'#bfe0f2', fog:'#cfe4ee', fogNear:1100, fogFar:4800, sunColor:'#fff2dd', sunIntensity:2.5, sunAzimuthDeg:180, sunElevationDeg:68, hemisphereIntensity:0.95, exposure:1.05, lampIntensity:0.12, windowGlow:0, stars:0, rain:false, cloudOpacity:0.85 },
  golden: { id:'golden', label:'Golden hour', sky:'#f6c98a', fog:'#ecc39a', fogNear:800, fogFar:3800, sunColor:'#ffb45e', sunIntensity:2.2, sunAzimuthDeg:262, sunElevationDeg:16, hemisphereIntensity:0.62, exposure:1.04, lampIntensity:1.1, windowGlow:0.35, stars:0, rain:false, cloudOpacity:0.8 },
  sunset: { id:'sunset', label:'Sunset', sky:'#f2a56b', fog:'#e8a87e', fogNear:700, fogFar:3400, sunColor:'#ff9a4d', sunIntensity:1.9, sunAzimuthDeg:272, sunElevationDeg:7, hemisphereIntensity:0.5, exposure:1.0, lampIntensity:2.2, windowGlow:0.65, stars:0.15, rain:false, cloudOpacity:0.75 },
  night: { id:'night', label:'Night', sky:'#0d1b2e', fog:'#12263c', fogNear:450, fogFar:2600, sunColor:'#9db8dd', sunIntensity:0.35, sunAzimuthDeg:300, sunElevationDeg:38, hemisphereIntensity:0.22, exposure:0.92, lampIntensity:3.2, windowGlow:1, stars:1, rain:false, cloudOpacity:0.25 },
  overcast: { id:'overcast', label:'Overcast', sky:'#b8c4c9', fog:'#b8c4c9', fogNear:650, fogFar:3200, sunColor:'#e8ecec', sunIntensity:1.15, sunAzimuthDeg:170, sunElevationDeg:55, hemisphereIntensity:1.25, exposure:0.92, lampIntensity:0.7, windowGlow:0.15, stars:0, rain:false, cloudOpacity:1 },
  rain: { id:'rain', label:'Rain', sky:'#93a7b2', fog:'#9db2bc', fogNear:380, fogFar:2200, sunColor:'#d7e0e4', sunIntensity:0.85, sunAzimuthDeg:170, sunElevationDeg:50, hemisphereIntensity:1.05, exposure:0.88, lampIntensity:1.4, windowGlow:0.4, stars:0, rain:true, cloudOpacity:1 },
};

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
