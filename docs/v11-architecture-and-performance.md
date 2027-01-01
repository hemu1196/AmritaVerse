# AmritaVerse v11.0 — Architecture & Performance Report

## 1. Hybrid Rendering Pipeline
1. **GIS Data Layer (`src/gis/osm.ts`):** Live Overpass API (`6 s` timeout) → `localStorage` cache → bundled OSM snapshot fallback (`99` buildings, `86` roads, `way/128964693` campus boundary, `way/128964718` railway).
2. **Offline Original GLB Pipeline (`pipeline/`):** Pure-Python + Pillow (`arch_kit.py`, `build_v92_landmarks.py`, `build_v11_campus.py`) plus v9.1 Blender-authored exteriors (`ab1/ab2/ab3-complete.glb`). Zero runtime Blender requirement.
3. **Runtime Three.js World (`src/scene/`):** Continuous `12 km` terrain (`terrain.ts`), batched polygon buildings & recessed residence facades (`osmWorld.ts`, `residenceFacade.ts`, `structure.ts`), bounded progressive GLB loading (batches of 2, `glbLoader.ts`), WebXR AR/VR session controller (`immersive.ts`, `xrCapabilities.ts`, `CampusScene.ts`).
4. **React Dashboard (`src/ui/`):** Midnight Blue, Jade Explorer, and Violet Horizon CSS custom properties (`--explore-*`), semantic building-category dots/colours (`visualPalette.ts`), local exploration progress (`progress.ts`), responsive bottom sheet, AI assistant, and 2D Canvas map.

## 2. Live Asset Payload & Validation
- Validated via `python3 pipeline/validate_glb.py`: **ALL 23 GLBs valid** (**14 live** + 9 staged/superseded).
- **v11.0 additions:**
  - `models/academic/ab1-wing-roofs.glb`: `58,232 B` (`594` tris) — 6-wing overhanging Mangalore terracotta roofs + solar strips.
  - `models/landmarks/vasishta-roof.glb`: `9,804 B` (`36` tris) — snug overhanging terracotta hipped roof + raised ridge clerestory monitor.
- **Total live GLB payload:** `7.37 MB` (`7,373,696 B` / `96,682` tris) uncompressed (vs. `2.5 MB` single-bundle reference). `gltfpack` and `draco_encoder` are not installed on this MacBook; installing `@gltf-transform/cli` or `gltfpack` in CI is the highest-ROI next size reduction (`~65–80%` expected savings → `~1.8–2.5 MB`).

## 3. Measured Runtime Performance (Headless SwiftShader — NOT Real-Device FPS)
| Viewport | Draw Calls | Triangles | Geometries | Textures | Software FPS |
| --- | ---: | ---: | ---: | ---: | ---: |
| Desktop (`1440×900`, initial load) | 440 | 1,295,193 | 534 | 110 | 25 *(SwiftShader)* |
| Mobile (`390×844`, initial load) | 249 | 788,799 | 357 | 74 | 24 *(SwiftShader)* |

> **Important:** Software WebGL (CPU SwiftShader in headless Chrome) runs significantly slower than hardware GPUs. Real-device FPS on **MacBook Air (Apple Silicon)** and **iPhone Safari** has **not** been measured in this automated run and should be recorded manually before claiming hardware frame-rate targets.

## 4. Security & Quality Gates
- `npm audit`: **0 vulnerabilities** (Vitest `5.1.2`).
- `npm run typecheck`: **0 errors**.
- `npm test`: **28/28 files, 161/161 tests passed**.
- `npm run build`: clean `dist/` in **~785 ms**.
- Service Worker cache: **`amritaverse-v11.0.0`**.
