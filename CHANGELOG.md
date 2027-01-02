## 10.1.0 — Chromatic Campus

- Original recessed residence geometry, semantic category colours, three saved dashboard accents, mapped railway in 2D, and improved overview framing.
- Integrated PR #13 UI clearance fixes and XR capability tests; updated the development test runner to resolve all three npm audit findings.
- See [visual and provenance notes](docs/v10.1-colour-and-architecture.md).

## [12.2.1] — 2027-01-02 (External Road, Moving Traffic & Branding Polish — Final Patch)
- **Original `AV` Brand Emblem & Icons (`public/icons/amritaverse-*`, `index.html`, `manifest.webmanifest`):** Integrated the original AmritaVerse geometric `AV` emblem across the header lockup, favicon, PWA icons, compact `About AmritaVerse` popover, and expandable About modal (development start date `20 December 2026`, expandable *How to explore* and *Full credits & licenses* sections).
- **Independent 5-Car Passenger Train (`src/scene/passengerTrain.ts`):** Replaced the rigid single-group train with 5 independently curve-following coaches using physical arc-length spacing (`longestRailPath` preserving OSM vertex order), instanced windows, rotating wheels, and nighttime headlight. Retained all 8 animated gliding campus birds.
- **World-Space Ground Raycast Fix (`src/scene/authorizedWorld.ts`):** Fixed `getGroundHeight(ax, az)` to raycast in scene/world coordinates instead of subtracting `REF_OFFSET_X/Z`, ensuring grounded vehicles, parking yards, train coaches, and Walk/Drive spawning align directly with `campus.glb`.
- **Continuous External Main Road, Full T-Junction Turn & Traffic (`src/scene/externalRoadTraffic.ts`):** Completed smooth parametric turning at the `[-51.2, 567.6]` South Entrance T-junction onto `way/128964701`, with continuous verified `way/85242110` geometry, illustrative horizon extensions, zero duplicate road geometry, Indian left-hand lanes, headway collision avoidance, spinning wheels, headlights, and brake lights.
- **Compact Mobile Controls & Overlap Fixes:** Hid `.dpad-wrap` whenever the AI Assistant or WebXR dialog is open (`!assistantOpen && !xrOpen`); trimmed mobile `.dpad` (`28×28` portrait, `26×26` landscape).
- **Service Worker:** Updated `public/sw.js` → `amritaverse-v12.2.1-r2` precaching the new `AV` icon assets.

## [12.2.0] — 2027-01-02 (Launch Edition)
- **Seamless World & Roads (`fix(world)`):** Added tangent-aligned dashed center markings (`approachRoadZ` / `approachRoadSlope`) on the extended southern approach road wings and non-destructive cloned-material `polygonOffset` depth-biasing (`surfacePolygonOffsetBias`) for `GROUND_MainSports`, courts, and roads above `TERRAIN_Campus` without modifying `campus.glb`.
- **Living Campus Headway & Brake Lights (`perf(simulation)`):** Added pure same-edge headway yielding (`computeYieldFactor`) to prevent vehicles clipping through each other on shared road edges plus GPU-instanced rear brake lights (`vehBrakeLight`).
- **Canonical Directory Audit (`fix(data)`):** Aligned `CANONICAL_BUILDINGS` IDs directly to `public/authorized/data/campus_meta.json` (`AB-4`, `Gargi Bhavanam`, `Mythreyi Bhavanam`, `Agasthya Bhavanam`, `Gauthama Bhavanam`, `AARTC`, `Arogya Sadhanam`, `Vyasa`, `Main Gate`), separated `Main Canteen` (`way/546394562`) from `MBA Canteen` (`way/380829760`), and added `Central Kitchen`, `Agasthya & Gauthama Bhavanam Mess`, `Department of Physical Education & Boys Gym`, `Amrita Ashram`, `Amenity Complex`, and `Guest House Annexe`.
- **Responsive UI (`refactor(ui)`):** Added `data-mode={mode}` on the root `.app` element and hid the bottom-left `© Credits` pill during Walk/Drive modes on mobile (`<=760px`) so it never overlaps the touch joystick or drive pedals while remaining available in Aerial and Help > About & Credits.
- **Rendering & Background Pause (`perf(rendering)`):** Replaced the idle `rAF` check with a `visibilitychange` listener that cancels `requestAnimationFrame` when hidden and drains `clock.getDelta()` on resume; capped mobile `high`/`ultra` pixel ratio at `2` and `shadowSize` at `2048`; skipped redundant material `needsUpdate` loops when shadow state is unchanged.
- **Release Engineering (`chore(release)`):** Bumped `package.json` and `package-lock.json` to `12.2.0`, updated `public/sw.js` to `amritaverse-v12.2.0` with network-first HTML navigation + offline fallback and cache-first static assets, and added `docs/v12.2-launch-readiness.md`.

