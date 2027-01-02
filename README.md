> **v12.2.0 — Launch Edition:** Seamless **7.2 km polar radial horizon terrain** with extended southern approach road & GPU-instanced parking, **non-destructive `polygonOffset` depth-biasing** to reduce athletics-track z-fighting, **vehicle headway yielding & brake lights** in the living campus simulation, **verified canonical building IDs** aligned to `campus_meta.json` (separating `Main Canteen` & `MBA Canteen`, fixing `Gargi`, `Mythreyi`, `AB-4`, `AARTC`, `Arogya Sadhanam`, `Vyasa`), **true background tab pause** with clock-delta reset, **network-first HTML service worker** (`amritaverse-v12.2.0`), full **Grand Welcome**, **3 themes**, **Walk (3 cams) / Drive (6 vehicles, 4 cams)**, **Campus Missions**, **Tours**, **AI Assistant (EN/TE/TA)**, and **AR/VR Preview**.

# AmritaVerse

**Explore Your Campus Beyond Reality**

*Immersive Smart Campus & Educational Digital Twin* for Amrita Vishwa Vidyapeetham, Coimbatore (Ettimadai).

**Designed & Developed by Hemachandra Pinjala** · B.Tech Computer Science & Engineering · Amrita Vishwa Vidyapeetham · 2024–2028. Independent student project — not an official university platform.

**Live website:** https://amritaverse.vercel.app/ · **Repository:** https://github.com/hemu1196/AmritaVerse · **Building Name Audit:** [docs/building-name-audit.md](docs/building-name-audit.md) · **Launch Readiness:** [docs/v12.2-launch-readiness.md](docs/v12.2-launch-readiness.md)

## Latest: v12.2.0 — Launch Edition (2027-01-02)
- **Seamless World & Non-Destructive Track Bias:** `7.2 km` radial horizon terrain (`src/scene/worldSurroundings.ts`), tangent-aligned dashed markings on the extended southern approach road, and cloned-material `polygonOffset` bias for `GROUND_MainSports`, courts, and roads above `TERRAIN_Campus` without modifying `campus.glb`.
- **Living Campus Simulation Polish:** Same-edge vehicle headway yielding (`computeYieldFactor`) and GPU-instanced brake lights (`vehBrakeLight`) alongside verified `campus_meta.json` parking yards (`src/scene/campusParking.ts`).
- **Canonical Directory Audit:** Corrected mismatched IDs (`AB-4`, `Gargi Bhavanam`, `Mythreyi Bhavanam`, `AARTC`, `Arogya Sadhanam`, `Vyasa`, `Main Gate`), separated `Main Canteen` (`way/546394562`) from `MBA Canteen` (`way/380829760`), and added `Agasthya Bhavanam`, `Gauthama Bhavanam`, `Central Kitchen`, `Amrita Ashram`, `Amenity Complex`, and `Guest House Annexe`.
- **Rendering & PWA Release Engineering:** Proper `visibilitychange` `rAF` pause + clock-delta drain on resume, mobile `dpr`/`shadowSize` caps, conditional material recompile on shadow toggle only, and network-first HTML navigation in `public/sw.js` (`amritaverse-v12.2.0`).
- **Architectural Upgrades:** `ab1-wing-roofs.glb` (`58.2 KB`, 6-wing terracotta pitched roofs + eaves + ridge caps + solar strips atop AB-1) & `vasishta-roof.glb` (`9.8 KB`, snug terracotta hipped roof + ridge clerestory monitor atop Vasishta Bhavanam), bringing live GLBs to **`14`** (`7.37 MB` / `96,682` tris, all 23 GLBs validated).
- **WebXR & Exploration Progress:** Interactive AR tabletop rotate (`±15°`), scale (`0.5×–2.0×`), and reset controls; stationary VR landmark cycling (`5` public plazas); local-only visited landmarks tracker (`X/44 · Y%` badge + Reset in Settings).
- **Theme Parity:** Unified **Midnight Blue**, **Jade Explorer**, and **Violet Horizon** across desktop/mobile navigation, floating `.notice` toast, `.campus-widget-pill`, and WebXR dialog.
- **Verification:** `typecheck` (0 errors), **28/28 test files (161/161 tests)**, `npm audit` (0 vulnerabilities), 10/10 Playwright viewports PASS.

