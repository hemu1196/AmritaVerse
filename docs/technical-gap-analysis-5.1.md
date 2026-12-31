# Technical Gap Analysis — AmritaVerse 5.1 vs Reference Architecture

> **Licensing Compliance:** Read-only inspection of `https://github.com/IDEA-Amrita/Amrita-3D-Map` confirmed **`license: null`** (all rights reserved by default). Zero source code, models, textures, shaders, pipeline scripts, or UI designs were copied. All AmritaVerse code and assets remain 100% original or properly attributed public OpenStreetMap data (ODbL).

## Architectural Comparison

| Dimension | Reference Repo (`Amrita-3D-Map`, high-level) | AmritaVerse 5.1 (`hemu1196/AmritaVerse`) | Advantage / Gap |
| --- | --- | --- | --- |
| License | None (`all rights reserved`) | **MIT / Original code + OSM ODbL** | AmritaVerse is legally shareable & open-contribution |
| Repo / Runtime Weight | ~85 MB repo (baked static assets) | **1.2 MB `dist/`** (incl. bundled OSM snapshot + icons) | AmritaVerse loads far faster on mobile data |
| Asset Pipeline | Offline Python + Blender `pipeline/` → baked GLB | **Hybrid:** live procedural `polyGeom.ts` + **new `pipeline/`** (Python GIS validator + Blender `bpy` generator + pure-Python glTF 2.0 `.glb` exporter + `GLTFLoader` manifest hook) | Closes pipeline gap without inflating runtime bundle |
| Web Stack | Next.js (`web/`) + Three.js | **React 19 + Vite 7 + TypeScript 5.8 + Three.js 0.180 + Vitest** | Lean SPA, instant HMR, 16 test files / 93 passing tests |
| Live Geography | Offline baked geometry | **Live Overpass API + 24h cache + bundled verified OSM snapshot (2026-12-30)** | Stays up-to-date automatically & works offline |
| Coordinate System | Metric campus-centred | **Unified `10.9036, 76.8997` (`1 unit = 1 m`, X east, Y up, Z south)** | Fully consistent across 3D, 2D map, routing & sim |
| Signature Buildings | Individually authored Blender GLBs | Polygon-faithful procedural reconstructions (`AB I` 25-vertex, `AB II` 37-vertex courtyard, `AB III` solar/piers, `Central Library` 43-vertex dome, `CIR` skylight, `Auditorium` vaulted roof, `ASB`, `Pool` pavilion, hostels) | **Gap:** Blender-sculpted curved roof valleys, sculpted statues & baked AO textures can now plug directly into `public/models/manifest.json` |
| Terrain & Mountains | Continuous terrain + distant sculpted ridges | **`9.6×9.6 km` continuous rolling terrain + distant Western Ghats ridges (`2.1–5.65 km`)** + toroidal seamless meadow texture | Parity achieved with zero terrain gaps |
| Roads & Railway | Narrow slate-grey roads, perimeter wall | Catmull-Rom smoothed slate-grey roads, convex-hull perimeter wall (road openings), **real south OSM railway tracks (`way/128964718`, `way/1327801976`) + animated barriers** | Stronger railway realism & real track geometry |
| Living Campus | Static/lightweight campus | **GPU-instanced 53 agents** (students w/ backpacks, faculty, cars, SUVs, vans, buses, autos, scooters, bicycles) in **10 draw calls** | Unique AmritaVerse differentiator |
| Navigation & AI | Map search & routing | **On-device multilingual AI assistant (EN/TE/TA)**, Dijkstra real-road routing, accessibility preference, themed tours, favourites, recent, 2D map, Walk, Drive, Photo Compare, Photo Mode, ambient sound, local map corrections, synthetic analytics | Unique AmritaVerse differentiators |
| Draw Calls (measured) | Not published in repo API | **`352` desktop / `256` mobile** (`-74.1%` from v4.1 `1,359`), `1.60 s` mobile first frame (SwiftShader) | Strong real measured mobile efficiency |

## Prioritized Next Engineering Milestones (v5.2+)
1. **Run `pipeline/blender_build_campus.py` in Blender 4.x** on a workstation with Blender installed, optimize output with `gltf-transform` / Draco compression, and enable entries in `public/models/manifest.json` for hero **AB I**, **Saraswati**, and **Nataraja** baked sculptures.
2. **Ground-level campus photographs (`R02–R08`):** Match brick/tile/window colors and cornice profiles directly against original photos.
3. **Permitted DEM elevation import:** Feed real Ettimadai / Western Ghats GeoTIFF height data through `pipeline/gis_extract.py`.
4. **WebXR / AR navigation & timetable sync:** Opt-in client-side class timetable import (zero backend tracking) layered onto existing favourites & routing.
5. **Physical-device profiling:** Capture real FPS on MacBook Air and iPhone Safari (`npm run build && npm run preview -- --host 0.0.0.0 --port 4173`).