## [12.0.0] — 2027-01-02 (Ultimate Campus Experience — Final Release Candidate)
- **Grand Welcome & Feature Showcase (`src/components/GrandWelcome.tsx`):** Full-screen authorized campus photo (`AB-1` & Saraswati), *Welcome to AmritaVerse — Your Campus. Your Journey.*, **Designed & Developed by Hemachandra Pinjala** (`B.Tech CSE · Amrita Vishwa Vidyapeetham · 2024–2028`), **`Begin Your Journey`** (cinematic arrival → onboarding tutorial) + **`Skip Introduction`**, **`One Campus. Endless Experiences.`** 14-feature showcase (`Preview` badges on AR/VR), and 6 working experience launchers. Persists via `av-welcome-done` so returning visitors enter the campus directly.
- **Immersive Campus Simulator (`src/simulation/playerAvatar.ts`, `vehicleSim.ts`, `WalkHud.tsx`, `DriveHud.tsx`, `MissionsDrawer.tsx`):** Mode-specific HUDs for **Aerial**, **Walk** (articulated student avatar w/ backpack, 3 cameras `1st Person / Over-Shoulder / 3rd Orbit`, `[E]` inspect prompt, footsteps), and **Drive** (6 selectable vehicles: EV Sedan, EV Shuttle, Hatchback, Campus Van, Bicycle, E-Scooter; clamped physics, real `km/h` speedometer, `P/R/N/D` gears, EV battery %, press-and-hold steering + REV/BRK/GAS pedals, Auto Route, 4 cameras); **6 Campus Missions + 4 Achievements**; executable **AI simulation commands** (`Walk`, `Drive`, `Aerial`, `Morning/Afternoon/Evening/Rainy`, `sports facilities`).
- **Streamlined Explorer UX & Building-Name Audit (`docs/building-name-audit.md`, `canonicalBuildings.ts`):** Compact 3-region floating topbar, 4 environment modes (**Morning / Afternoon / Evening / Rainy**), **6-item minimal Menu** (`Campus Tours · Campus Missions · AR / VR · Learning Hub · Settings · Help & About`), **`Explore Campus`** simplified search + expandable **`About This Model`**, compact **`© Credits`** popover, **About AmritaVerse** developer profile, and `canonicalDisplayName()` normalizing verified spelling/casing fixes (`Mythreyi Bhavanam`, `AARTC`, `Arogya Sadhanam (Boys Gym)`, `Sri Vyasa Maharshi Bhavanam`).
- **Authorized Unified `campus.glb` Integration (`src/scene/authorizedWorld.ts`, `authorizedCoord.ts`):** Integrated Draco-compressed `campus.glb` (`2.5 MB`, `354,543` tris, `129` named nodes including AB-1–AB-4, Central Library, ASB, CIR, Auditorium, Main Gate, hostels, Pool, Courts, Real Elevation) with local offline `DRACOLoader` WASM decoder (`public/draco/`). Exact WGS84 offset (`+98.0 m E, +99.8 m S`) & `getGroundHeight` raycaster unify Aerial, Walk, Drive, Routes, Labels, Picking, and XR.
- **Massive Performance Jump:** Desktop draw calls **440 → 240 (−45.5%)**, triangles **1.29M → 481K (−62.8%)**; Mobile draw calls **249 → 128 (−48.6%)**, triangles **789K → 429K (−45.6%)**.
- **Living Campus, Eco Layer & Spatial Ambience (`src/scene/livingCampus.ts`, `src/audio/ambience.ts`):** `8,395` real mapped trees/palms w/ wind sway, `289` emissive streetlights, terrain-snapped fictional pedestrians & vehicles (Indian left-hand lane, eco electric shuttles, night headlights), curve-aligned outside passenger train, Eco Campus Layer toggle, Daily Activity Presets, and procedural Web Audio spatial ambience (birds, wind, rain, fountain, train, footsteps, EV/engine audio).
- **Branding, Docs & Cache:** Updated `index.html` (Open Graph + Twitter cards + author), `public/manifest.webmanifest`, `README.md`, `docs/building-name-audit.md`, [docs/v12-visual-quality-report.md](docs/v12-visual-quality-report.md), [docs/v12-performance-report.md](docs/v12-performance-report.md), [docs/v12-final-verification.md](docs/v12-final-verification.md); bumped `package.json` → `12.0.0`, `public/sw.js` → `amritaverse-v12.0.0-r2`.

## [11.0.0] — 2027-01-02 (Immersive Campus Experience)
- **AB-1 6-Wing Terracotta Roofs (`pipeline/build_v11_campus.py` → `ab1-wing-roofs.glb`, `58.2 KB`, `594` tris):** Overhanging Mangalore terracotta clay-tile pitched roofs across AB-1's radiating star wings, white fascia eaves, ridge caps, brass finials, and rooftop solar strips seated cleanly atop `ab1-complete.glb` (`Y = 16.42 m`) while clearing the flagship Saraswati portico.
- **Vasishta Bhavanam Roof Upgrade (`vasishta-roof.glb`):** Snug overhanging terracotta hipped roof + raised ridge clerestory monitor replacing the flat grey slab on `way/380829425`.
- **Interactive WebXR AR/VR Controls (`src/scene/immersive.ts`, `CampusScene.ts`):** AR tabletop rotate (`±15°`), scale (`0.5×–2.0×`), and reset controls; VR comfortable stationary landmark cycling (`5` public plazas); 4 new unit tests (`immersive.test.ts`).
- **Campus Exploration Progress (`src/data/progress.ts`):** Local-only visited landmark tracker (`X/44 · Y%` badge in Explorer header + Reset in Settings); 2 new unit tests (`progress.test.ts`).
- **Full Theme Consistency (`src/ui/styles.css`):** Bound `.notice` toast and `.campus-widget-pill` to `--explore-*` tokens across Midnight Blue, Jade Explorer, and Violet Horizon.
- **Docs & Cache:** Added [docs/v11-visual-gap-analysis.md](docs/v11-visual-gap-analysis.md) (weighted scorecard) and [docs/v11-architecture-and-performance.md](docs/v11-architecture-and-performance.md); bumped `package.json` → `11.0.0`, `manifest.json` → `11.0.0`, `public/sw.js` → `amritaverse-v11.0.0`.