## Previous: v4.0 – v6.1 (2026-12-31)
- **v6.1 Architectural Realism & Experience Polish:** Crisp zero-dependency SVG icon system (`src/components/Icons.tsx`), original campus backdrop & 4-stage real progress in `LoadingOverlay` (`public/images/loading-campus.webp`), `document.hidden` render pause (battery savings), `Escape` key menu/drawer dismissal, repeatable Playwright E2E suite (`scripts/verify-e2e.py` — 10 viewports + real pointer drag + core flows), and [docs/v6.1-comparison-report.md](docs/v6.1-comparison-report.md).
- **v6.0 Immersive Campus Experience:** Royal-blue design tokens (`src/ui/tokens.css`), reusable components (`MobileBottomNav`, `LoadingOverlay`, `MapControlCluster`, `sheetSnap`), **3-state draggable mobile bottom sheet** (`15% / 42% / 74%`), compact single-row mobile/tablet header + floating mode strip + mobile lighting menu, compact royal-blue 3D map pills (`AB-1`, `Library`, `Maitheyi`, etc.), real-progress loading overlay, **10/10 responsive viewport matrix PASS** (`320×568` → `1920×1080`, `0` overflow, `0` clipped buttons), **`99/99` tests passing**, **`0` errors**. See [docs/v6-ui-world-audit.md](docs/v6-ui-world-audit.md).
- **v5.4 Live GLB Integration & Organic Foliage:** Live-integrated `public/models/campus/pitched-roofs.glb` (15 UV-textured 3D sloped/hipped roofs w/ embedded PNG textures) & `public/models/landmarks/pool-pavilion.glb` (`44 KB`, zero duplicate geometry) alongside 5 offline-staged academic GLBs ([docs/glb-asset-registry.md](docs/glb-asset-registry.md), [docs/blender-setup.md](docs/blender-setup.md)); 4-lobe botanical rain-tree crowns; smooth 18-seg road bends; non-periodic terrain; craggy Western Ghats; **`303–309` desktop / `236–242` mobile draw calls** (SwiftShader).
- **v5.3 Physical 3D Architecture Reconstruction:** Carved real open-air, window-lined courtyards inside large square/rectangular hostels (e.g., **Maitheyi Bhavanam**) with ground-level lawns, cross-paths, and grounded trees; removed flat mint-green lawn stickers; activated procedural terracotta tile roofs & silver-framed solar arrays; brightened the ivory campus perimeter wall; upgraded the swimming pool (tiled water, starting blocks, navy/terracotta pavilion) and running track (grandstand, corner flags, 4 floodlight masts); and expanded the pure-Python glTF 2.0 pipeline (`pipeline/build_glb_models.py`) to export 6 verified `.glb` models in `public/models/`. **`94/94` tests passing**, **`0` errors**, mobile **`279` draw calls** / **`5.94 s`** (SwiftShader).
- **v5.2 Royal-Blue & Navy Theme & Ambient Volume:** Refreshed AmritaVerse's original UI with a royal-blue/navy/gold theme, added a live `0–100%` ambient sound volume slider in Settings, and documented the isolated read-only license audit of `IDEA-Amrita/Amrita-3D-Map` (`license: null`, zero code/asset reuse) in [docs/reference-clone-analysis.md](docs/reference-clone-analysis.md).
- **v5.1 Hybrid Python/Blender GLB Pipeline:** Added pure-Python GIS extractor (`pipeline/gis_extract.py`), Blender 4.x builder (`pipeline/blender_build_campus.py`), sample glTF 2.0 exporter (`pipeline/build_glb_sample.py` → `public/models/academic/ab1-footprint.glb`), lazy `GLTFLoader` hook (`src/scene/glbLoader.ts`), and seamless toroidal terrain wrapping. See [docs/technical-gap-analysis-5.1.md](docs/technical-gap-analysis-5.1.md).
- **v5.0 Complete World Reconstruction:** Continuous `9.6×9.6 km` rolling terrain, distant sculpted Western Ghats mountain range (`2.1–5.65 km`), landscaped campus perimeter wall (with automatic road openings), animated railway crossing barriers, GPU-instanced living campus (`src/scene/life.ts`), and compact world-first topbar with **`More ▾`** popover menu. Draw calls dropped `1,359` → **`352`** desktop / **`256`** mobile (`-74.1%` / `-81.2%`), mobile first frame **`1.60 s`** (SwiftShader), **0 errors**, **93/93 tests passing**. See [docs/v5.0-release-report.md](docs/v5.0-release-report.md).
- **v4.2 Performance & Readiness:** Instanced/merged static building details across `structure.ts`, `hero.ts`, and `landmarks.ts` cut desktop draw calls from `1,359` → **`569`** (`393` mobile), geometries `1,753` → **`824`**, JS heap `66.9 MB` → **`30.8 MB`**, and fixed the walking-mode spawn sightline. Production `dist/` is **1.2 MB**, `npm audit --omit=dev` shows **0 vulnerabilities**, and **93/93 tests** pass. See [CHANGELOG.md](CHANGELOG.md) and [docs/v4.2-performance-report.md](docs/v4.2-performance-report.md).
- **v4.1 Architectural Fidelity:** Rebuilt **AB I** on its real 25-vertex 6-wing OSM footprint (`way/380925364`), added skylight atrium (**CIR**), silver vaulted roof (**Auditorium**), banked solar arrays (**AB III**), pool pavilion (**Amrita University Pool**), courtyard reliefs for large hostels, refined slate-grey roads, smooth meadow terrain, lush tropical foliage, and fixed mobile portrait/landscape HUD layouts. See [docs/photo-reference-registry.md](docs/photo-reference-registry.md) and [docs/v4.1-release-notes.md](docs/v4.1-release-notes.md).
- **v4.0 Polygon-Faithful GIS:** Unified metric origin (`10.9036, 76.8997`, `1 unit = 1 m`), added `src/scene/polyGeom.ts`, bundled verified OSM snapshot (`public/geojson/amrita-osm-snapshot.json`, ODbL), rendered real south OSM railway tracks (`way/128964718`, `way/1327801976`), snapped **Saraswati Statue** & **Natarajar statue** to verified OSM nodes, and created the 31-building registry ([docs/building-registry.md](docs/building-registry.md)).

