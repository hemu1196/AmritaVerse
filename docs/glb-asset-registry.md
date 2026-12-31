# AmritaVerse GLB Asset Registry (v5.4.0)

All binary glTF 2.0 (`.glb`) files are **100% original AmritaVerse assets** generated offline by [pipeline/build_glb_models.py](../pipeline/build_glb_models.py) from verified OpenStreetMap footprints (ODbL). Zero models, textures, or data were imported from unlicensed external repositories.

| Asset | Size | Verts / Tris | Position (local m) | Rotation Y | Status | Why |
| --- | --- | --- | --- | --- | --- | --- |
| `public/models/campus/pitched-roofs.glb` | 23.9 KB | 492 / 232 | `(0, 0)` | `0.0 rad` | **LIVE INTEGRATED** | 15 real 3D sloped/hipped Mangalore terracotta clay-tile & standing-seam metal roofs with **embedded 256×256 PNG PBR textures** (CCW upward winding, ridge caps, courtyard rings on Maitheyi/Agasthya/Gargi/Yagnavalkya, grand hip roof on Gauthama). |
| `public/models/landmarks/pool-pavilion.glb` | 44.0 KB | 1,484 / 696 | `(-106.23, -308.14)` | `1.63391 rad` | **LIVE INTEGRATED** | Richer than procedural fallback (stone piers, panoramic glazing + 7 white mullions, 9 tapered columns w/ bases & capitals, royal-navy fascia, hipped terracotta roof). Automatically hides `procedural-pool-pavilion` (`0` duplicate geometry). |
| `public/models/academic/ab1-footprint.glb` | 12.9 KB | 369 / 167 | `(338.43, 349.19)` | `0.0 rad` | Offline-staged | Live procedural hero ([src/scene/hero.ts](../src/scene/hero.ts)) already includes 6-wing windows, balconies, Saraswati fountain plaza, signage, finials & solar arrays. Ready for future Blender 4.x sculpt. |
| `public/models/academic/ab2-courtyard.glb` | 15.5 KB | 483 / 221 | `(-129.58, -70.95)` | `0.0 rad` | Offline-staged | Live procedural AB II ([src/scene/structure.ts](../src/scene/structure.ts)) includes 37-vertex windows, entrance portico, signage & framed solar arrays. |
| `public/models/academic/ab3-academic.glb` | 8.0 KB | 184 / 88 | `(-238.40, -298.85)` | `0.0 rad` | Offline-staged | Live procedural AB III includes dense window grid, piers, terracotta trim & framed rooftop PV arrays. |
| `public/models/academic/central-library.glb` | 43.6 KB | 1,469 / 699 | `(-64.16, -80.77)` | `0.0 rad` | Offline-staged | Upgraded with true hemispherical copper dome + drum + gold finial; kept staged while procedural Library keeps crisp per-edge windows & portico signage. |
| `public/models/academic/auditorium.glb` | 10.3 KB | 272 / 116 | `(315.77, -99.41)` | `0.0 rad` | Offline-staged | Upgraded with 18-segment curved barrel roof + terracotta side eaves; kept staged until Blender sculpt adds entrance foyer glazing. |

## Promoting Staged Assets
See [blender-setup.md](blender-setup.md) for installing Blender 4.x, running [pipeline/blender_build_campus.py](../pipeline/blender_build_campus.py), and setting `"enabled": true` + `"replacesName"` in [public/models/manifest.json](../public/models/manifest.json).
