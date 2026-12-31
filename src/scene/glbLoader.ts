/**
 * Progressive GLB asset manifest loader (hybrid Python/Blender -> Three.js hook).
 * Reads `public/models/manifest.json` and loads any entry with `enabled: true`
 * using Three.js GLTFLoader. Disabled entries cleanly fall back to AmritaVerse's
 * high-detail polygon-faithful procedural architecture with zero runtime cost.
 */
import * as THREE from 'three';

export interface GlbManifestEntry {
  id: string;
  name: string;
  file: string;
  enabled: boolean;
  replacesName?: string;
  centerLocal: { x: number; z: number };
  rotationY?: number;
  heightM: number;
  status: string;
  license: string;
}

export interface GlbManifest {
  version: string;
  models: GlbManifestEntry[];
}

export async function loadEnabledGlbModels(
  parent: THREE.Group,
  manifestUrl = 'models/manifest.json',
): Promise<string[]> {
  try {
    const res = await fetch(manifestUrl);
    if (!res.ok) return [];
    const manifest = (await res.json()) as GlbManifest;
    const enabled = (manifest.models ?? []).filter((m) => m.enabled);
    if (!enabled.length) return [];

    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    const loadedIds: string[] = [];
    for (const entry of enabled) {
      try {
        const gltf = await loader.loadAsync(entry.file);
        gltf.scene.position.set(entry.centerLocal.x, 0, entry.centerLocal.z);
        if (entry.rotationY) gltf.scene.rotation.y = entry.rotationY;
        gltf.scene.name = `glb-${entry.id}`;
        gltf.scene.userData.buildingId = entry.id;
        gltf.scene.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.userData.buildingId = entry.id;
          }
        });
        parent.add(gltf.scene);
        // Hide matching procedural fallback cleanly so ZERO duplicate geometry exists!
        if (entry.replacesName) {
          const old = parent.getObjectByName(entry.replacesName);
          if (old) old.visible = false;
        }
        loadedIds.push(entry.id);
      } catch {
        // Keep procedural fallback visible if an optional GLB fails to load.
      }
    }
    return loadedIds;
  } catch {
    return [];
  }
}