## [9.2.0] — 2027-01-01 (Campus Reality — Complete Signature Landmarks)

## 10.0.0-beta.1 — Immersive Campus preview

- Mapped university outline, illustrative perimeter, continuous distant terrain, original residence facade variations, and improved vegetation.
- Experimental WebXR AR tabletop and stationary VR viewpoint; capability-aware fallback.
- Bounded concurrent GLB loading. See [preview notes](docs/v10-immersive-preview.md) for accuracy limits.
- **5 New Full-Envelope, Exact-OSM-Footprint Landmark GLBs (`pipeline/build_v92_landmarks.py`):**
  - `central-library-complete.glb` (`1,036 KB`, `12,759` tris, `way/380702790`): exact 43-vertex polygon, ivory/cream masonry, 3-floor recessed window bays w/ sills, cornice bands, terracotta coping, **integrated copper patina dome + 16 glazed clerestory bays + lantern + brass finial**.
  - `asb-complete.glb` (`740 KB`, `9,310` tris, `way/380829759`): exact 8-vertex polygon, **vertical concrete brise-soleil fins**, peach masonry, terracotta parapet & OBB-centered embedded PNG rooftop solar array.
  - `cir-complete.glb` (`666 KB`, `8,524` tris, `way/380829757`): exact 20-vertex polygon, **continuous mullioned curtain-wall glazing**, terracotta trim & **axis-aligned central pitched glazed skylight atrium**.
  - `auditorium-complete.glb` (`430 KB`, `5,478` tris, `way/380829758`): exact 4-vertex monumental pilaster hall & **22-segment ribbed standing-seam metal barrel vault**.
  - `main-canteen-complete.glb` (`95 KB`, `1,072` tris, `way/546394562`): exact 10-vertex shaded dining hall, continuous glazed veranda, **Mangalore terracotta hipped roof PNG** & glazed hipped clerestory lantern.
- **Zero-Duplicate Replacement (`src/scene/fullArchitecture.ts`, `src/scene/osmWorld.ts`):** Added all 5 IDs to `FULL_EXTERIOR_IDS`, prevented `terraRoofBatch` duplication on `special` buildings, and cleanly disabled superseded crown/vault/atrium GLBs (`central-library-crown`, `auditorium-vault`, `cir-atrium`).
- **Docs & Cache:** Added [docs/v9.2-campus-reality-audit.md](docs/v9.2-campus-reality-audit.md) (Copernicus DEM vs SRTM evaluation, Meshopt/Draco/LOD optimization plan), bumped `package.json` → `9.2.0`, and `public/sw.js` → `amritaverse-v9.2.0`.

# v9.1.0 — architectural realism (review)

- Original Blender full exterior assets for AB-1, AB-2 and AB-3 on bundled OSM footprints.
- Geometry-aware fallback replacements, visible-object selection and bounded road spline drift.
- See [review notes](docs/v9.1-architecture-review.md) for accuracy and verification limits.

# Changelog

All notable changes to AmritaVerse are documented here. Branch `main` remains untouched until pull request review.

## [9.0.0] — 2027-01-01 (High-Fidelity Digital Twin)
- **AB-1 Flagship Architectural GLB (`public/models/academic/ab1-flagship.glb`, `pipeline/build_v9_assets.py`):** Full photo-referenced central gabled elevation & portico (`239.6 KB`, `2,786` tris) with embedded 256×256 Mangalore clay-tile PNG, embedded 1024×128 serif **`AMRITA VISHWA VIDYAPEETHAM`** fascia signage PNG, classical white flanking columns, twin baluster balconies, floor-3 glazed curtain wall, dark grouped portico columns, granite steps, central triangular pediment gable, and 7 bronze/gold ridge finials — snaps via `userData.anchor` and cleanly replaces `procedural-ab1-portico` while preserving click-picking (`userData.buildingId` forwarding) on AB-1's real 25-vertex OSM wing polygon.
- **Road Speed-Breakers & Living Ambience (`src/scene/osmWorld.ts`, `src/scene/hero.ts`):** GPU-instanced yellow speed-breaker humps near the railway crossing & AB-1 approach (`1` draw call) + 16 soaring ambient campus birds circling the Western Ghats foothills and Central Library (`1` draw call).
- **Cultural & Heritage Landmark Tour (`src/tour/themed.ts`):** Added curated tour covering Saraswati Statue, AB-1, Natarajar Statue, Arjuna Statue, Central Library, Shrine, and auditorium halls.
- **Automated GLB Binary & Manifest Test Suite (`src/data/manifest.test.ts`):** Validates every entry in `public/models/manifest.json` on every `npm test` run (glTF 2.0 binary magic, version `2`, exact byte length, unique IDs, non-zero geometry, provenance & license metadata).
- **Docs & Hygiene:** Added [docs/v9-visual-gap-analysis.md](docs/v9-visual-gap-analysis.md), updated [docs/asset-provenance.md](docs/asset-provenance.md), ignored `pipeline/__pycache__/`, bumped `package.json` → `9.0.0`, and `public/sw.js` → `amritaverse-v9.0.0`.

