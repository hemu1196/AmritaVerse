# Structural audit — 2026-12-29 (pre-reconstruction)

Benchmark: Hem's 10 reference screenshots (`docs/reference-screenshots/`,
quality reference only — the reference project is unlicensed; no code,
assets, models or UI were copied) plus his own photos R02–R05, R08.

## What the screenshots show that v3.0.0 lacked

- Angled aerial "architectural miniature": dense varied tree cover,
  patchy grass with dry soil, buildings with wings/courtyards, visible
  floor windows from altitude, parapets, rooftop structures and dark
  solar arrays, narrow curved asphalt roads, compound wall, pill labels,
  world-first mobile UI (floating search, chips, compact controls).
- AB3: long peach-banded block, grey roof, multiple dark solar arrays,
  pool with blue water/deck nearby.
- AB4: pale complex with a circular tower element and courtyard blocks.
- AB2/Library: peach/cream massing, gardens, circular fountain court.
- Hostels: white/peach courtyard blocks, repeated windows, flat roofs.
- Sports: orange oval track, blue/red/green courts, tennis, pool.
- AB1: multi-wing complex, red tiled entrance roof, fountain plaza,
  palm approach (already the hero model from R02/R03).

## v3.0.0 gaps found in code

- Non-AB1 buildings: single extruded footprint + window-grid texture,
  parapet only ≥9 m, canopy skirt; no per-floor bands, recessed window
  units, entrances, roof structures or solar. AB2/AB3/Library had front
  treatments only (`landmarks.ts`).
- Ground: vertex-colour green plane, no patchwork texture.
- Roads: straight segment ribbons (joint discs), no curve smoothing.
- Vegetation: ~1,400 generic trees + palms/hedges; sparse vs benchmark.
- Camera: perspective only, radius 1150 framing; no orthographic
  miniature, inclination control, zoom/home/compass buttons.
- Mobile UI: panel-first; topbar wrapped over the world.

## Reconstruction response

See `docs/structural-reconstruction.md`. Component system in
`src/scene/structure.ts` (registry + instanced windows/columns/
balusters/solar, merged bands/parapets/canopies/courts), patchwork
terrain texture, Catmull-Rom road smoothing (routing graph unchanged),
denser clustered vegetation with clearance checks and contact shadows,
sports courts/pool lanes, compound wall + southern railway context
(approximate, labelled), orthographic toggle + inclination + floating
map controls, maroon/gold world-first mobile bottom sheet.

## Honesty labels

- Footprints/roads: real OpenStreetMap (ODbL). Heights partly estimated.
- Solar arrays, courtyards, AB4 tower, compound wall: plausible /
  screenshot-led approximations, not surveyed.
- No GLB export: no Blender in this environment and a headless
  GLTFExporter script would be fragile; the procedural component
  registry is the asset pipeline (documented, not faked).
- No before/after screenshots: headless environment cannot render the
  WebGL scene; camera bookmarks + comparison doc provided instead.
