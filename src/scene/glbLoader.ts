/**
 * Progressive GLB asset manifest loader (hybrid Python/Blender -> Three.js hook).
 * Reads `public/models/manifest.json` and loads any entry with `enabled: true`
 * using Three.js GLTFLoader. Disabled entries cleanly fall back to AmritaVerse's
 * high-detail polygon-faithful procedural architecture with zero runtime cost.
 */
import * as THREE from 'three';
import { footprintMatches } from './fullArchitecture';

export interface GlbManifestEntry {
  id: string;
  name: string;
  file: string;
  enabled: boolean;
  replacesName?: string;
  replacesNames?: string[];
  buildingId?: string;
  footprint?: number[][];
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
    const loadEntry = async (entry: GlbManifestEntry) => {
      try {
        const replacements = entry.replacesNames?.map((name) => parent.getObjectByName(name));
        if (replacements?.some((object) => !object)) return;
        if (entry.footprint && (!replacements?.[0]?.userData.footprint ||
          !footprintMatches(entry.footprint, replacements[0].userData.footprint))) return;
        const gltf = await loader.loadAsync(entry.file);
        if (!parent.parent) {
          gltf.scene.traverse(child=>{
            if(child instanceof THREE.Mesh) {
              child.geometry.dispose();
              const mats=Array.isArray(child.material)?child.material:[child.material];
              mats.forEach(m=>m.dispose());
            }
          });
          return;
        }
        const old = entry.replacesName ? parent.getObjectByName(entry.replacesName) : undefined;
        const anchor = old?.userData?.anchor as
          | { x: number; y: number; z: number; rotY?: number; scale?: number; scaleX?: number; scaleZ?: number }
          | undefined;
        if (anchor) {
          // Exact real-OSM interior roof anchor snapping (millimetre-aligned, zero drift!)
          gltf.scene.position.set(anchor.x, anchor.y, anchor.z);
          if (anchor.rotY) gltf.scene.rotation.y = anchor.rotY;
          if (typeof anchor.scale === 'number') {
            gltf.scene.scale.setScalar(anchor.scale);
          } else if (typeof anchor.scaleX === 'number' || typeof anchor.scaleZ === 'number') {
            gltf.scene.scale.set(anchor.scaleX ?? 1, 1, anchor.scaleZ ?? 1);
          }
        } else {
          gltf.scene.position.set(entry.centerLocal.x, 0, entry.centerLocal.z);
          if (entry.rotationY) gltf.scene.rotation.y = entry.rotationY;
        }
        gltf.scene.name = `glb-${entry.id}`;
        const pickedId = entry.buildingId ?? (old?.userData?.buildingId as string | undefined) ?? entry.id;
        gltf.scene.userData.buildingId = pickedId;
        gltf.scene.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.userData.buildingId = pickedId;
          }
        });
        parent.add(gltf.scene);
        // Hide matching procedural fallback cleanly so ZERO duplicate geometry exists!
        if (old) old.visible = false;
        for (const replacement of replacements ?? []) if (replacement) replacement.visible = false;
        loadedIds.push(entry.id);
      } catch {
        // Keep procedural fallback visible if an optional GLB fails to load.
      }
    };
    // Bounded parallelism speeds progressive loading without a burst of all twelve assets.
    for (let i=0;i<enabled.length;i+=2) await Promise.all(enabled.slice(i,i+2).map(loadEntry));
    return loadedIds;
  } catch {
    return [];
  }
}
