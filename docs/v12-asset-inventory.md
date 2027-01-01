# AmritaVerse v12.0 — Asset Inventory & Provenance

| Path | Size | Format | Source / Attribution |
| --- | ---: | --- | --- |
| `public/authorized/models/campus.glb` | 2,627,956 B (2.5 MB) | glTF 2.0 + `KHR_draco_mesh_compression` (`354,543` tris, `129` nodes, `42` PBR mats) | Authorized local copy of `IDEA-Amrita/Amrita-3D-Map` (`de263b0`); user states maintainer permission obtained (upstream repo lacks `LICENSE`). Footprints © OSM (ODbL), Overture Maps, elevation Open-Meteo. |
| `public/authorized/data/campus_meta.json` | 178 KB | JSON (`59` named buildings, `2` bridges, `109` inspectables) | Same authorized source. Elevation datum `323.48 m`, origin `[10.9027, 76.9006]`. |
| `public/authorized/data/trees.json` | 276 KB | JSON (`8,395` entries: `742` palms, `7,367` canopy, `286` bushes) | Same authorized source. |
| `public/authorized/data/streetlamps.json` | 6.9 KB | JSON (`289` lamps w/ exact terrain Y & yaw) | Same authorized source. |
| `public/authorized/data/walk_graph.json` | 44 KB | JSON (`1,040` nodes, `1,080` edges, Tobler speeds) | Same authorized source. |
| `public/draco/draco_decoder.wasm` + wrapper/JS | 745 KB | Three.js bundled Draco decoder (`node_modules/three`) | Apache 2.0 (Google Draco via Three.js MIT). |
| `public/models/**` (23 GLBs, 14 live fallback) | 7.37 MB | glTF 2.0 | Original AmritaVerse assets (MIT) retained as graceful fallback & historical provenance. |

## Key `campus.glb` Named Structures
- **Academic & Landmarks:** `BLDG_way_380925364` (AB-1 + `SITE_ab1_*`, `GROUND_Ab1WaterGarden`), `BLDG_way_380702789` (AB-2 + courtyards + skybridge + footbridge to IT Canteen), `BLDG_way_380829415` (AB-3 + forecourt), **`BLDG_custom_academic_block_4` (AB-4)**, `BLDG_way_380702790` (Central Library + garden), ASB, CIR, Auditorium, `BLDG_custom_aerospace_labs_south`.
- **Arrival & Infrastructure:** `BLDG_hero_main_gate`, `BLDG_hero_security_office`, `BLDG_hero_south_entrance`, `BLDG_hero_students_parking`, `BLDG_hero_visitor_parking`, `ROADS_Network`, `RAILWAY_Tracks`, `TERRAIN_Campus` (`Y = -28.11` → `+570.79 m`).
- **Hostels & Sports:** `01–05_Kashyapa_Bhavan*`, `BLDG_custom_bhrigu_bhavanam`, `GROUND_GargiCourt`, `GROUND_YagnavalkyaCourts`, `HERO_SwimmingPoolSite`, `GROUND_MainSports`, `GROUND_TennisCourts`.
- **Water:** `10` named `WATER_*` meshes including `WATER_Ab1Stream`.