## [8.0.0] — 2026-12-31 (High-Fidelity Modular Architectural Asset Engine)
- **Reusable Modular PBR glTF 2.0 Engine (`pipeline/arch_kit.py`, `pipeline/build_v8_assets.py`):** Introduced a zero-Blender-dependency Python 3 + Pillow architectural modelling library with a shared **12-material PBR palette** and embedded procedural PNG textures (Mangalore terracotta clay tile, standing-seam metal, warm brushed copper patina, silicon photovoltaic solar array).
- **3 New Live Zero-Duplicate Landmark GLBs (`public/models/academic/`, `public/models/manifest.json`):**
  - `central-library-crown.glb` (`251.0 KB`, `2,900` tris): multi-tier octagonal copper dome with 16 standing ribs, cream clerestory drum with 16 glazed arched bays, cornice rings, lantern cupola, and brass finial — replaces `procedural-library-dome`.
  - `auditorium-vault.glb` (`150.9 KB`, `1,796` tris): 22-segment ribbed standing-seam barrel vault roof with 9 structural arch ribs, terracotta eaves, glazed arched gable ends, and ridge ventilator — replaces `procedural-auditorium-roof`.
  - `cir-atrium.glb` (`32.1 KB`, `354` tris): pitched glazed skylight atrium with silver mullions, cream perimeter curb, and corner finials — replaces `procedural-cir-atrium`.
- **Exact Real-OSM Anchor Snapping (`src/scene/structure.ts`, `src/scene/glbLoader.ts`):** Added `userData.anchor` forwarding (`x, y, z, rotY, scale`) so replacement GLBs snap to the millimetre onto real OSM interior roof anchors while cleanly hiding matching procedural fallbacks (zero duplicate geometry, zero drift).
- **Governance & Docs:** Added [docs/v8-reference-architecture-audit.md](docs/v8-reference-architecture-audit.md) (evaluating monolithic `campus.glb` vs modular zone/landmark GLBs) and [docs/asset-provenance.md](docs/asset-provenance.md) (complete asset registry, triangle counts, licenses, and zero-copy confirmation for unlicensed third-party repositories).
- **Cache Bust:** `package.json` → `8.0.0`, `public/sw.js` → `amritaverse-v8.0.0`.

## [7.1.0] — 2026-12-31 (Real World Infrastructure Reconstruction)
- **Original GLB Infrastructure & Railway Assets (`pipeline/build_v71_assets.py`, `public/models/manifest.json`):**
  - `public/models/infrastructure/main-entrance.glb` (`71.3 KB`, `816` tris, embedded 256×256 procedural Mangalore terracotta clay-tile PNG): photo-inspired public campus welcome pavilion exterior with cream plinth, 6 tapered warm timber/brick columns, upper glazed clerestory gallery, sweeping two-tier hipped terracotta roof, brass finials, and low decorative flanking signage wing walls (`non-security`). Placed north of the real OSM level crossing at `(66.5, 491.5)`.
  - `public/models/railway/passenger-train.glb` (`268.9 KB`, `3,376` tris): original articulated electric locomotive (blue/ivory/gold livery, sloped cab, twin headlights, pantographs, bogies & wheels) + 4 maroon/ivory passenger coaches with tinted window strips, doors, roof vents, and rubber vestibules. Dynamically swapped in place of the procedural fallback train in `src/scene/hero.ts` (zero duplicate geometry).
- **Real-World Road, Shoulder, Kerb & Marking Differentiation (`src/scene/osmWorld.ts`):** Dark-charcoal procedural aggregate PBR asphalt texture with longitudinal tire-wear tracks; compacted gravel shoulders; differentiated class tints (approach roads vs internal roads vs warm laterite/concrete footpaths); black-and-white ceremonial kerbs confined to AB-1 and the main entrance approach; edge lines on approach roads; `polygonOffset` eliminating white-triangle Z-fighting; and a concrete level-crossing deck with zebra stripes connecting `Amrita University main road` cleanly across the double OSM railway track at `(42.9, 512.3)`.
- **Modular Curved Campus Boundary Wall (`src/scene/structure.ts`):** GPU-instanced cream/ivory masonry bays, grounded foundation plinth (`y = -0.35 m`), warm terracotta coping caps, square stone piers with decorative cap stones every `14 m`, and automatic corridor openings around the main road, welcome pavilion, and real double-track railway crossing `(42.9, 512.3)`.
- **Double-Track Railway & Generic Crossing Simulation (`src/scene/osmWorld.ts`, `src/scene/hero.ts`):** Procedural crushed-granite gravel ballast texture, denser timber sleepers near the crossing (`2.1 m` pitch), animated red/white striped boom barriers + yellow/black posts + flashing red warning lamps anchored at the real OSM crossing `(42.9, 512.3)` driven by a fictional spline-distance state machine (independent of real operations).
- **Landscaping, Western Ghats Horizon & Sunset Lighting (`src/scene/osmWorld.ts`, `src/scene/environment.ts`, `src/scene/CampusScene.ts`):** Strict tree clearances around the rail corridor, level crossing, and welcome pavilion; subtle flowering gulmohar/tabebuia accent trees (`~4%`); deeper atmospheric Western Ghats ridge tones; balanced luminous Sunset/Golden-hour lighting; Midnight Navigator dark-glass `.bookmark-caption` & `.notice` styling; and an upgraded 5-stop Arrival Tour (`Prev / Pause / Resume / Next / Exit`, hiding `Campus Status` during tours).
- **Docs & Cache:** Added [docs/v7.1-infrastructure-audit.md](docs/v7.1-infrastructure-audit.md), bumped `package.json` → `7.1.0`, and `public/sw.js` → `amritaverse-v7.1.0`.

