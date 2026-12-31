# AmritaVerse v8.0 — Reference Architecture Audit & Export Strategy

**Branch:** `feat/amritaverse-v8-high-fidelity-assets` (built on `feat/amritaverse-7.1-infrastructure` `1120394`, preserving `origin/main` `09f1228` and Midnight Navigator)  
**Official Project Name:** `AmritaVerse`  
**Reference Studied (Read-Only):** `IDEA-Amrita/Amrita-3D-Map` (no declared open-source license; **zero source code, models, or textures copied or reused**).

---

## 1. Conceptual Comparison

| Pipeline Stage | Reference (`Amrita-3D-Map`) | AmritaVerse v8.0 (Original) |
| --- | --- | --- |
| **Offline Build Engine** | Python + Blender headless scripts outputting a monolithic `campus.glb` | Pure Python 3 + Pillow modular glTF 2.0 engine (`pipeline/arch_kit.py` + `build_v8_assets.py` + `build_v71_assets.py` + `build_pitched_roofs_glb.py`) — zero Blender dependency required on CI/Vercel; Blender 4.x supported optionally via `pipeline/blender_build_campus.py` |
| **Landmark Modelling** | Individual Blender hero scripts merged into one scene binary | Modular zero-duplicate landmark GLBs (`central-library-crown.glb`, `auditorium-vault.glb`, `cir-atrium.glb`, `pool-pavilion.glb`, `main-entrance.glb`, `passenger-train.glb`, `pitched-roofs.glb`) snapped via `userData.anchor` onto real OSM interior roof anchors |
| **Materials & Textures** | Baked Blender PBR textures | Shared 12-material PBR library (`arch_kit.py`) with embedded procedural 256×256 PNGs (Mangalore terracotta, standing-seam metal, brushed copper patina, photovoltaic solar grid) + procedural canvas PBR asphalt/ballast/terrain |
| **Road Generation** | Offline Blender road ribbon merge | Runtime OSM centerline smoothing (`smoothRoadPoints`), differentiated dark-charcoal aggregate PBR asphalt, gravel shoulders, rounded 18-seg joint discs, `polygonOffset`, concrete crossing deck (`42.9, 512.3`), strictly synchronized with `buildRoadGraph` |
| **Elevation & Horizon** | DEM terrain processing | Continuous `9.6×9.6 km` multi-octave terrain + layered Western Ghats ridge rings (`2.05–5.65 km`) with atmospheric fog matching sky presets |
| **Vegetation Instancing** | Scattered offline assets | GPU-instanced ~3,000 trees (4-lobe rain-tree crowns, royal palms, flowering gulmohar accents, clipped hedges) with road/rail/building/crossing clearances |
| **Live Data Resilience** | Static bundled world | Live Overpass API + bounded 6s timeout + 24h `localStorage` cache + stale-cache fallback + verified bundled OSM snapshot (`amrita-osm-snapshot.json`) + schematic offline fallback |
| **Web UI & Theme** | Custom light/maroon campus map | Original **Midnight Navigator** dark-glass dashboard, live Open-Meteo weather, cyan `#38BDF8` 3D route ribbon, on-device multilingual Campus Assistant, 3-state draggable mobile sheet |

---

## 2. Export Architecture Evaluation: Option A vs. Option B

| Criterion | Option A — Single Monolithic `campus.glb` | Option B — Modular Landmark/Zone GLBs (Chosen for v8.0) |
| --- | --- | --- |
| **Initial Payload & TTI** | Single multi-MB binary blocks first frame until 100% downloaded | Progressive! Core OSM terrain/roads render immediately while **8 lightweight GLBs** (`830 KB` total!) stream asynchronously |
| **Mobile Memory & Failure Mode** | One corrupt/timeout download breaks the entire world | Per-asset graceful fallback to procedural equivalents via `replacesName` — zero blank screen |
| **Frustum Culling & Lazy Loading** | Coarse unless internally split | Native per-landmark culling, easy zone-based lazy loading & future LOD swaps |
| **Maintainability & PR Diffs** | Giant opaque binary regenerated on every single edit | Clean small per-landmark binaries (`23 KB`–`269 KB` each); updating the Library dome never touches roads or AB-1 |
| **Live OSM Sync & Picking** | Rigid; requires rebuild whenever OSM updates | Dynamic `faceRanges` click-picking + automatic `userData.anchor` snapping keeps GLBs millimetre-aligned |

**Decision:** AmritaVerse v8.0 adopts **Option B — Modular Landmark & Infrastructure GLBs** paired with the merged runtime OSM world. Total live GLB payload is **~`830 KB` across 8 assets** (`< 1 MB` total, zero Draco decoder WASM startup penalty!).

---

## 3. Asset Budget & Targets

| Budget Category | v8.0 Live Total | Target |
| --- | ---: | --- |
| Total live GLB download size | ~`830 KB` | `< 2.5 MB` |
| Desktop draw calls (SwiftShader) | `~311–320` | `≤ 350` |
| Mobile draw calls (SwiftShader) | `~238–245` | `≤ 280` |
| Largest single GLB | `268.9 KB` (`passenger-train.glb`) | `< 500 KB` |
| Texture resolution | `256×256` embedded PNG | `≤ 512×512` |
