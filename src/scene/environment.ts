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
  morning: { id:'morning', label:'Early morning', sky:'#b9d6e8', fog:'#c7dce8', fogNear:1400, fogFar:5600, sunColor:'#ffe5bc', sunIntensity:2.25, sunAzimuthDeg:95, sunElevationDeg:26, hemisphereIntensity:1.05, exposure:1.06, lampIntensity:0.3, windowGlow:0.06, stars:0, rain:false, cloudOpacity:0.72 },
  midday: { id:'midday', label:'Midday', sky:'#9ec8e8', fog:'#c2d8ea', fogNear:1850, fogFar:6800, sunColor:'#fff4e0', sunIntensity:2.6, sunAzimuthDeg:180, sunElevationDeg:68, hemisphereIntensity:1.05, exposure:1.06, lampIntensity:0.1, windowGlow:0, stars:0, rain:false, cloudOpacity:0.78 },
  golden: { id:'golden', label:'Golden hour', sky:'#eab985', fog:'#d7b08e', fogNear:1400, fogFar:5600, sunColor:'#ffc074', sunIntensity:2.45, sunAzimuthDeg:260, sunElevationDeg:20, hemisphereIntensity:0.92, exposure:1.12, lampIntensity:0.95, windowGlow:0.28, stars:0, rain:false, cloudOpacity:0.72 },
  sunset: { id:'sunset', label:'Sunset', sky:'#d9976f', fog:'#b8897c', fogNear:1300, fogFar:5200, sunColor:'#ffab6b', sunIntensity:2.15, sunAzimuthDeg:270, sunElevationDeg:14, hemisphereIntensity:0.86, exposure:1.14, lampIntensity:1.9, windowGlow:0.55, stars:0.12, rain:false, cloudOpacity:0.68 },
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
