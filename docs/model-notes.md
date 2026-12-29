# Model notes — realistic upgrade

All models are procedural Three.js geometry generated in code
(`src/scene/hero.ts`, `src/scene/osmWorld.ts`, `src/scene/life.ts`).
No GLB files yet: a Blender AB I GLB remains a future phase, and would
replace the procedural hero behind the same footprint/bookmark contract.
Exteriors only; unseen sides and heights are approximate.

## AB I hero (`buildHeroLayer`)

- Placed on the **real OSM footprint**; principal axis from the longest
  footprint edge; front faces the nearest drivable road.
- Central white volume with glazed mullion front (procedural canvas
  texture), entrance text "ACADEMIC BLOCK I", pediment, eaves slab,
  pyramid hip roof + gold finials.
- Peach/cream wings (procedural recessed-window facade textures), eaves,
  hip roofs + finials, covered-passage canopies on white columns.
- Portico: slab + tiled hip roof on six white classical columns with
  bases/capitals, entrance steps, balustrade (instanced balusters + rails).
- Clicking the hero selects the AB I building card with confidence rows.
- Status: footprint/location `verified` (OSM), facade `photo-approx`
  (R02/R03 descriptions; photos pending, Hem reviews resemblance).

## Statue, fountain, planting

- Saraswati-style seated figure (abstract, original): lotus pedestal with
  petal ring, robe/torso/head/crown, gold halo, veena. In a circular
  fountain basin with animated water material and 720-particle parabolic
  jets, hedge ring around it (R02/R03 composition).
- Palm avenue along the nearest main road to AB I: palms + trimmed hedges
  both sides, skipping building footprints (R04). General planting:
  instanced canopy trees, conical palms, shrubs on green areas, all with
  building/road clearance checks.
- Nataraja-style sculpture (ring of flame, abstract dancing figure) in a
  side garden near AB I, labelled in-scene "concept, placement unverified"
  (R08). Do not treat its position as real.

## Roads (R04)

- Asphalt ribbons with procedural weathering texture (aggregate, patches,
  cracks; UVs in metres), kerb strips, sidewalks on main roads
  (width ≥ 6 m), edge lines, centre dashes, disc-fan joint smoothing.
- Widths from OSM tags where present, else class defaults — approximate,
  labelled in provenance docs. Topology is OSM's; routing graph unchanged.

## Facade kit (R05)

- Academic/hostel buildings: cream/peach vertex tints over the window-grid
  facade texture, terracotta tile-texture roofs, sloped covered-passage
  canopy skirt at ground-floor height. Generic kit — not any specific
  building's surveyed facade.

## Living campus (`src/simulation/agents.ts`, `src/scene/life.ts`)

- Seeded (mulberry32, seed 20261224) deterministic simulation: students
  with backpacks on walkable graph, cars/vans/autos with **blank plates**
  on drivable graph, left-hand-traffic lane offset, sidewalk offset,
  junction pauses, smooth heading interpolation, walk-swing animation.
- Agents always on graph segments; unit tests prove determinism, on-graph
  position, no teleportation, mode separation over a simulated 2 minutes.
- Density is fictional; no real schedules/crowds inferred.

## Concepts (labelled fictional)

- Welcome pavilion: tiled hip roof, white columns, "WELCOME" sign, palms,
  placed clear of buildings near the main road. Not a security layout.
- Fictional check-in UI: Student/Visitor role, demo pass, simulated
  result, Reset Demo, "Illustrative check-in — not real access control."
  No camera/biometrics/real IDs.
- Railway vignette: ballast, sleepers, rails, generic crossing sign,
  animated train along the south edge, labelled "conceptual, not to
  scale", completely separate from routing/collision graphs.

## Rendering / performance

- ACES filmic tone mapping, sRGB output, PBR-ish standard materials with
  procedural canvas textures (facade, glazing, asphalt, terracotta tile).
- Lighting presets: day / sunset / overcast.
- Settings: quality tiers (pixel ratio + shadows), NPC density slider,
  layer toggles (labels, trees, life, railway), camera bookmarks.
- Merged building/road geometry, instancing for trees/lamps/balusters/
  sleepers; label LOD. FPS counter in scene (`scene.fps`); not yet
  measured on a real device — see test-report.md.