## [7.0.1] — 2026-12-31 (Production Stability Hotfix)
- **WebGL Fallback Redesign (`src/ui/App.tsx`, `src/ui/styles.css`):** Replaced the legacy light-cream gradient with a Midnight Navigator dark-navy radial backdrop and centered dark-glass card (`#142B3D`, cyan `#38BDF8` border, crisp `#F8FAFC`/`#CBD5E1` contrast), offset clear of the desktop sidebar, sized cleanly above the mobile bottom nav/sheet, hiding dead 3D camera controls, and preserving a functional `Open 2D map` action plus `Retry 3D`.
- **Campus Assistant Alias Normalization (`src/ai/assistant.ts`, `src/ai/assistant.test.ts`):** Normalized both Arabic and Roman numerals and hyphen/space variants (`AB1`, `AB-1`, `AB I`, `AB2`, `AB-2`, `AB II`, `AB3`, `AB-3`, `AB III`, `AB4`, `AB-4`, `AB IV`, `Academic Block 1–4`) plus verified campus aliases (`Central Library` prioritized over `Amrita Library Garden`, `ASB`, `CIR`, `Pool`, `Maitheyi`/`Mythreyi`, `Agasthya`/`Agastya`, `Gauthama`/`Gautama`, `Natarajar`/`Nataraja`, `Saraswati`/`Saraswathi`, canteens). Explicitly avoids matching a wrong academic block when a numbered block is absent. Added regression tests.
- **Assistant Quick-Chip Wrapping & Mobile Overflow (`src/ui/App.tsx`, `src/ui/styles.css`):** Switched assistant prompt chips to `.assistant-chips` (`flex-wrap: wrap`) so chips never clip at the panel edge, with responsive input/button wrapping below `400px`.
- **API Timeout, Error Handling & Transparent Cache Fallback (`src/gis/osm.ts`, `src/services/weather.ts`, `src/components/CampusInfoWidget.tsx`):** Tightened Overpass per-mirror timeout (`20s` → `6s`), added bounded timeout to bundled snapshot fallback, added stale localStorage cache reuse before static snapshot, added cross-browser `AbortController` timeout + 15-min cache to Open-Meteo weather, and explicitly labeled `live` vs `cached` vs `snapshot` sources in the top subtitle, disclaimer bar, weather tooltip, and `Campus Status` widget.
- **Branding & Cache:** Cleaned obsolete internal CSS comment (`AmritaVerse 3.0`), bumped `package.json` → `7.0.1`, and `public/sw.js` → `amritaverse-v7.0.1`.

## [7.0.0] — 2026-12-31 (Midnight Navigator — Premium Smart Campus Dashboard)
- **Official Rebrand to `AmritaVerse`:** Removed `"AmritaVerse AI"` from header, HTML title, manifest, loading screen, assistant header, package metadata, and README; AI Campus Assistant remains an integrated feature.
- **Midnight Navigator Theme (`src/ui/tokens.css`, `src/ui/styles.css`):** Deep `#0B1929` / `#142B3D` / `#1E3448` dark-glass surfaces with restrained `#38BDF8` cyan borders, `#2563EB` royal blue, `#F8FAFC` / `#94A3B8` typography, and `#22C55E` success indicators. Daylight 3D campus stays crisp and bright.
- **Rich Building Cards (`src/ui/App.tsx`):** Replaced plain directory list with dark-glass cards featuring the authorized AB-1 hero photo thumbnail (SVG icon tile for other buildings), short ID pill (`compactLabel`), category, straight-line distance estimate (`est.`), and cyan selection ring.
- **Live Coimbatore Weather & Collapsible Campus Status Widget (`src/services/weather.ts`, `src/components/CampusInfoWidget.tsx`):** Fetches real zero-key Open-Meteo weather (with honest `Weather offline` fallback), live local IST clock, dynamic OSM map counts, and clearly labelled **`Shuttle · Sim`** status — zero fabricated live crowd/occupancy data.
- **Glowing Cyan 3D Route Ribbon (`src/scene/CampusScene.ts`) & Fullscreen Control (`src/components/MapControlCluster.tsx`).**
- **Cache Bust:** `package.json` → `7.0.0`, `public/sw.js` → `amritaverse-v7.0`.

