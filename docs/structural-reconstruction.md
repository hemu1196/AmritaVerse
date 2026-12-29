# Structural reconstruction — before / after (2026-12-29)

Screenshots cannot be rendered headlessly in this environment, so none
are faked. Use Photo mode at these bookmarks for before/after captures:
AB1 Front / Oblique (existing bookmarks), then search-focus AB3, AB4,
a hostel, the sports ground, and Home (⌂) for the full miniature;
toggle Ortho for the architectural-model overview.

| Area | Before (v3.0.0) | After |
|---|---|---|
| Major buildings | Extruded footprint + window texture | Floor bands, parapets, roof slabs/structures/tanks, instanced recessed window units (frame+glass) on all sides, entrance canopy+columns+steps, covered corridor colonnade, balcony balusters |
| AB3 | Front towers + glass band | Peach piers/bands on long block, extensive tilted solar arrays, roof structures |
| AB4 | Generic extrusion | Round tower element with window ring + cap, courtyard treatment (screenshot-led, labelled) |
| AB2 / ASB / Library | Front treatment / generic | Full component detail; ASB/Library cream accents, solar rows |
| Hostels | Tinted extrusion + canopy | Corridors, balusters, hedged courtyard court, benches, flower beds; per-building tint variation retained |
| Terrain | Flat vertex-colour green | Procedural patchwork texture (grass/dry grass/soil/lush, deterministic), finer ground mesh, foothill rise retained |
| Roads | Straight ribbons | Catmull-Rom smoothed ribbons (endpoints/topology preserved; routing graph untouched), kerbs/sidewalks/markings retained |
| Vegetation | ~1,400 trees | ~2,300 base + ~2,600 clustered (broadleaf/conical/coconut/bush), clearance-checked, contact-shadow discs, gentle sway, flower beds |
| Sports | Track + parking | Courts with markings/centre circles, pool deck + lane lines |
| Context | — | Approximate compound wall, southern railway (rails/sleepers/ballast), labelled approximate |
| Camera | Perspective, radius 1150 | Angled miniature default (860, polar 0.84), Ortho toggle, Tilt slider, zoom +/−, Home, compass |
| Mobile UI | Wrapping topbar, side panel | World-first: scrollable topbar/chips, bottom-sheet panel, floating 44px map controls, maroon/gold/cream identity, pill labels with gold rim |
| LOD/perf | Quality tiers, auto-drop | Distance LOD hides fine detail far away; instancing throughout; PBR + ACES + soft shadows + anisotropy retained |

## Approximations / missing references

- Solar placement, AB4 tower, courtyards, compound wall: plausible /
  screenshot-led, not surveyed. Ground photos of AB2/AB3/AB4/ASB and
  hostels from Hem would let these be photo-matched like AB1.
- Elevation remains approximate (no permitted DEM integrated).
- GLB export skipped (no Blender; headless exporter fragile) — the
  component registry in `src/scene/structure.ts` is the pipeline.
- FPS/screenshots not measured headlessly; verify on Hem's phone.
