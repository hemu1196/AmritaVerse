# AmritaVerse AI 3.0 — reference gap analysis

Date: 2026-12-29. Prepared for Hemachandra Pinjala.

## Reference material and access status

| Source | Status |
| --- | --- |
| LinkedIn demonstration video/post (lnkd.in/p/grjZQJ8Y) | Post text accessible; **video itself NOT accessible** in this environment. No timestamps or scene observations are claimed. **Request: Hem, please upload the video file or screenshots** if you want a scene-by-scene comparison. |
| Reference campus application (amrita-3dmap.vercel.app, via lnkd.in/gKRsCFB6) | Public app identified; used as a quality benchmark only. |
| Reference repository (github.com/IDEA-Amrita/Amrita-3D-Map, via lnkd.in/g2wjJbuw) | README inspected. **The repository has NO license**, so it is inspiration only: no code, assets, UI or text were copied into AmritaVerse. Everything here is original implementation on OpenStreetMap data (ODbL) and Hem's own reference photos. |

## Reference strengths observed (from accessible text/README)

- Building cards with what's-inside / floors information.
- Walking directions with climb and steps.
- Themed tours for different audiences.
- IST sun cycle (sunrise → night) with lit windows.
- Courtyards, running track, palms, Western Ghats backdrop.
- Share links, locate-me, saved/recent places, large text.
- Adaptive quality and reduced-motion support.
- Caption places the **Nataraja fountain/gardens in front of AB2** — adopted
  here with a source note; exact spot still pending Hem's confirmation.

## Gap analysis: reference vs AmritaVerse v0.4.0 → 3.0

| Area | Reference | AmritaVerse v4 | Priority | 3.0 solution (implemented) |
| --- | --- | --- | --- | --- |
| Building what's-inside/floors | Yes | Confidence rows only | High | Encyclopedia card: floors from OSM `building:levels` (else labelled estimate), what's-inside verified-only, walk time from Main Gate |
| Turn-by-turn directions | With climb+steps | Distance/time only | High | Directions generator (bearings, turn detection, leg distances); climb reported **not verified** (no elevation profile) instead of invented |
| Accessibility routing | Partial | None | High | Prefer main/paved paths cost model over OSM tags; step-free labelled unknown |
| Themed tours | Yes | Guided + arrival only | Medium | First-day, parents/admission, sports, food tours matched to live directory |
| IST sun + lit windows | Yes | Day/sunset/overcast | High | 7 presets (morning/midday/golden/sunset/night/overcast/rain) + IST Now; night lit windows, lamps, stars; rain particles |
| Courtyards/track | Yes | Sports area flat | Medium | Running track with 6 lanes on largest mapped sports area; courtyards with hedges/benches at AB2/AB3/Library; parking bay markings; wayfinding signs; demo speed breakers labelled unverified |
| AB2/AB3/Library identity | Distinct | Generic facade kit | High | Distinct fronts: AB2 twin peach towers, AB3 terracotta roof + towers, Library glazed front + dome; signage from OSM identity only |
| Nataraja placement | Front of AB2 (caption) | Side garden near AB1, unverified | High | Relocated to fountain/gardens in front of AB2, labelled "confirm exact spot" |
| Saved/recent, large text | Yes | Hash links only | Medium | Favourites + recent (localStorage), large-text toggle, light/dark UI, fullscreen |
| Locate-me | Yes | No | Low | **Not implemented**: no geolocation permission flow yet; documented as future work rather than faked |
| AI assistant | — (our differentiator) | None | High | On-device retrieval assistant EN/Telugu/Tamil with typed actions, citations, uncertainty; voice in/out guarded, muted default (docs/ai-architecture.md) |
| Living campus | Students/vehicles | Students/cars/vans/autos | Medium | Groups, sitting/standing, faculty, bus/bicycle/scooter/SUV, acceleration/braking, simple avoidance; seeded/deterministic |
| Graphics settings | Adaptive | Low/Balanced/High + auto-drop | Medium | Low/Medium/High/Ultra tiers, auto-drop retained |
| Map corrections / analytics | — | None | Low | Local correction form + JSON export for moderation; synthetic analytics panel labelled synthetic |
| Video scene analysis | — | — | Blocked | Video inaccessible; file/screenshots requested from Hem |

## What AmritaVerse already had (kept, not rebuilt)

Real OSM footprints/roads (99 buildings / 86 roads in the Space snapshot;
repo fetches live), photo-matched AB1 hero (R02–R08), royal-palm avenue,
search A–Z with hostels, 2D map, walk/drive with real-footprint collision,
Dijkstra routing, guided + arrival tours, photo compare/mode, shareable
hash links, fictional check-in demo, conceptual railway vignette, PWA,
confidence registry, prototype badge.

## Honest limits

- No scene-by-scene video comparison until Hem supplies the video/screenshots.
- Locate-me, Blender GLB hero models, AO/HDRI pipeline and a server-side
  RAG assistant remain future work (see docs/ai-architecture.md, roadmap).
- FPS on a real phone is still unmeasured; see docs/test-report.md for the
  3-minute on-device test.
