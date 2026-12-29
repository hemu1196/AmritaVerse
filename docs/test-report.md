# Test report

Environment: Node v24.22.1, npm 10.9.4, Linux. Dependencies installed from
`package.json` (react 19.3.1, three 0.180.0, vite 7.3.8, vitest 3.2.7);
lockfile retained. Last full run: 2026-12-24.

## Commands run and results

| Command | Result |
| --- | --- |
| `npm install` | ✅ succeeded, lockfile written |
| `npm run typecheck` (`tsc -b --noEmit`, strict) | ✅ no errors |
| `npm test` (`vitest run`) | ✅ **39/39 tests, 5 files** (below) |
| `npm run build` (`tsc -b && vite build`) | ✅ built; see bundle sizes |
| `npm run preview` + `curl http://localhost:4173/` | ✅ HTTP 200, correct `<title>`, main JS served (243,693 bytes) |

### Unit tests (39)

- `src/gis/projection.test.ts` (6): origin→(0,0), north=−Z / east=+X,
  lat/lon round-trip, local vs haversine distance < 1 m at campus scale,
  3-4-5 distance, bearings.
- `src/navigation/graph.test.ts` (9): known fixture route A→B→C = 70 m,
  disconnected destination → `null`, unknown node → `null`, nearest-node
  snap, Library→AB3 route endpoints, all 9 other landmarks reachable from
  the library, same-place zero route, unknown place → `null`, formatters.
- `src/player/collision.test.ts` (8): no-overlap untouched, wall push-out
  to exact radius, corner push-out, centre-inside ejection, rotated
  footprint AABB, world-bounds clamp, cannot end a step inside a building.
- `src/gis/osm.test.ts` (11): Overpass query bbox/geometry, synthetic-OSM
  parsing (buildings/roads/areas, A–Z deduped directory), local-metre
  projection of geometry, hostel classification incl. known-name matching,
  height from tag/levels/estimate, road width + drivability, routing
  through a crossing with no shared OSM node, drive-excludes-footways,
  disconnected route → `null`, point-in-polygon, circle-polygon push-out
  (incl. from inside a footprint).
- `src/data/places.test.ts` (5): unique ids, provenance on every record,
  blueprint landmark set present, alias search (`ab3`, `AB 1`), category
  filter, empty/nonsense queries.

### Bundle sizes (production)

| Chunk | Size | Gzip |
| --- | --- | --- |
| `index.html` | 0.62 kB | 0.38 kB |
| CSS | 7.32 kB | 2.24 kB |
| Initial JS (React + UI + OSM logic) | 271.73 kB | 86.86 kB |
| Lazy `CampusScene` JS (Three.js + worlds) | 549.63 kB | 143.60 kB |

Vite warns the lazy chunk exceeds 500 kB minified; it is code-split and
only loads when WebGL is available. Further splitting (e.g. manual vendor
chunk) is optional polish.

## Not yet verified (honest gaps)

- **No headless browser was available** in the build environment, so there
  are no automated browser smoke tests or screenshots yet, and visual
  quality/FPS have not been measured on a real device. Verify with
  `npm run dev` on desktop + phone (390 px), then add Playwright smoke
  tests per docs/roadmap.md.
- Touch joystick, pinch zoom, and walk collision are implemented and
  unit-tested at the logic level, but not exercised on hardware.
- Geographic accuracy is intentionally schematic — nothing here validates
  real-world positions.

## Known issues / deliberate simplifications

- Rotated buildings collide via their expanded AABB, so you stop slightly
  early at corners.
- Barrel/pitched roofs and facades are stylized massing, not replicas.
- Route graph is fully connected, so the no-route state currently triggers
  for same-place/unknown selections; the disconnected case is covered by
  unit tests and the same UI path.


## Real-geography upgrade verification (2026-12-24)

- `npm run typecheck` ✅, `npm test` ✅ 39/39, `npm run build` ✅,
  `npm run preview` + curl ✅ HTTP 200 with updated title.
- **Live Overpass check from this build environment: timed out** on both
  mirrors (`overpass-api.de`, `overpass.kumi.systems`) using the app's own
  `fetchOsmCampus()` in a Node script (one attempt, aborted at the
  per-mirror timeout). Real building/road/hostel counts therefore could
  **not** be measured here and are not claimed. The app handles this
  honestly: loading banner → labelled schematic fallback + Retry; on a
  network that can reach Overpass it swaps to real geometry and shows
  live counts in the header. Parser/routing/collision are verified
  against a synthetic OSM fixture (above); first on-device load is the
  remaining verification step.

## Realistic upgrade run (2026-12-24, v0.3.0)

| Command | Result |
| --- | --- |
| `npm run typecheck` | ✅ no errors |
| `npm test` | ✅ **48/48 tests, 7 files** (9 new, below) |
| `npm run build` | ✅ built; bundle below |
| `npm run preview` + `curl http://localhost:4173/` | ✅ HTTP 200, title "AmritaVerse — Amrita Coimbatore Real 3D Map" |