## [6.1.0] — 2026-12-31 (Architectural Realism & Experience Polish)
- **Unified Vector SVG Icon System (`src/components/Icons.tsx`):** Replaced Unicode glyphs (`⌕`, `⤳`, `◎`, `✦`, `+`, `−`, `⌂`, `▲`, `☰`) in `MobileBottomNav`, `MapControlCluster`, and mobile header with consistent 1.9px-stroke vector SVGs (zero dependencies, crisp on Retina/iOS Safari/Chrome).
- **Enhanced Branded `LoadingOverlay` (`src/components/LoadingOverlay.tsx`, `public/images/loading-campus.webp`):** Added original compressed campus aerial backdrop (`80.9 KB` WebP), honest 4-stage loading progress copy (`data → terrain/roads → GLB models → controls`), and explicit OSM/estimated-height provenance note.
- **Battery & Accessibility Polish (`src/scene/CampusScene.ts`, `src/ui/App.tsx`):** Pauses WebGL simulation/rendering when `document.hidden` is true (battery/thermal saving on mobile/laptop); added global `Escape` key handler dismissing `More ▾` menu, `Settings`, `Help`, and `AI` panel.
- **Version-Controlled E2E Verification (`scripts/verify-e2e.py`):** Repeatable Playwright suite verifying the 10-viewport responsive matrix, real pointer-drag bottom-sheet resize, `Escape` dismissal, search, `2D` map, `AI` panel, and HTTP `200 OK` on GLBs/WebP backdrop.
- **Docs & Cache:** Added [docs/v6.1-comparison-report.md](docs/v6.1-comparison-report.md), bumped `package.json` → `6.1.0` and `public/sw.js` → `amritaverse-v6.1.1`.
- **Cinematic Full-Screen Loading Experience (`src/components/LoadingOverlay.tsx`, `index.html`, `public/images/loading-hero-*.webp`):**
  - Replaced the card overlay with a full-bleed, un-obstructed cinematic hero screen using the owner-supplied high-resolution **AB-1 & Saraswati statue** photograph (WebP-optimized: `loading-hero-wide.webp` `261 KB`, `loading-hero-tablet.webp` `109 KB`, `loading-hero-ambient.webp` `32 KB`, preloaded in `index.html`).
  - Styling: `Plus Jakarta Sans` + `Inter`, **`Amrita`** (white) + **`Verse`** (royal/sky blue), subtle midnight-navy foreground vignette keeping the entire building & statue sharp, Ken Burns subtle zoom + smooth fade-in/fade-out (`prefers-reduced-motion` respected).
  - Exact 5 honest milestone-driven loading stages (`Loading campus data...` → `Preparing terrain...` → `Loading architectural models...` → `Initializing navigation...` → `Campus ready.`) with zero fake `Math.random()` progress or artificial waits.
  - Added unit test `src/components/LoadingOverlay.test.ts` (**`19/19` files, `100/100` tests passing**).

## [6.0.0] — 2026-12-31 (Immersive Campus Experience — Mobile-First Shell, Design Tokens & Compact Labels)
- **Design System & Modular UI Components (`src/ui/tokens.css`, `src/components/`):**
  - Added official royal-blue design tokens (`#071426` midnight navy, `#10243E` deep navy, `#2563EB` royal blue, `#60A5FA` accent blue, `#F8FAFC` light surface, `#D4AF37` gold).
  - Extracted reusable components: `MobileBottomNav`, `LoadingOverlay`, `MapControlCluster`, and `sheetSnap` state helpers (+ unit tests).
- **Mobile & Tablet Overhaul (`<= 1120px`, `<= 480px` height):**
  - Compact single-row responsive header (`AmritaVerse AI` · `3D/2D` · `☰`), separate floating `Aerial · Walk · Drive` pill strip, lighting selector inside `☰`, frosted bottom tab navigation (`Explore · Routes · Tours · AI`), and a **3-state draggable/tappable bottom sheet** (`collapsed 15.5dvh` → `mid 42dvh` → `expanded 74dvh`).
  - Passed **10/10 Playwright responsive matrix** (`320×568`, `375×667`, `390×844`, `430×932`, `844×390`, `768×1024`, `1024×768`, `1280×800`, `1440×900`, `1920×1080`) with **`0` horizontal overflow, `0` clipped buttons, and `0` console/page errors**.
- **Compact Royal-Blue 3D Map Labels (`src/scene/labels.ts`, `src/scene/osmWorld.ts`):** Replaced long raw OSM marquee banners with crisp royal-blue/midnight-navy pills (`AB-1`, `AB-2`, `AB-3`, `Library`, `Canteen`, `Playground`, `Pool`, `Maitheyi`, etc.; full verified names shown on selection).
- **Branded Loading Overlay (`src/components/LoadingOverlay.tsx`):** Shows real OpenStreetMap loading progress (`%`) over a royal-blue frosted screen.
- **Carried Forward All v5.3–v5.4 3D World Upgrades:** Live UV-textured `pitched-roofs.glb` (15 real 3D sloped/hipped roofs), live zero-duplicate `pool-pavilion.glb`, hollow open-air courtyard hostels, 4-lobe botanical deep-green rain trees, 18-seg smooth road bends, seamless non-periodic terrain, and craggy Western Ghats.
- **Docs & Cache:** Created [docs/v6-ui-world-audit.md](docs/v6-ui-world-audit.md), bumped `package.json` → `6.0.0` and `public/sw.js` → `amritaverse-v6.0`.

## [5.4.0] — 2026-12-31 (Live GLB Integration, Pitched Terracotta Roofs, Botanical Foliage & 303 Draw Calls)
- **Live UV-textured 3D pitched campus roofs (`public/models/campus/pitched-roofs.glb`, `pipeline/build_pitched_roofs_glb.py`):**
  - Generated **15 real 3D sloped/hipped roofs** with **embedded 256×256 Mangalore clay-tile and standing-seam metal PNG textures** directly inside one `23.9 KB` glTF 2.0 binary (`+3` draw calls total!), guaranteed CCW upward winding (eliminating self-shadowed dark slopes), and warm terracotta ridge caps. Covers **Maitheyi, Agasthya, Gargi, Yagnavalkya, Gauthama, Nachiketas, Central Kitchen, Mess, IT Canteen, Workshops & Gyms**.
