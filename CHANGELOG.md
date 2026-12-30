# Changelog

All notable changes to AmritaVerse are documented here. Branch `main` remains untouched until pull request review.

## [4.2.0] — 2026-12-30 (Performance, Walk Sightlines & Production Readiness)
- **Performance optimization (instancing & material sharing):**
  - Replaced ~550 static `Mesh` boxes in `src/scene/structure.ts` with per-material `InstancedMesh` box buckets, single instanced flower-blossom mesh, and instanced hostel courtyard trees.
  - Cached the AB I roof tile material (`src/scene/hero.ts`) and instanced AB I's 25-edge terracotta eave cornices, parapets, floor bands, and palm-avenue hedges.
  - Instanced parking bay markings and demo speed-breaker stripes in `src/scene/landmarks.ts`.
  - Leaner tree sphere segments on small/mobile viewports and removed unnecessary `castShadow` on tiny shrubs/balusters/solar panels.
  - Measured results (headless Chrome SwiftShader `1280×800`, comparable to v4.1):
    - Desktop draw calls: `1,359` → **`569`** (`-58.1%`) · Mobile draw calls: **`393`**
    - Geometries: `1,753` → **`824`** (`-53.0%`) · Mobile geometries: **`678`**
    - JS Heap: `66.9 MB` → **`30.8 MB`** (`-54.0%`)
    - Triangles: `1,183,834` → **`1,000,796`** desktop / **`710,822`** mobile
    - Mobile first 3D frame: **`2.16 s`** (software WebGL)
- **Walking-mode spawn fix:** Aligned initial walk `yaw` along the nearest drivable road tangent and excluded streetlamps within `22 m` of spawn and `4 m` of segment ends (`src/scene/CampusScene.ts`, `src/scene/osmWorld.ts`). Verified unobstructed view down the avenue in `v42_walk.png`.
- **Security & release hygiene:** Verified `npm audit --omit=dev` (`0 vulnerabilities`), bumped PWA service worker cache to `amritaverse-v4.2`, documented MacBook Air + iPhone LAN testing instructions, added `CHANGELOG.md` and `docs/v4.2-performance-report.md`.

## [4.1.0] — 2026-12-30 (Architectural Fidelity & Visual Perfection)
- Rebuilt **AB I** directly on its true 25-vertex 6-wing OSM polygon (`way/380925364`) with terracotta eave cornices, white parapets, wing solar banks, central white gabled portico, 7 finials, flagpole, and formal Saraswati fountain plaza (`node/10845289548`).
- Added distinct roofs/atriums/courtyards for **CIR** (central glazed skylight), **Auditorium** (silver-white vaulted roof + terracotta eaves), **AB III** (banked solar arrays + terracotta trim), **Amrita University Pool** (white-and-maroon covered pavilion), and large courtyard hostels.
- Refined slate-grey asphalt (`#5c6670`), organic meadow/soil terrain texture (`512×512`), lush soft-shaded tropical foliage (~3,000 desktop / ~1,650 mobile), and warm sandy-olive playground infield.
- Removed duplicate 3D label on **Natarajar statue** (`node/5155700011`).
- Fixed mobile portrait (`390×844`) and landscape (`844×390`) HUD overlaps.
- Logged 9 uploaded reference screenshots in `docs/photo-reference-registry.md` and added read-only WebGL telemetry (`window.__amritaverseMetrics`).

## [4.0.0] — 2026-12-30 (Polygon-Faithful Reconstruction & Verified GIS)
- Added `src/scene/polyGeom.ts` (+ unit tests) to align parapets, floor bands, piers, windows, domes, bulkheads, and solar panels strictly along/inside real OSM footprints — eliminating floating rectangular slabs over concave courtyards (**AB II** `fill=0.30`, **Central Library** `fill=0.73`).
- Unified `CAMPUS_ORIGIN` (`src/gis/projection.ts`) with `CAMPUS_CENTRE` (`10.9036, 76.8997`, `1 unit = 1 m`).
- Bundled verified live Overpass snapshot (`public/geojson/amrita-osm-snapshot.json`, ODbL) as offline fallback before schematic mode.
- Parsed and rendered real south OSM railway tracks (`way/128964718`, `way/1327801976`) with ballast, sleepers, steel rails, and animated train.
- Snapped **Saraswati Statue** (`node/10845289548`) and **Natarajar statue** (`node/5155700011`) to verified OSM nodes.
- Generated 31-building measurement registry (`data/building-registry.json`, `docs/building-registry.md`).
- Fixed desktop topbar/side-panel overlap, Route Planner select overflow, `#cam=` lazy-scene hash-link race condition, label clipping, PWA icons, and inline SVG favicon (`0` console errors).
- Rebuilt **Amrita Playground** running track with zero z-fighting and cleared trees from sports/water/parking polygons.

## [3.1.0] — Previous Baseline (`main`)
- Structural reconstruction prototype, on-device assistant, themed tours, real OSM Overpass fetching, React 19 + Three.js 0.180 + Vite 7 + Vitest 3.2.