### MacBook Air & iPhone Testing
```bash
npm run build && npm run preview -- --host 0.0.0.0 --port 4173
# On iPhone (same Wi-Fi): http://<MAC_LOCAL_IP>:4173
```

## 3.0 changelog (next-generation immersive upgrade, 2026-12-29)
- **Rebrand:** AmritaVerse AI — *Explore Your Campus Beyond Reality*.
- **AI assistant (on-device):** English/Telugu/Tamil intent parsing over
  the live directory, typed focus/route/tour actions, citations and
  uncertainty; voice in/out guarded and muted by default. No hosted LLM
  claim — see [docs/ai-architecture.md](docs/ai-architecture.md).
- **Environment:** morning/midday/golden/sunset/night/overcast/rain
  presets + IST Now; night lit windows, lamps and stars; rain particles.
- **Navigation:** turn-by-turn directions from the route polyline,
  accessibility preference (main/paved; step-free unknown), climb
  reported not verified.
- **Tours & encyclopedia:** first-day, parents/admission, sports and food
  themed tours; building cards with floors/what's-inside (verified-only)
  and walk time from Main Gate; favourites/recent, large text, dark UI,
  fullscreen, Low/Medium/High/Ultra graphics.
- **Landmarks:** distinct AB II / AB III / Central Library fronts, running
  track with lanes, courtyards, parking markings, wayfinding signs,
  labelled demo speed breakers; Nataraja relocated to fountain/gardens in
  front of AB II per the reference caption (exact spot pending Hem).
- **Living campus:** student groups, sitting/standing, faculty, bus /
  bicycle / scooter / SUV, acceleration/braking, simple avoidance.
- **Community:** local map-correction form + JSON export for moderation;
  synthetic analytics panel labelled synthetic.
- Reference gap analysis: [docs/gap-analysis-3.0.md](docs/gap-analysis-3.0.md)
  (reference repo has no license — inspiration only, nothing copied;
  LinkedIn video inaccessible, file/screenshots requested).

## v4 changelog (photo-matched upgrade)
- AB I rebuilt from Hem's photos R02/R03: AMRITA VISHWA VIDYAPEETHAM fascia
  lettering, red-orange tiled hip roof, white centre gable, 7 dark bronze
  finials, square-pane glazing + brown openings, wood window, baluster
  balconies, dark grouped portico columns, white side columns, flagpole,
  cream/peach 4-storey wings, white veena statue on curved planter.
- Ground (R04): wet dark asphalt sheen, white dashes, black-and-white kerbs,
  clipped hedges, instanced royal palms, gradient sky + clouds, layered
  mountains, fountain jets/ripples.
- Consistency (R05/R08): facade-kit variation per building; bronze-green
  Nataraja with flame aureole + pebble bed (placement unverified).
