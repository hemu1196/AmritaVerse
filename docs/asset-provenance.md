# AmritaVerse v8.0 — Asset Provenance & Technical Registry

All live 3D assets in AmritaVerse v8.0 are **100% original code and generated binaries** produced by `pipeline/arch_kit.py`, `pipeline/build_v8_assets.py`, `pipeline/build_v71_assets.py`, `pipeline/build_pitched_roofs_glb.py`, and `pipeline/build_glb_models.py`.

**Third-Party Licensing Status:** Reference repository `IDEA-Amrita/Amrita-3D-Map` has **no declared open-source license** (`license: null`). **Zero source code, 3D models, textures, or proprietary assets** from that repository are imported, modified, or redistributed here.

## Live Integrated GLB Assets (8 Active)

| Asset ID | File | Size | Verts | Tris | Generation Method | Geo Accuracy | Appearance Confidence | License |
| --- | --- | ---: | ---: | ---: | --- | --- | --- | --- |
| `academic/ab1-flagship` | `public/models/academic/ab1-flagship.glb` | `239.6 KB` | `8,358` | `2,786` | `pipeline/build_v9_assets.py` (terracotta + `AMRITA` fascia PNGs) | Real OSM AB-1 anchor (`userData.anchor`) | Photo-referenced approx. | Original MIT |
| `academic/library-crown` | `public/models/academic/central-library-crown.glb` | `251.0 KB` | `8,700` | `2,900` | `pipeline/build_v8_assets.py` (embedded copper patina PNG) | Real OSM anchor (`userData.anchor`) | Approximate civic dome | Original MIT |
| `academic/auditorium-vault` | `public/models/academic/auditorium-vault.glb` | `150.9 KB` | `5,388` | `1,796` | `pipeline/build_v8_assets.py` (metal + terracotta PNGs) | Real OSM anchor (`userData.anchor`) | Approximate barrel vault | Original MIT |
| `academic/cir-atrium` | `public/models/academic/cir-atrium.glb` | `32.1 KB` | `1,062` | `354` | `pipeline/build_v8_assets.py` | Real OSM anchor (`userData.anchor`) | Approximate glazed atrium | Original MIT |
| `infrastructure/main-entrance` | `public/models/infrastructure/main-entrance.glb` | `71.3 KB` | `2,448` | `816` | `pipeline/build_v71_assets.py` (terracotta PNG) | Near real OSM crossing `(66.5, 491.5)` | Photo-inspired approx. (non-security) | Original MIT |
| `railway/passenger-train` | `public/models/railway/passenger-train.glb` | `268.9 KB` | `10,128` | `3,376` | `pipeline/build_v71_assets.py` | Animated on real OSM rail `128964718` | Conceptual demo simulation | Original MIT |
| `landmark/pool-pavilion` | `public/models/landmarks/pool-pavilion.glb` | `44.0 KB` | `1,484` | `696` | `pipeline/build_glb_models.py` | Real OSM pool frame `(-106.23, -308.14)` | Photo-inspired approx. | Original MIT |
| `campus/pitched-roofs` | `public/models/campus/pitched-roofs.glb` | `23.9 KB` | `492` | `232` | `pipeline/build_pitched_roofs_glb.py` (terracotta + seam PNGs) | Real OSM footprints (15 roofs) | Approximate roof typology | Original MIT |

**Total Live GLB Payload:** **`~842 KB`** (metric scale `1 unit = 1 m`, Y-up glTF 2.0, zero duplicate rendering via `replacesName`).

## Offline-Staged Standalone Full-Building GLBs (Not Enabled Live)

Kept in `public/models/academic/` as offline-staged architectural references / Blender starter meshes because runtime `osmWorld.ts` + `hero.ts` currently preserve richer window/courtyard detail and unified `faceRanges` click-picking:
- `ab1-footprint.glb` (`12.9 KB`, `167` tris) — procedural AB-1 hero in `hero.ts` is richer
- `ab2-courtyard.glb` (`15.5 KB`, `221` tris) — merged OSM polygon + `structure.ts` towers richer
- `ab3-academic.glb` (`8.0 KB`, `88` tris) — merged OSM polygon + solar arrays richer
- `central-library.glb` (`43.6 KB`, `699` tris) — superseded live by `central-library-crown.glb`
- `auditorium.glb` (`10.3 KB`, `116` tris) — superseded live by `auditorium-vault.glb`

## Geographic & Reference Data

- **Campus footprints, roads, railway centerlines, place names:** © OpenStreetMap contributors, licensed under **ODbL** (attribution displayed in-app).
- **Owner-supplied photographs (`public/images/loading-hero-*.webp`, `public/reference/`):** Provided by Hemachandra Pinjala for this independent student project.
- **Weather data:** Live zero-key Open-Meteo API (`api.open-meteo.com`, Coimbatore `10.9036, 76.8997`), cached locally with honest offline fallback.