- **Terrain, roads, trees & Western Ghats polish (`src/scene/osmWorld.ts`, `src/scene/CampusScene.ts`):**
  - Replaced sine-wave mowing-stripe banding on the `9.6 km` meadow with multi-octave non-periodic Coimbatore terrain tones.
  - Upgraded road `jointDisc` caps from `10` → **`18` segments** flush with `ribbon` elevation and extended discs to `kerbs`/`casing`, removing jagged triangle pokes at sharp bends.
  - Tuned 4-lobe botanical broadleaf crowns to natural deep mango/neem/emerald tones with subtle `flatShading: true` leaf-cluster facets.
  - Deepened craggy multi-layered **Western Ghats** ridge shading and rock-crest transitions.
  - Bumped PWA service worker cache to `amritaverse-v5.4.1`.
- **Live zero-duplicate GLB integration (`public/models/landmarks/pool-pavilion.glb`, `src/scene/glbLoader.ts`):**
  - Upgraded `pipeline/build_glb_models.py` to generate an architectural multi-material glTF 2.0 **Amrita Aquatic Pavilion** (`44.0 KB`, `696 tris`, stone piers, panoramic sky glazing + 7 white mullions, 9 tapered columns w/ bases & capitals, royal-navy fascia, hipped terracotta roof) snapped to the exact real-world OSM swimming pool frame (`-106.23, -308.14`, `ry=1.63391`).
  - Enabled `pool-pavilion.glb` in `public/models/manifest.json` with `replacesName: "procedural-pool-pavilion"`; `glbLoader.ts` hides the procedural fallback cleanly on HTTP `200 OK` (zero duplicate geometry, seamless offline fallback).
  - Upgraded the 5 offline-staged academic GLBs (hemispherical copper dome on Library, 18-segment barrel vault on Auditorium, hip roofs on AB I & AB II) and honestly documented live vs staged status in [docs/glb-asset-registry.md](docs/glb-asset-registry.md) and [docs/blender-setup.md](docs/blender-setup.md).
- **Organic multi-lobe tropical trees (`src/scene/osmWorld.ts`):** Replaced single sphere broadleaf crowns with merged 4-lobe organic rain-tree crowns across all ~3,000 trees at **zero extra draw calls**.
- **Draw-call & memory optimization (`src/scene/landmarks.ts`):** Batched running track lane loops into `1` `LineSegments`, football pitch lines, grandstand columns, floodlight masts, corner flags, court markings, pool lane ropes, starting blocks, and wayfinding sign posts into `InstancedMesh`es:
  - Desktop draw calls: `386` → **`300`** (`-22.3%`, hit `250–300` target) · Geometries: `498` → **`424`** · JS Heap: `64.1 MB` → **`24.9 MB`**
  - Mobile draw calls: `279` → **`237`** (`-15.1%`) · Geometries: `451` → **`389`**
- **Verified:** `tsc -b` (`0` errors), `vitest run` (`16/16` files, **`94/94` tests passing**), `vite build` (`735 ms`), HTTP `200 OK` verified for `manifest.json` & `pool-pavilion.glb`, `0` console/page errors across 6 headless Chrome SwiftShader shots (including Western Ghats horizon & close-up GLB check).

## [5.3.0] — 2026-12-31 (Real Hollow Courtyard Hostels, Terracotta Roofs, Pool/Stadium & GLB Batch Pipeline)
- **Real open-air courtyard hostels (`src/scene/polyGeom.ts`, `src/scene/osmWorld.ts`, `src/scene/structure.ts`):**
  - Added `computeCourtyardHole()` (+ unit test) to carve true interior courtyard openings inside large square/rectangular OSM hostel envelopes (such as **Maitheyi Bhavanam** and central hostel quadrangles) instead of solid flat roofs with painted rooftop grass.
  - Extruded inward-facing window-lined courtyard walls, triangulated hollow ring roofs, ground-level manicured lawns with cross-walkways and circular plazas, inner parapets, terracotta coping eaves, and grounded courtyard trees.
- **Seamless terrain & flat-sticker removal (`src/scene/osmWorld.ts`, `src/scene/structure.ts`):**
  - Blended OSM `green` and `sports` polygons gently with our seamless toroidal meadow texture (removing opaque mint-green sticker cutouts), brightened sunlit emerald/ochre terrain tones, and upgraded tropical broadleaf canopies for fuller crowns.
  - Activated procedural terracotta tile texturing (`tileTexture()`) on halls, canteens, worship blocks, and courtyard hostels, added silver metallic frames (`solarFrame`) around rooftop solar arrays, and upgraded the decorative campus perimeter wall to crisp ivory masonry (`2.5 m`, bright coping cap, piers every `16 m`).
- **Aquatic complex & stadium upgrade (`src/scene/landmarks.ts`):**
  - Added procedural tiled cerulean pool water, terracotta coping, blue-topped starting blocks, glass-fronted white/royal-navy/terracotta swimming pavilion, and skipped redundant flat raw `water` polygons under large pools to prevent edge bleed.
  - Upgraded **Amrita Playground** with a 5-tier terracotta-canopied grandstand, corner flags, and 4 slender stadium floodlight masts with LED banks.
