/** Shareable hash links: #place=<id> or #cam=<x>,<z>,<az>,<polar>,<radius>. */
export interface CameraHash {
  x: number;
  z: number;
  azimuth: number;
  polar: number;
  radius: number;
}

export type HashTarget =
  | { kind: 'place'; id: string }
  | { kind: 'camera'; camera: CameraHash }
  | { kind: 'bookmark'; id: string };

const r1 = (n: number) => Math.round(n * 10) / 10;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

export function encodeHash(target: HashTarget): string {
  if (target.kind === 'place') return `#place=${encodeURIComponent(target.id)}`;
  if (target.kind === 'bookmark') return `#view=${encodeURIComponent(target.id)}`;
  const c = target.camera;
  return `#cam=${r1(c.x)},${r1(c.z)},${r3(c.azimuth)},${r3(c.polar)},${Math.round(c.radius)}`;
}

export function decodeHash(hash: string): HashTarget | null {
  const h = hash.replace(/^#/, '');
  if (!h) return null;
  const params = new URLSearchParams(h);
  const place = params.get('place');
  if (place) return { kind: 'place', id: place };
  const view = params.get('view');
  if (view) return { kind: 'bookmark', id: view };
  const cam = params.get('cam');
  if (cam) {
    const parts = cam.split(',').map(Number);
    if (parts.length === 5 && parts.every((n) => Number.isFinite(n))) {
      const [x, z, azimuth, polar, radius] = parts;
      if (Math.abs(x) > 5000 || Math.abs(z) > 5000 || radius < 10 || radius > 3000) return null;
      return {
        kind: 'camera',
        camera: { x, z, azimuth, polar: Math.min(1.45, Math.max(0.15, polar)), radius },
      };
    }
  }
  return null;
}
