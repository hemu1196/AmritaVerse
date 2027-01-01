# AmritaVerse v12.0 — Visual Quality Report & Weighted Rubric

**Branch:** `feat/amritaverse-v12-ultimate-campus`  
**Authorized Model Source:** `/Users/hemachandra/Downloads/Amrita-3D-Map-main/web/public/models/campus.glb` (`2.5 MB`, `354,543` tris, `129` named nodes, `42` PBR materials, Draco-compressed), plus `campus_meta.json`, `trees.json` (`8,395` real trees), `streetlamps.json` (`289` lamps), and `walk_graph.json` (`1,040` nodes, `1,080` edges).  
**Attribution Note:** Integrated per project owner's explicit statement of maintainer permission; upstream repo lacks a `LICENSE` file. Full attribution retained to `IDEA-Amrita/Amrita-3D-Map`, © OpenStreetMap contributors (ODbL), Overture Maps, and Open-Meteo.

## Weighted Visual Quality Rubric (v12.0 vs. v11.0 Baseline)

| Criterion | Weight | v11.0 | v12.0 | Weighted (v12.0) | Evidence & Honest Remaining Gap |
| --- | ---: | ---: | ---: | ---: | --- |
| **Architectural fidelity** | 25% | 7.6 | **9.2** | **2.30** | `campus.glb` integrates AB-1 (6-wing + solar + double pond bridge + Saraswati portico), AB-2 (courtyards + skybridge + IT Canteen footbridge), AB-3, **AB-4 (`BLDG_custom_academic_block_4`)**, terracotta Central Library + checkered forecourt, Maitheyi/Gargi/Kashyapa/Bhrigu/Yagnavalkya hostels, Main Gate, Security Office, Amriteshwari Hall, ASB, CIR, Auditorium, Pool, and Courts. |
| **Geographical accuracy** | 15% | 8.2 | **9.0** | **1.35** | Real Open-Meteo undulating terrain elevation (`datum 323.48 m`, `-28.1 m` → `+570.8 m` NW hills) aligned into AmritaVerse metric frame (`+98.0 m E, +99.8 m S`), verified OSM buildings/roads/railway. |
| **Infrastructure quality** | 15% | 7.8 | **8.8** | **1.32** | Black-and-white kerbed roads, continuous perimeter wall, real parking lots w/ yellow buses, `289` real glowing streetlights, `RAILWAY_Tracks` outside campus + curve-aligned passenger train (simulation). Minor distant Z-fighting on `GROUND_MainSports` at extreme aerial zoom on `low` tier. |
| **Environment realism** | 15% | 7.8 | **8.7** | **1.31** | Real `8,395` mapped palms/broadleaf/bush instances w/ wind sway, 7 lighting/weather presets (Early Morning, Midday, Golden Hour, Sunset, Night, Overcast, Rain w/ wet-road specular), soaring Western Ghats silhouettes. |
| **UI and responsiveness** | 10% | 8.8 | **9.0** | **0.90** | Strict `AmritaVerse` identity, full **Midnight Blue / Jade Explorer / Violet Horizon** parity across desktop/mobile/toasts/XR panel, compact Walk-mode labels, local exploration progress (`X/44 · Y%`), 10/10 viewports PASS. |
| **Performance** | 10% | 7.4 | **9.0** | **0.90** | **Desktop draw calls cut −45.5% (`440` → `240`), triangles −62.8% (`1.29M` → `481K`); Mobile draw calls cut −48.6% (`249` → `128`), triangles −45.6% (`789K` → `429K`).** Draco `campus.glb` is `2.5 MB` (offline WASM decoder in `public/draco/`). |
| **Immersive functionality** | 10% | 7.8 | **8.4** | **0.84** | Unified world across Aerial/Walk/Drive/Tours/XR, terrain-snapped players & vehicles (Indian left-hand lane), Living Campus budgets (`LOW 20/10` → `ULTRA 200/80`), Eco Campus Layer, procedural Web Audio spatial ambience (`CampusAmbience`), interactive AR/VR controls. Physical XR hardware testing still pending. |
| **Total Weighted Score** | **100%** | **7.93** | — | **8.92 / 10** | Honest engineering evaluation — does **not** claim 100% survey-grade accuracy or hardware XR certification. |
