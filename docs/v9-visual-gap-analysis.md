# AmritaVerse v9.0 — Visual Gap Analysis & Digital Twin Status

**Branch:** `feat/amritaverse-v9-digital-twin` (stacked cleanly on PR #8 `0cd9698` and PR #7 `1120394`, preserving `origin/main` `09f1228`)  
**Official Project Name:** `AmritaVerse`  
**Reference Studied (Read-Only):** `IDEA-Amrita/Amrita-3D-Map` (`license: null` — **zero unauthorized source code, models, or textures reused**).

## 1. PR Stack Status

| PR | Branch | Commit | Status | Scope |
| --- | --- | --- | --- | --- |
| PR #6 | `fix/amritaverse-v7.0.1-stability` | `cfe04df` | **Merged** (`09f1228`) | WebGL fallback, assistant aliases, chip wrapping, API timeouts |
| PR #7 | `feat/amritaverse-7.1-infrastructure` | `1120394` | Open | Entrance & train GLBs, PBR asphalt roads, crossing deck/barriers, modular boundary wall, sunset/Western Ghats |
| PR #8 | `feat/amritaverse-v8-high-fidelity-assets` | `0cd9698` | Open | Modular 12-mat PBR `arch_kit.py`, `central-library-crown.glb`, `auditorium-vault.glb`, `cir-atrium.glb`, anchor snapping |
| **PR #9** | `feat/amritaverse-v9-digital-twin` | *(this branch)* | Open | `ab1-flagship.glb`, speed-breakers, soaring birds, Cultural & Heritage tour, GLB binary test suite |

## 2. Building Representation Matrix (Live GLB vs. Procedural)

| Landmark | Primary Representation | Accuracy / Confidence |
| --- | --- | --- |
| **Academic Block I** | **LIVE GLB `ab1-flagship.glb`** (`239.6 KB`, `2,786` tris, embedded terracotta + `AMRITA` fascia PNGs) + real 25-vertex OSM wings & Saraswati fountain | Footprint: OSM verified; central elevation: photo-referenced approx. |
| **Central Library** | **LIVE GLB `central-library-crown.glb`** (`251.0 KB`, `2,900` tris, copper patina PNG) + real 43-vertex OSM wings | Footprint: OSM verified; dome/heights: approx. |
| **Auditorium** | **LIVE GLB `auditorium-vault.glb`** (`150.9 KB`, `1,796` tris, metal + terracotta PNGs) + real OSM hall base | Footprint: OSM verified; vault/heights: approx. |
| **CIR** | **LIVE GLB `cir-atrium.glb`** (`32.1 KB`, `354` tris) + real 20-vertex OSM footprint | Footprint: OSM verified; atrium/heights: approx. |
| **Swimming Pool Pavilion** | **LIVE GLB `pool-pavilion.glb`** (`44.0 KB`, `696` tris) + tiled deck & lane ropes | Pool frame: OSM verified; pavilion: approx. |
| **Main Entrance Welcome Pavilion** | **LIVE GLB `main-entrance.glb`** (`71.3 KB`, `816` tris, terracotta PNG) + plaza/palms | Photo-inspired public exterior (non-security, approx.) |
| **Passenger Train** | **LIVE GLB `passenger-train.glb`** (`268.9 KB`, `3,376` tris) animated on real OSM track `128964718` | Track centerline: OSM verified; train/barriers: demo simulation |
| **15 Hostels / Canteens / Halls** | **LIVE GLB `pitched-roofs.glb`** (`23.9 KB`, `232` tris, terracotta + standing-seam PNGs) + hollow courtyard OSM walls | Footprints: OSM verified; roofs/heights: approx. |
| **AB-2, AB-3, ASB, Guest House, Canteens** | Merged real OSM polygons + instanced facade/window/column/balcony/solar kit | Footprints: OSM verified; heights/interiors: approx. |
| **AB-4** | Not present in current OpenStreetMap snapshot (`amrita-osm-snapshot.json`) | Honestly marked unverified; zero invented coordinates |

## 3. Automated Validation & Asset Budgets

- Every single GLB in `public/models/manifest.json` is validated on every `npm test` run by `src/data/manifest.test.ts` (file existence, `glTF` magic `0x46546C67`, version `2`, exact byte length, unique IDs, non-zero triangles/vertices, license & provenance metadata).
- Total live GLB payload: **`~1.08 MB`** across **8 live GLB assets** (progressive async loading, zero Draco WASM overhead, zero duplicate rendering via `replacesName` + `userData.anchor`).

## 4. Known Remaining Limitations

- Physical-device FPS on iPhone Safari / MacBook Chrome remain to be measured against the preview URL (all automated measurements use headless Chrome SwiftShader).
- `AB-4` is absent from the public OSM snapshot; no speculative building footprint was invented.
- Real DEM elevation tiles for the Western Ghats and full Blender-sculpted interiors remain future opportunities.
- Existing offline-staged academic shells (`ab1-footprint`, `ab2-courtyard`, `ab3-academic`, `central-library`, `auditorium`) stay disabled so unified `faceRanges` click-picking and rich procedural courtyards remain intact.