### New unit tests (9)

- `src/data/confidence.test.ts` (4): AB I name detection without matching
  AB II/III; AB I verified footprint/location + photo-approx facade with
  R02/R03 refs and "photos pending" note; estimated height = inferred,
  tagged height = verified; hostel R05 kit label; concepts fictional.
- `src/simulation/agents.test.ts` (5): seeded determinism (same seed +
  steps = identical positions), different seeds diverge, agents stay on
  graph segments with no teleportation over a simulated 2 minutes,
  vehicles only on drivable edges / students only on walkable, existing
  walk+drive road routing still valid.

### Bundle sizes (v0.3.0 production)

| Chunk | Size | Gzip |
| --- | --- | --- |
| `index.html` | 0.69 kB | 0.43 kB |
| CSS | 8.85 kB | 2.57 kB |
| Initial JS | 278.60 kB | 88.87 kB |
| Lazy `CampusScene` JS (Three.js + worlds + hero + life) | 590.84 kB | 157.26 kB |

Initial critical assets are well under the prompt's 12 MB budget.

### Not measured / honest limits

- **FPS not measured**: no browser/device available in this environment.
  Targets (≥30 FPS midrange phone, ≥50 FPS desktop) are unverified; the
  scene exposes an FPS counter and quality tiers for on-device checks.
- **No screenshots / photo comparison**: photos R01–R08 were not attached
  and no headless browser is available here. AB I resemblance is
  unreviewed — Hem's review of the R02/R03/R04 bookmarks against the real
  photos is the gate.
- Live Overpass rendering still needs on-device verification (previous
  limitation); hero placement assumes OSM names an Academic Block 1/AB1
  building, else falls back to the largest academic footprint.
- NPC collision avoidance is graph separation only (lane/sidewalk
  offsets); agents do not dynamically avoid each other or the player.

## v4 verification (actual runs, 2026-12-24)
- `npm run typecheck` clean.
- `npm test` — 60/60, 10 files (new: AB1 photo constants/lettering,
  hash-link encode/decode incl. rejection cases, auto-quality controller).
- `npm run build` — initial JS 286.62 kB (91.62 gzip), lazy scene chunk
  602.61 kB (161.18 gzip), CSS 11.06 kB; total dist ~1.4 MB incl. photos.
- Manifest validated as JSON; service worker registers in production only.
- NOT measured: FPS, draw calls, screenshots (no browser/device in build
  environment). Phone test instructions in docs/v4-audit.md.

## AmritaVerse AI 3.0 verification (actual runs, 2026-12-29)

- `npm run typecheck` ✅ clean (v3.0.0)
- `npm test` ✅ **81/81, 14 files** — 21 new: assistant (8: AB III, library
  route, from/to, tours, verified facts, unknown, interiors, Telugu/Tamil),
  directions (4), environment presets + IST Now (4), themed tours +
  encyclopedia + accessibility routing (4), NPC variety/accel (1, agents
  now 6). Determinism + 2-minute no-teleport sim tests still pass.
- `npm run build` ✅ initial JS 313.86 kB (101.07 gzip), lazy scene
  615.20 kB (165.63 gzip), CSS 13.43 kB, dist 1.5 MB total (budget 12 MB).
  Chunk-size warning for the lazy Three.js scene chunk only.
- `npm run preview` + curl ✅ HTTP 200, title
  "AmritaVerse AI — Explore Your Campus Beyond Reality", manifest 200.

### Performance — honest status

FPS is **not measured**: no browser/device in this environment, so the
≥30 FPS phone / ≥50 FPS desktop targets are unverified. In-app FPS
readout + auto quality drop + Low/Medium/High/Ultra tiers exist for the
on-device check. Hem's 3-minute phone test: open the app, note FPS in
Aerial at AB1 Front bookmark, then Walk the palm avenue, then Drive the
main road, at Medium and High; report the three numbers + phone model.

### Not verified / known limits (3.0)

- LinkedIn reference video inaccessible — no scene/timestamp claims;
  video file or screenshots requested (docs/gap-analysis-3.0.md).
- Nataraja exact spot pending Hem (placed front of AB2 per reference
  caption, labelled in-scene).
- Locate-me not implemented; assistant is on-device retrieval, not a
  hosted LLM/RAG (design in docs/ai-architecture.md).
- Climb/step-free status unknown (no elevation/accessibility survey);
  speed breakers are labelled demo placements.
- Voice input depends on browser SpeechRecognition support.

- Structural reconstruction (2026-12-29): +8 tests in src/scene/structure.test.ts (component registry, deterministic terrain patchwork, road smoothing endpoints/sharp vertices, vegetation clearance, ortho frustum, LOD). See docs/structural-reconstruction.md.
