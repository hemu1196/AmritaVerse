# AmritaVerse 4.0 — Architectural Reconstruction Report (2026-12-30)

## Summary of Real Improvements Verified by Render

Prior versions could not render WebGL headlessly, leaving major visual and geometric regressions invisible in unit tests alone. In v4.0 we audited the live codebase against real OpenStreetMap Overpass data, unified the metric coordinate origin, replaced bounding-box overlays with exact polygon-faithful architecture, rendered the real south OSM railway, fixed terrain/track/UI defects, and verified every change in headless Chrome (SwiftShader WebGL).

### Root Causes Found & Fixed
1. **Bounding-box floating slabs over concave buildings:** `Academic Block 2` (`way/380702789`, 37 vertices, `fill = 0.30`) and `Central Library` (`way/380702790`, 43 vertices, `fill = 0.73`) previously received rectangular bounding-box slabs, parapets, floor bands, windows, and solar panels — covering ~70% of AB 2's courtyard air. New `src/scene/polyGeom.ts` ensures every parapet, floor band, pier, window, rooftop dome, bulkhead, and solar array strictly follows/stays inside the real OSM polygon.
2. **Duplicate overlapping facades:** `landmarks.ts` previously applied a second bounding-box front facade on top of AB 2, AB 3, and Central Library. Removed cleanly; `structure.ts` now owns all building detailing.
3. **Coordinate origin mismatch:** Unified `CAMPUS_ORIGIN` (`src/gis/projection.ts`) to match `CAMPUS_CENTRE` (`10.9036, 76.8997`, `1 scene unit = 1 metre`, `X = east`, `Y = up`, `Z = south`).
4. **Live OSM offline resilience:** Added `public/geojson/amrita-osm-snapshot.json` (99 buildings, 86 roads, 24 areas, 2 railway ways, 44 named places, © OpenStreetMap contributors, ODbL, timestamp `2026-12-30T07:23:09Z`) as verified fallback after live Overpass before falling back to schematic mode.
5. **Real OpenStreetMap statues & railways:**
   - Snapped **Natarajar statue** to verified OSM `node/5155700011` (`10.9032978, 76.8984261`).
   - Snapped **Saraswati Statue** to verified OSM `node/10845289548` (`10.8999927, 76.9028529`).
   - Added `way["railway"]` to `overpassQuery()` and rendered real south OSM railway tracks (`way/128964718`, `way/1327801976`) with ballast, sleepers, steel rails, and optional animated passenger train.
6. **Sports Complex & Terrain:** Removed trees from inside `sports`, `water`, and `parking` polygons; rebuilt the running track as a crisp stadium-shaped 6-lane terracotta oval with football pitch lines (fixing penalty-box z-fighting), goals, and covered bleachers; replaced dark muddy terrain and harsh heptagonal cone mountains with bright sunlit patchwork meadow and smooth layered Western Ghats mountain ridges.
7. **UI, PWA & Hash Links:** Fixed desktop topbar overlapping the side panel's search bar and category chips, fixed `Route planner` select overflow, added inline SVG favicon (eliminating 404 console error), generated maroon/gold PWA icons (`public/icons/icon-192.png`, `icon-512.png`), fixed `#cam=` lazy-scene hash-link race condition, and widened label sprites so long building names do not clip.

### Build & Test Verification
- `npm run typecheck`: 0 errors (`tsc -b --noEmit`)
- `npm test`: **16/16 test files, 93/93 tests passing** (incl. new `src/scene/polyGeom.test.ts`)
- `npm run build`: clean production bundle (`dist/`)
- Architectural Measurement Registry: `data/building-registry.json` and `docs/building-registry.md` (31 named OSM buildings with exact footprint areas, fill ratios, oriented dimensions, lat/lon, and honest verification status).

### Honest Limitations
- **Original campus reference photos (R02–R08):** Not present in the repository or local filesystem; AB 1 facade styling relies on the documented specifications already in `src/data/ab1.ts` and `docs/photo-comparison.md`.
- **Building heights:** Only 3 hostels (`Yagnavalkya Bhavanam`, `Nachiketas Bhavanam`, `Vyasa Maharishi Bhavanam`) carry `building:levels=3` tags in OSM; remaining heights are clearly labeled `estimated-by-type`.
- **Rooftop solar arrays & facades:** Procedural approximations labeled in-app (`photo-approx` / `procedural-typology`), not surveyed CAD models.
- **No external GLB export / Blender:** Procedural instanced/merged geometry pipeline (`src/scene/polyGeom.ts` + `src/scene/structure.ts`) keeps runtime bundle small and reproducible.
- **Mobile hardware FPS:** Not benchmarked on a physical mid-range phone; SwiftShader software WebGL renders cleanly for functional and visual verification.