- Signature: cinematic arrival tour, photo compare slider (Hem's photos),
  photo mode (hide UI, time of day, save PNG), shareable hash links
  (#place= / #view= / #cam=), procedural ambient sound (muted by default),
  installable PWA with offline shell + 2D fallback.
- Mobile: bottom-sheet panel, 44px targets, safe-area padding, loading
  progress, automatic quality drop on sustained low FPS.
- Audit + comparison: docs/v4-audit.md, docs/photo-comparison.md.

## A–Z setup
1. Install Node.js LTS (20+). Check: `node -v && npm -v`.
2. `cd amritaverse && npm install`
3. Develop: `npm run dev` (add `-- --host` to test on your phone).
4. Verify: `npm run typecheck && npm test`
5. Production: `npm run build` then `npm run preview`.
6. Deploy: any static host; build command `npm run build`, output `dist`.
   Set the host's base path if not served from `/` (Vite `base`).
7. First load fetches real OpenStreetMap data via Overpass (needs internet);
   cached 24h afterwards. Offline → labelled schematic fallback + PWA shell.
8. Git (no identity was configured in the build environment):
   `git config user.name "Your Name" && git config user.email "you@example.com"`
   `git checkout -b feat/amritaverse-ai-3.0 && git add -A && git commit -m "feat: AmritaVerse AI 3.0 immersive smart campus"`

# AmritaVerse

A browser-based **real-map 3D clone** of Amrita Vishwa Vidyapeetham,
Coimbatore (Ettimadai): every mapped building, hostel, road and path in
3D, a Google-Maps-style 2D street map, A–Z directory, walk/drive routing
on the real road network, first-person walking and a drivable car.

> **Data:** real geography is fetched at runtime from **OpenStreetMap**
> via the Overpass API (© OpenStreetMap contributors, ODbL — attribution
> shown in-app). No Google Maps data or imagery is used. Building
> footprints and roads are real mapped geometry; heights come from OSM
> tags/floor counts where present and are otherwise estimated by building
> type. This is **not an official university map** and OSM coverage varies.
> Exteriors only — no security layout, residence interiors, or restricted
> spaces. If OpenStreetMap is unreachable, a clearly labelled schematic
> fallback is shown instead. See [docs/data-sources.md](docs/data-sources.md).

## Run it

Requires Node.js 20+ (developed on Node 24, npm 10).

```bash
npm install
npm run dev        # local dev server (Vite prints the URL)
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build locally
npm run typecheck  # TypeScript only
npm test           # Vitest unit tests
```

This repository is private work-in-progress. Do not deploy publicly or
publish real-campus claims without approval.

## What's inside (Phase 1–5 + real geography + realistic upgrade)

> **Student prototype • not official • approximations labeled** (persistent
> in-app badge). The AB I hero facade, palm avenue and facade kit are
> **photo-referenced approximations** built from the Realistic Upgrade
> Master Prompt's descriptions of photos R02–R08 — **the photos were not
> attached**; Hem must upload R02–R08 and review AB I resemblance before
> any resemblance claim. See [docs/reference-audit.md](docs/reference-audit.md)
> and [docs/model-notes.md](docs/model-notes.md).

- **AB I hero model** on its real OSM footprint: central white volume,
  glazed mullion front, portico with white columns + balustrade, peach/
  cream wings, hip roofs with finials, entrance text; Saraswati-style
  statue on a lotus pedestal with particle-jet fountain; palm avenue +
  hedges along the main road; camera bookmarks AB1 Front (R02) /
  AB1 Oblique (R03) / Palm Avenue (R04), also leading the guided tour.
- **Confidence registry:** every building card shows footprint / facade /
  height / location status (verified public data / photo-referenced
  approximation / inferred / fictional) with provenance notes.
- **Road realism:** asphalt weathering texture, kerbs, sidewalks on main
  roads, edge lines + centre dashes, smooth joint discs (widths approximate).
- **Living campus:** seeded deterministic NPC simulation — students with
  backpacks on footpaths, cars/vans/autos (blank plates) on drivable
  roads; density slider in Settings. Fictional movement, not real people.
- **Concepts (labelled):** welcome pavilion, fictional check-in demo
  ("Illustrative check-in — not real access control", Reset Demo),
  Nataraja-style sculpture (placement unverified), railway vignette with
  animated train (conceptual, separate from routing).
- **Settings:** quality tiers, NPC density, layer toggles
  (labels/trees/life/railway), day/sunset/overcast lighting.

- **Real 3D campus** (direct Three.js, lazy-loaded): ALL OpenStreetMap
  building polygons in the campus bbox extruded to real/tagged/estimated
  heights (one merged mesh, click any building for its real name + OSM
  tags), real roads as class-width ribbons with centre dashes, leisure/
  landuse/water/parking polygons, ~1,400 instanced trees on green areas,
  instanced street lamps, decluttered labels, Western Ghats foothill
  backdrop, day/sunset lighting, capped pixel ratio, adaptive shadows.
- **2D street map:** same real geometry on canvas — pan, pinch/scroll
  zoom, scale bar, north arrow, pins, route line, OSM attribution.
- **Drive mode:** car with WASD/arrows + touch joystick, boost, handbrake,
  collision against real footprints, chase camera, reset to nearest road.
- **Landmarks:** Academic Block I/II/III (AB1/AB2/AB3), Central Library,
  School of Business, Amriteshwari Hall, Main Canteen, Sports Ground,
  Swimming Pool, Library Garden — each with provenance and accuracy fields.
- **Aerial camera:** drag orbit, wheel/pinch zoom, Shift/right-drag pan,
  click a building to select it, animated focus-on-place.
- **Walk mode:** drag-look, WASD/arrows, Shift sprint, Space jump with
  gravity and grounded state, collision against real building polygons,
  reset, Esc back to aerial. Touch joystick + Boost + Jump on mobile.
- **Directory A–Z:** every named OSM place with category filters
  (Hostels / Academic / Library / Halls / Food / Sports / Health / Shops /
  Worship / Parking / Roads), search, fly-to, provenance place cards.
  Known hostel names (Mythreyi, Gargi, Gauthama, …) are matched only
  against real OSM names — positions are never invented.
- **Route planner:** Dijkstra over the real highway graph (crossings
  without shared OSM nodes are split geometrically), Walk vs Drive
  (drive excludes footways/paths, respects one-way tags), distance and
  time, route drawn along roads in 3D and 2D, explicit no-route state.
- **Guided tour:** 8 stops, start/pause/resume/previous/next/exit,
  auto-advance with narration.
- **Minimap:** real-geometry 2D canvas with route and live player/car
  heading; tap near a place to fly to it.
- **Fallbacks:** if OpenStreetMap is unreachable, the labelled schematic
  campus (10 public landmarks) loads with a Retry button; if WebGL is
  unavailable, directory/search/routing/2D map still work.

## Controls

| Mode | Input |
| --- | --- |
| Aerial | Drag orbit · scroll/pinch zoom · Shift-drag pan · click building |
| Walk | Drag look · WASD/arrows · Shift sprint · Space jump · Esc aerial |
| Touch walk | Left joystick · Run toggle · Jump / Reset / Exit buttons |

## Project layout

```
src/data/       typed place registry + search        src/scene/   Three.js world
src/gis/        lat/lon <-> local metres projection  src/player/  collision
src/navigation/ graph, Dijkstra, directions          src/tour/    guided + themed tours
src/ai/         on-device campus assistant           src/scene/   environment presets
src/ui/         React panels, minimap, joystick      docs/        roadmap, sources, ADR…
```

## Limitations

- Schematic fallback positions are not survey-derived; real mode uses OSM geometry.
- Buildings are procedural massing models, not replicas; no interiors.
- Collision uses footprint AABBs (conservative at rotated corners).
- Assistant is on-device retrieval (no hosted LLM/RAG backend yet — design in docs/ai-architecture.md); no timetable yet.
- Screenshots: capture real ones from `npm run dev` before sharing; none are
  committed yet, so nothing here claims a verified visual result beyond the
  build/test evidence in [docs/test-report.md](docs/test-report.md).

## Docs

[Roadmap](docs/roadmap.md) · [Architecture](docs/architecture.md) ·
[Data sources](docs/data-sources.md) · [Asset licenses](docs/asset-licenses.md) ·
[Test report](docs/test-report.md) · [Gap analysis 3.0](docs/gap-analysis-3.0.md) ·
[AI architecture](docs/ai-architecture.md) · [ADR-001: direct Three.js](docs/adr-001-threejs-direct.md)

### Immersive Campus beta

The experimental AR tabletop and VR viewpoint are under **More → Immersive AR / VR**. Device support varies; ordinary 3D and 2D modes remain available. See [preview notes](docs/v10-immersive-preview.md) for architectural and XR limitations.

### Chromatic Campus (10.1)

Choose Midnight Blue, Jade Explorer or Violet Horizon in Settings → Dashboard accent. Home frames the mapped campus. Named hostels use original modeled window recesses and colour families; approximate dimensions remain labeled. See [release notes](docs/v10.1-colour-and-architecture.md).
