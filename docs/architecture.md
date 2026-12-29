# Architecture

## Stack

Vite + React 19 + TypeScript (strict) + **direct Three.js** (see
[adr-001-threejs-direct.md](adr-001-threejs-direct.md)). Vitest for unit
tests. No backend, no API keys, no analytics, no personal data.

## Modules

```
src/data/places.ts        Typed place registry (single source of truth for
                          names, schematic positions, provenance) + search.
src/gis/projection.ts     Lat/lon <-> local metres (X east, Y up, Z south,
                          north = -Z), haversine, bearing. Documented origin.
src/navigation/graph.ts   Pedestrian graph (ring + entrance spurs matching
                          the drawn roads), Dijkstra, nearest node,
                          distance/walk-time formatting.
src/player/collision.ts   Circle-vs-AABB push-out, rotated-footprint AABBs,
                          world-bounds clamp.
src/scene/CampusScene.ts  All Three.js: terrain, foothills, roads,
                          procedural buildings, instanced trees, lamps,
                          labels, lighting, aerial orbit + walk controller,
                          raycast picking, route tube, focus tween.
src/tour/tour.ts          Ordered tour stops + narration + dwell times.
src/ui/App.tsx            React shell: search, filters, place card, route
                          planner, tour controls, minimap, joystick, help,
                          disclaimer, WebGL fallback.
src/ui/webgl.ts           WebGL capability check (kept three-free so the
                          initial bundle stays small).
```

## Data flow

```
places.ts ──► CampusScene (builds meshes, colliders, labels)
    │    └──► App (search results, cards, route selects, minimap)
graph.ts  ──► CampusScene roads + App route planner ──► scene.setRoute()
App state ──► scene methods: focusPlace / setMode / setLighting / setRoute
scene callbacks ──► App: onSelect (raycast), onPlayerMove (minimap, throttled),
                    onModeChange (Esc exit)
```

The 3D scene is **lazy-loaded** (`import('../scene/CampusScene')`), so the
directory UI paints first and the WebGL fallback never downloads Three.js.
React owns UI state; the scene owns render/input state; they communicate
only through the small method/callback surface above. Pure logic (GIS,
graph, collision, search) has no Three.js/React dependency and is unit
tested directly.

## Coordinates

Local metres everywhere: X east, Y up, Z south (north = −Z). Place
positions, graph nodes, colliders, minimap and route points all share this
convention; `projection.ts` is the only place lat/lon appears.

## Performance choices

- Instanced trees (~520) and shared materials/textures; canvas-generated
  facade textures instead of image assets.
- Pixel ratio capped (2 desktop / 1.5 small screens); shadow map 2048 /
  1024 by screen size; fog + far plane bound the draw.
- Code-split Three.js chunk; no per-frame React state (player position is
  reported at ~8 Hz and only when it changed meaningfully).

## Extension points

- **Real GIS:** replace `position`/`footprint` values (and accuracy flags)
  from authorized GeoJSON; scene, graph entrances and minimap follow.
- **GLB models:** add `modelPath` to `Place`, load in `buildPlace` with the
  procedural mesh as fallback; keep AABB colliders unchanged.
- **Physics:** swap `collision.ts` internals for Rapier behind the same
  `resolveCollisions` signature if dynamic bodies are ever needed.


## Real-geography upgrade (OpenStreetMap)

- `src/gis/osm.ts` — Overpass query builder, mirror-fallback fetch with
  timeout + 24 h cache, parser into typed `OsmBuilding/OsmRoad/OsmArea/
  OsmPlace`, categorisation (hostels first-class), height/width
  derivation, road-graph builder (geometric intersection splitting,
  walk/drive filtering, one-way), Dijkstra with segment snapping,
  point-in-polygon + circle-polygon collision. Pure and unit-tested
  (`osm.test.ts`, synthetic fixture).
- `src/scene/osmWorld.ts` — merged-geometry world builder: one extruded
  building mesh (vertex colours + facade texture, face ranges for
  click-picking), road casing/surface/dash ribbons, triangulated areas,
  instanced trees/lamps, LOD labels, car model.
- `src/ui/Map2D.tsx` — canvas street map from the same geometry
  (pan/zoom/pinch, scale bar, pins, attribution); minimap reuses its
  renderer. Schematic modules (`data/places.ts`, `navigation/graph.ts`)
  remain only as the labelled offline fallback.


## AmritaVerse AI 3.0 modules (2026-12-29)

- `src/ai/assistant.ts` — on-device retrieval assistant (EN/TE/TA),
  typed actions, citations; future FastAPI/PostGIS/RAG design in
  [ai-architecture.md](ai-architecture.md).
- `src/scene/environment.ts` — pure environment preset config + IST Now
  mapping; `CampusScene.applyLighting` renders presets (stars, rain,
  lit windows via named facade/glass materials).
- `src/scene/landmarks.ts` — AB II/AB III/Library fronts, running track,
  courtyards, parking markings, signs, demo speed breakers on real
  footprints/areas.
- `src/navigation/directions.ts` — turn-by-turn steps from route
  polylines; accessibility cost model lives in `src/gis/osm.ts`
  (`accessibilityCost`, `routeOnRoads(..., { preferAccessible })`).
- `src/tour/themed.ts` — themed tours matched to the live directory +
  verified-only encyclopedia helper.
- Simulation (`src/simulation/agents.ts`) gained groups, postures,
  faculty/bus/bicycle/scooter/SUV kinds, acceleration/braking and
  same-edge avoidance while staying seeded/deterministic and graph-bound.
