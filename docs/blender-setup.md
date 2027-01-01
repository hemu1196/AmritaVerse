> v9.1 update: Blender 4.3.2 is available in the review workspace. Use `blender -b --python pipeline/build_v91_architecture.py` for the three full exteriors; optional `AMRITAVERSE_BLEND_DIR` saves editable source models. MacBook installation is not independently confirmed.

# Blender 4.x Architectural Modeling Setup

Blender is **not currently installed** in this development environment (`blender not found`). AmritaVerse therefore uses a **two-track hybrid pipeline**:

1. **Active pure-Python binary glTF 2.0 pipeline** ([pipeline/build_glb_models.py](../pipeline/build_glb_models.py)) — runs with zero third-party dependencies to generate verified `.glb` assets directly from OpenStreetMap footprints.
2. **Optional Blender 4.x sculpting pipeline** ([pipeline/blender_build_campus.py](../pipeline/blender_build_campus.py)) — ready to produce high-detail, bevelled, UV-mapped, Draco-compressed `.glb` assets on any workstation with Blender installed.

## Installing Blender (Official Sources)
- **macOS (Apple Silicon / Intel):**
  ```bash
  brew install --cask blender
  ```
  Or download the signed `.dmg` directly from https://www.blender.org/download/
- **Windows / Linux:** Official installers at https://www.blender.org/download/ (LTS 4.2 or newer recommended).

Verify installation:
```bash
blender --version
```

## Running the Reproducible Campus Pipeline
```bash
# 1. Refresh verified OSM GeoJSON metrics
python3 pipeline/gis_extract.py

# 2. Run headless Blender builder (creates metric Y-up PBR GLBs)
blender --background --python pipeline/blender_build_campus.py -- \
  --input public/geojson/campus-metrics.geojson \
  --output public/models/academic/

# 3. Optional Draco compression (via glTF-Transform CLI)
npx @gltf-transform/cli draco public/models/academic/ab1-footprint.glb \
  public/models/academic/ab1-footprint.draco.glb
```

## Integration Rules
- **Coordinate convention:** `1 unit = 1 m`, Y-up, origin at `10.9036, 76.8997` (`X` east, `Z` south).
- **Zero duplicate geometry:** When promoting a staged GLB to live rendering, set `"enabled": true` and `"replacesName"` in [public/models/manifest.json](../public/models/manifest.json) so [src/scene/glbLoader.ts](../src/scene/glbLoader.ts) automatically hides the procedural fallback.
- **Provenance:** Model only from authorized photographs, user measurements, and ODbL public footprints. Do **not** import unlicensed models or code from external campus repositories.
