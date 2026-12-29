import { describe, expect, it } from 'vitest';
import { decodeHash, encodeHash } from './hashLink';

describe('shareable hash links', () => {
  it('round-trips a place id with special characters', () => {
    const id = 'way/123 456';
    expect(decodeHash(encodeHash({ kind: 'place', id }))).toEqual({ kind: 'place', id });
  });
  it('round-trips a bookmark view', () => {
    expect(decodeHash(encodeHash({ kind: 'bookmark', id: 'ab1-front' }))).toEqual({
      kind: 'bookmark', id: 'ab1-front',
    });
  });
  it('round-trips a camera within rounding', () => {
    const camera = { x: 120.44, z: -80.26, azimuth: 0.1234, polar: 1.1, radius: 210 };
    const back = decodeHash(encodeHash({ kind: 'camera', camera }));
    expect(back?.kind).toBe('camera');
    if (back?.kind === 'camera') {
      expect(back.camera.x).toBeCloseTo(120.4);
      expect(back.camera.z).toBeCloseTo(-80.3);
      expect(back.camera.radius).toBe(210);
    }
  });
  it('rejects garbage and out-of-range cameras', () => {
    expect(decodeHash('')).toBeNull();
    expect(decodeHash('#nonsense')).toBeNull();
    expect(decodeHash('#cam=99999,0,0,1,100')).toBeNull();
    expect(decodeHash('#cam=a,b,c,d,e')).toBeNull();
  });
  it('clamps polar angle into a sane range', () => {
    const back = decodeHash('#cam=0,0,0,9,100');
    expect(back?.kind).toBe('camera');
    if (back?.kind === 'camera') expect(back.camera.polar).toBeLessThanOrEqual(1.45);
  });
});
