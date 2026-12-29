# Roadmap — blueprint weeks mapped to status

Source plan: *AmritaVerse Step-by-Step Development Plan* (8 weeks, 8–12 h/week).
This repo delivers a **Phase 1–5 vertical slice plus the real-geography upgrade plus the Realistic Upgrade** (confidence registry, road realism, AB I hero + statue/fountain + palm avenue, seeded NPC life, bookmarks, welcome/check-in demo, conceptual railway, performance settings — facades are photo-referenced approximations, photos R02–R08 pending);
items below say plainly what is done, partial, or next.

| Week | Milestone | Status | Evidence / acceptance |
| --- | --- | --- | --- |
| 1 | Local starter + 3D scene | ✅ Done | Vite+React+TS, orbit/zoom/pan, click selection, build passes, README with setup+limitations |
| 2 | GIS + public locations | ✅ Done (runtime OSM) | Live Overpass fetch (mirror fallback, 24 h cache, ODbL attribution): all building polygons extruded, real road graph with intersection splitting, A–Z directory incl. hostels, 2D map. Schematic kept as labelled offline fallback. **Next (optional):** authorized survey/QGIS refinement |
| 3 | Terrain + landmark assets | 🟡 Partial+ | Terrain, foothills, AB I procedural hero on real footprint (R02/R03 descriptions), statue/fountain, palm avenue, R05 facade kit, varied instanced planting. **Next:** Hem uploads R02–R08 + resemblance review; then Blender GLB AB1/AB3/Library, LOD variants |
| 4 | Walk + run + jump (+ drive) | ✅ Done (custom physics) | Walk/run/jump with real-polygon collision; drive mode (car, boost, handbrake, chase cam, reset-to-road). Rapier only if physics needs grow |
| 5 | Search, route + tour | ✅ Done | Alias search + categories, Dijkstra routes with fixture tests + no-route state, tour led by AB1 R02/R03/R04 bookmark stops with captions + pause/resume/skip/exit. Conceptual welcome pavilion + fictional check-in demo built (labelled, Reset Demo) |
| 6 | Mobile, lighting, fallback | 🟡 Mostly | Responsive panel (390 px layout), day/sunset/overcast, WebGL fallback, quality tiers, NPC density, layer toggles, capped pixel ratio, reduced-motion focus, focus-visible outlines. **Next:** measured FPS on a real phone; keyboard-only audit |
| 7 | Student tools + optional AI | ⬜ Next | Local timetable import, favorites, next-class links; source-linked local FAQ assistant with "unknown" answers. No keys in frontend |
| 8 | QA, documentation, deploy | 🟡 Partial | Unit tests (48, incl. confidence registry + seeded sim determinism/on-graph), typecheck, build, docs set incl. reference-audit + model-notes. **Next:** browser smoke tests with live data, real screenshots + photo comparison, private preview only after approval |

## Next phase (in order)

1. **Hem uploads photos R02–R08** and reviews AB I resemblance from the
   R02/R03/R04 bookmarks; adjust hero massing/colours/window rhythm to the
   real photos, then upgrade facade status notes accordingly.
2. **Verify live-data rendering on device** (Overpass reachability, label
   density, FPS with full building count), then optional authorized
   survey/QGIS refinement of heights/footprints where OSM is thin.
2. **Blender GLB landmarks.** AB3 first, then AB1 and Central Library:
   metric units, base origin at footprint centre, original materials,
   window detail, LODs, per-model license row in asset-licenses.md.
   Replace procedural mesh per place via a `modelPath` field — no other
   code changes.
3. **Browser smoke tests + screenshots** (Playwright): load, search AB3,
   draw route, tour pause/exit, walk collision, 390 px layout, WebGL-off
   fallback. Commit real screenshots to README.
4. **Week 7 student tools** (local-only timetable, favorites), then the
   source-linked assistant with no-key mode.

## Acceptance criteria (final, from blueprint)

A user can search a landmark, orbit it, walk with collision, calculate a
demo route, complete a tour, and switch lighting on desktop and phone;
approximate data is labeled; route planner and fallback handle errors;
build and automated checks pass; no restricted/proprietary/personal data;
private preview shared only with authorized reviewers.


## 3.0 status (2026-12-29)

Done: rebrand, on-device AI assistant, environment presets + IST Now,
turn-by-turn + accessibility preference, themed tours, encyclopedia
cards, favourites/recent/large-text/dark/fullscreen, Low–Ultra graphics,
AB2/AB3/Library treatments, track/courtyards/parking/signs, Nataraja at
AB2 front, NPC variety, corrections export, synthetic analytics.
Next: Hem's video/screenshots for scene comparison, Nataraja exact spot,
phone FPS report, locate-me, Blender GLB AB1, AO/HDRI pass, optional
FastAPI/PostGIS/RAG backend (docs/ai-architecture.md).

- Structural reconstruction shipped 2026-12-29 (v3.1.0): component system, terrain patchwork, smoothed roads, dense vegetation, ortho miniature camera, world-first mobile UI. Next: Hem ground photos for AB2/AB3/AB4/ASB/hostels; permitted DEM; GLB pipeline if Blender available.