- **Expanded pure-Python glTF 2.0 (`.glb`) batch pipeline (`pipeline/build_glb_models.py`):**
  - Exported 6 verified multi-material binary `glTF v2` `.glb` assets directly from OSM footprints (`ab1-footprint.glb`, `ab2-courtyard.glb`, `ab3-academic.glb`, `central-library.glb`, `auditorium.glb`, `pool-pavilion.glb`) and updated `public/models/manifest.json` (`v5.3.0`, procedural heroes active by default).
- **Verified:** `tsc -b` (`0` errors), `vitest run` (`16/16` files, **`94/94` tests passing**), `vite build` (`737 ms`), and 8 headless Chrome SwiftShader screenshots (`0` console/page errors; desktop `386` draw calls / `1,108,789` tris, mobile `279` draw calls / `737,075` tris / `5.94 s` load).

## [5.2.0] — 2026-12-31 (Royal-Blue & Navy Theme, Ambient Volume & Reference License Audit)
- **Isolated reference clone & license audit:** Cloned `IDEA-Amrita/Amrita-3D-Map` strictly into a separate local folder outside `AmritaVerse` for read-only study; documented architecture, asset inventory, local run command, and explicit `license: null` warning in [docs/reference-clone-analysis.md](docs/reference-clone-analysis.md). **Zero code or assets were copied into `AmritaVerse`.**
- **Royal-Blue & Navy interface theme (`src/ui/styles.css`):** Refreshed AmritaVerse's original UI with a deep navy frosted topbar (`#0a1b33`), royal-blue primary accents (`#1d4ed8` / `#2563eb`), muted gold trims (`#d4af37`), crisp cool-ivory cards, navy `More ▾` popover menu, and matching navy floating camera controls.
- **Ambient sound volume slider (`src/ui/ambient.ts`, `src/ui/App.tsx`):** Added `setVolume()` / `getVolume()` WebAudio master gain control and a live `0–100%` range slider inside **Settings**.
- Bumped PWA service worker cache to `amritaverse-v5.2` and `package.json` version to `5.2.0`.

## [5.1.0] — 2026-12-31 (Hybrid Python/Blender GLB Pipeline & Read-Only Gap Analysis)
- **Read-only reference architecture audit:** Confirmed `IDEA-Amrita/Amrita-3D-Map` carries **`license: null`** (all rights reserved); documented high-level architectural comparison and next milestones in [docs/technical-gap-analysis-5.1.md](docs/technical-gap-analysis-5.1.md) with zero code or asset reuse.
- **Original hybrid offline asset pipeline (`pipeline/`):**
  - `pipeline/gis_extract.py`: Pure-Python GIS validator exporting 104 verified features (`99 buildings, 2 railways, 3 statues`) to `public/geojson/campus-metrics.geojson`.
  - `pipeline/blender_build_campus.py`: Reproducible Blender 4.x `bpy` script generating metric Y-up PBR GLBs from GeoJSON footprints.
  - `pipeline/build_glb_sample.py`: Pure-Python binary glTF 2.0 (`.glb`) exporter generating verified `public/models/academic/ab1-footprint.glb` (`glTF v2`, `3,668 bytes`) + `public/models/manifest.json`.
- **Progressive GLB loader hook (`src/scene/glbLoader.ts`):** Wires `GLTFLoader` dynamically against `public/models/manifest.json` so Blender-sculpted Draco GLBs can override any building without modifying React code.
- **Seamless toroidal terrain texture (`src/scene/structure.ts`):** Wrapped radial patches across all 9 toroidal tile offsets to eliminate faint diagonal seams on outer rolling plains.

## [5.0.0] — 2026-12-31 (Complete World Reconstruction & Architectural Realism)
- **Continuous `9.6 × 9.6 km` terrain & distant Western Ghats:** Eliminated terrain edge gaps and close horizon cutoffs (`groundGeo` expanded from `3.2 km` → `9.6 km`, camera `far` `12000`, `skyDome` `8500`, layered ridges at `2.1–5.65 km` with haze).
- **Decorative campus perimeter wall:** Andrew's convex hull of real OSM buildings + sports/pool areas (`+36 m`), instanced cream masonry wall + terracotta caps + white piers with automatic openings at all drivable roads (illustrative, non-security).
- **Animated railway crossing barriers:** Red/white striped arms synchronized with the conceptual passenger train riding the real south OSM railway (`way/128964718`).
- **GPU-instanced living campus (`src/scene/life.ts`):** All ~53 animated students/faculty/vehicles collapsed into **10 instanced draw calls** (~280 → 10!). Desktop draw calls fell `1,359` → `569` → **`352`** (`-74.1%`); mobile draw calls hit **`256`** (`< 300`!) with **`1.60 s`** first 3D frame (SwiftShader).
- **Streamlined world-first topbar UI:** Grouped 11 secondary actions inside a sleek frosted **`More ▾`** popover menu, eliminating horizontal clipping and maximizing 3D viewport space across desktop, portrait, and landscape.
- Verified with `tsc -b`, `vitest run` (`93/93`), `vite build` (`1.2 MB`), and 12 headless Chrome WebGL screenshots with `0` console/page errors. See [docs/v5.0-release-report.md](docs/v5.0-release-report.md).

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
