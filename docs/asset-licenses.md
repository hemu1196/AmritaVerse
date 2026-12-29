# Asset licenses

Everything visual in AmritaVerse v0.1 is **procedural and original** —
generated in code at runtime. No third-party models, textures, images,
fonts, or map tiles are bundled or hot-linked.

| Asset | Origin | License |
| --- | --- | --- |
| Building geometry (multi-wing blocks, hall, library, canteen, pool, sports ground, garden) | Procedural Three.js geometry in `src/scene/CampusScene.ts` | Project code |
| Facade window-grid textures | Drawn on `<canvas>` at runtime (`facadeTexture`) | Project code |
| Place labels | Drawn on `<canvas>` at runtime, system font | Project code |
| Terrain, foothills, trees, lamps, roads | Procedural / instanced geometry | Project code |
| Minimap | Drawn on `<canvas>` from the place registry | Project code |
| Icons | None (text labels only) | — |

## Software dependencies

| Package | License |
| --- | --- |
| three | MIT |
| react, react-dom | MIT |
| vite, @vitejs/plugin-react | MIT |
| typescript | Apache-2.0 |
| vitest | MIT |

Exact versions are pinned in `package-lock.json` (kept in the repo).

## Rules for future assets

- Blender GLB models: original work from authorized footprints/photos only;
  add a row here per model (author, date, source permission, license).
- Any OSM-derived geometry: ODbL — attribution required (see
  data-sources.md) before merging.
- No copied satellite imagery, stock photos, or other projects' assets/UI.
- No real-person likenesses; any future guide avatar must be original or
  properly licensed, with the license recorded here.


## Map data (not an asset, but licensed)

OpenStreetMap geometry fetched at runtime via Overpass is
© OpenStreetMap contributors under the Open Database License (ODbL);
attribution is displayed in-app. No Google Maps data/imagery, no copied
satellite imagery, no third-party models/textures.


## Realistic upgrade asset register (2026-12-24)

| Asset | Origin | License/status |
| --- | --- | --- |
| AB I hero model (procedural Three.js) | Original code, `src/scene/hero.ts` | Project code; facade is photo-referenced approximation (R02/R03 pending) |
| Saraswati-style statue, Nataraja-style sculpture | Original abstract procedural figures | Project code; respectful stylisation, no copied sculpture scan |
| Fountain particles, palm avenue, hedges, planting | Original procedural/instanced | Project code |
| Facade/glazing/asphalt/terracotta textures | Procedural canvas generation in code | Project code, no external images |
| NPC students/vehicles (blank plates) | Original procedural low-poly | Project code; generic people, fictional plates |
| Welcome pavilion, railway vignette + train | Original procedural concept | Project code; labelled fictional/conceptual |
| Building/road geometry + names | OpenStreetMap via Overpass | © OpenStreetMap contributors, ODbL; attribution in-app |

## Reference photos (v4)
R02/R03/R04/R05/R08 are Hemachandra Pinjala's own photographs, included
(downscaled, ~80–140 KB each in `public/reference/`) for the photo-compare
slider in his own prototype, credited in-app. All 3D models/textures remain
procedural/original; no CC0 downloads were needed. Map data © OpenStreetMap
contributors (ODbL). Ambient audio is synthesized WebAudio, no recordings.
