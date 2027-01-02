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
  morning: { id:'morning', label:'Morning', sky:'#a8cfe8', fog:'#c2d8e8', fogNear:1500, fogFar:5600, sunColor:'#ffe2b2', sunIntensity:2.35, sunAzimuthDeg:95, sunElevationDeg:30, hemisphereIntensity:1.1, exposure:1.05, lampIntensity:0.2, windowGlow:0.04, stars:0, rain:false, cloudOpacity:0.55 },
  midday: { id:'midday', label:'Afternoon', sky:'#7eb9e8', fog:'#b7d4e6', fogNear:1850, fogFar:6400, sunColor:'#fff7ea', sunIntensity:2.72, sunAzimuthDeg:180, sunElevationDeg:68, hemisphereIntensity:1.08, exposure:1.04, lampIntensity:0.05, windowGlow:0, stars:0, rain:false, cloudOpacity:0.55 },
  golden: { id:'golden', label:'Evening', sky:'#e5ae7d', fog:'#cfa584', fogNear:1400, fogFar:5200, sunColor:'#ffbb6e', sunIntensity:2.62, sunAzimuthDeg:260, sunElevationDeg:22, hemisphereIntensity:0.9, exposure:1.12, lampIntensity:1.35, windowGlow:0.42, stars:0.05, rain:false, cloudOpacity:0.6 },
  sunset: { id:'sunset', label:'Evening', sky:'#d48c64', fog:'#b68476', fogNear:1350, fogFar:5000, sunColor:'#ffa45e', sunIntensity:2.3, sunAzimuthDeg:270, sunElevationDeg:15, hemisphereIntensity:0.86, exposure:1.12, lampIntensity:2.0, windowGlow:0.62, stars:0.12, rain:false, cloudOpacity:0.6 },
  night: { id:'night', label:'Night', sky:'#0d1b2e', fog:'#13283f', fogNear:850, fogFar:4200, sunColor:'#9db8dd', sunIntensity:0.42, sunAzimuthDeg:300, sunElevationDeg:38, hemisphereIntensity:0.28, exposure:0.96, lampIntensity:3.4, windowGlow:1, stars:1, rain:false, cloudOpacity:0.25 },
  overcast: { id:'overcast', label:'Overcast', sky:'#aebec8', fog:'#b5c5ce', fogNear:1250, fogFar:4800, sunColor:'#e8ecec', sunIntensity:1.25, sunAzimuthDeg:170, sunElevationDeg:55, hemisphereIntensity:1.2, exposure:0.94, lampIntensity:0.65, windowGlow:0.15, stars:0, rain:false, cloudOpacity:0.9 },
  rain: { id:'rain', label:'Rainy', sky:'#8da4b4', fog:'#9ab0bc', fogNear:950, fogFar:4200, sunColor:'#d7e0e4', sunIntensity:1.05, sunAzimuthDeg:170, sunElevationDeg:50, hemisphereIntensity:1.08, exposure:0.94, lampIntensity:1.55, windowGlow:0.45, stars:0, rain:true, cloudOpacity:0.92 },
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
