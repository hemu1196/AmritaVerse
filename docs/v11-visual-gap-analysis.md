# AmritaVerse v11.0 — Visual Gap Analysis & Honest Scorecard

**Branch:** `feat/amritaverse-v11-immersive-campus` (base: `origin/main` `c10e373` / `v10.1.0`)  
**Benchmark Reference (READ-ONLY):** `/Users/hemachandra/Downloads/Amrita-3D-Map-main` (`IDEA-Amrita/Amrita-3D-Map`).  
**IP & Reuse Verification:** The reference repository contains **no license file** and its `README.md` explicitly requests maintainers' permission before reusing code or assets. **Zero code, `.glb` files, JSON data, textures, or images were copied or integrated.** All v11.0 models and code are independently authored original AmritaVerse assets (MIT) on OpenStreetMap footprints (ODbL).

## 1. Key Reference Architecture Takeaways (Conceptual, Read-Only)
- Reference ships a single unified `campus.glb` (`2.5 MB` / `2,627,956 B`) authored via Blender + Python (`pipeline/hero_models/`) with shared materials, vertex colors, and dedicated elevation preprocessing (`fetch_elevation.py`, Open-Meteo elevation concept).
- AmritaVerse v11.0 uses a hybrid modular GLB + runtime OSM architecture (`14` live GLBs = `7.38 MB` uncompressed, `96,814` tris, zero runtime Blender dependency), preserving live Overpass fallback, interactive 2D map, walking/driving, WebXR, and multi-theme UI.

## 2. Weighted Evaluation Scorecard (Evidence-Based, No Fabricated Similarity %)
Each dimension is rated honestly on current AmritaVerse v11.0 live renders and automated verification evidence (`10` = survey-grade reference parity; `7–8` = recognizable campus twin with clearly labeled approximations):

| Criterion | Weight | Score (/10) | Weighted | Supporting Evidence & Remaining Gap |
| --- | ---: | ---: | ---: | --- |
| **Architectural detail** | 30% | 7.6 | 2.28 | **Major v11 jump:** AB-1 now features overhanging Mangalore terracotta roofs across all 6 radiating wings (`ab1-wing-roofs.glb`) clearing the flagship portico; Vasishta has a snug terracotta hipped roof + clerestory monitor; Central Library copper dome, ASB brise-soleil + solar, CIR aligned skylight, Auditorium ribbed vault, Main Canteen hipped lantern, and recessed Gargi/hostel facades. **Gap:** AB-2/AB-3 remain v9.1 flat-topped Blender slabs; rear/unseen facades & heights are estimated; `AB-4` lacks verified OSM footprint. |
| **Geographical accuracy** | 20% | 8.2 | 1.64 | Exact metric local coordinates (`1 unit = 1 m`) from OSM snapshot (`99` buildings, `86` roads, real railway track `128964718`, exact 55-vert campus outline `way/128964693`, `44` named places). **Gap:** Distant terrain is illustrative (no DEM tiles bundled); `AB-4` missing from snapshot. |
| **Infrastructure & environment** | 20% | 7.8 | 1.56 | Continuous 12 km terrain + misty Western Ghats horizon, real OSM perimeter wall w/ pillars & road/rail openings, PBR asphalt roads, crossing deck + animated barriers + passenger train (labeled simulations), Olympic pool, sports grounds, palm/broadleaf avenues. **Gap:** Single-mesh grass repeat shows subtle tiling in close-up; street furniture/bus shelters limited. |
| **UI / UX** | 15% | 8.8 | 1.32 | Strict **`AmritaVerse`** branding, full **Midnight Blue / Jade Explorer / Violet Horizon** theming across desktop, mobile `Aerial`/`Explore` pills, XR dialog, and `.notice` toast; exploration progress badge (`X/44 · Y%`); 10/10 viewports zero overflow/clipping. **Gap:** Close-up 3D sprite labels (`Amrita Library...`) can appear oversized in first-person Walk mode. |
| **Performance** | 10% | 7.4 | 0.74 | `249` mobile / `440` desktop initial draws (`1.29M` desktop / `788K` mobile tris), `28/28` test files (`161/161` tests), `0` npm audit vulnerabilities. **Gap:** `7.2 MB` uncompressed GLBs (no `gltfpack`/`draco_encoder` installed locally); real-device FPS on iPhone/MacBook still pending. |
| **Immersive functionality** | 5% | 7.8 | 0.39 | WebXR AR tabletop (`±15°` rotate, `0.5–2.0×` scale, reset), VR stationary viewpoint cycling (`5` public plazas), capability-aware fallback UI + `8` automated XR unit tests. **Gap:** Not tested on physical ARCore/Quest hardware; no VR free locomotion. |
| **Total Weighted Score** | **100%** | — | **7.93 / 10** | Honest engineering baseline — clearly distinguishes verified OSM footprints from illustrative geometry and software rendering. |

## 3. Feature-by-Feature Coverage Matrix
- **Complete / Strong:** AB-1 (6-wing terracotta roofs + Saraswati portico), Central Library (copper dome), ASB, CIR, Auditorium, Main Canteen, Vasishta, Gargi/Maitheyi courtyards, Main Entrance pavilion, Railway crossing & demo train, Swimming Pool, Playground, 2D dashed boundary + railway, 3 unified themes, AI Assistant (EN/TE/TA), Ambient sound, Tours, Photo compare, Exploration Progress.
- **Partial / Approximated:** AB-2/AB-3 roofs (flat), distant Western Ghats elevation (procedural smoothstep hills), individual minor hostels (3 facade families), close-up Walk-mode sprite label sizing, real-world weather (live Open-Meteo w/ graceful offline indicator).
- **Missing / Deferred:** `AB-4` verified OSM footprint, Copernicus DEM GLO-30 / SRTM bundled tiles, Blender-sculpted individual hero GLBs for all hostels, Meshopt/Draco/KTX2 compression (toolchain not installed locally), physical XR headset verification.
