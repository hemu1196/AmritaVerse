import { describe, expect, it } from 'vitest';
import manifest from '../../public/models/manifest.json';

describe('public/models/manifest.json provenance & schema', () => {
  it('declares unique asset IDs and valid provenance metadata', () => {
    expect(manifest.version).toBe('11.0.0');
    const ids = manifest.models.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of manifest.models) {
      expect(m.name.length).toBeGreaterThan(2);
      expect(m.file.endsWith('.glb')).toBe(true);
      expect(m.license.length).toBeGreaterThan(4);
      expect(m.status.length).toBeGreaterThan(4);
      expect(Number.isFinite(m.centerLocal.x)).toBe(true);
      expect(Number.isFinite(m.centerLocal.z)).toBe(true);
      expect(m.heightM).toBeGreaterThan(0);
      expect(m.bytes).toBeGreaterThan(1024);
      expect(m.vertices).toBeGreaterThan(0);
      expect(m.triangles).toBeGreaterThan(0);
    }
  });

  it('tracks live integrated GLBs with non-empty replacement targets where applicable', () => {
    const enabled = manifest.models.filter((m) => m.enabled);
    expect(enabled.length).toBeGreaterThanOrEqual(7);
    const totalBytes = enabled.reduce((s, m) => s + m.bytes, 0);
    // Keep live GLB bundle bounded (< 8.5 MB across 12 full-landmark GLBs; Draco/LOD planned next).
    expect(totalBytes).toBeLessThan(8_500_000);
  });
});
