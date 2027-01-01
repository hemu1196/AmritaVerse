# AmritaVerse v12.0 — Performance Report

> **Disclosure:** All frame-rate numbers below are from **headless Chrome CPU SwiftShader** (software WebGL), **NOT** physical hardware GPUs. Real MacBook Air (Apple Silicon) and iPhone Safari FPS measurements remain pending.

## 1. v11.0 → v12.0 Initial-Load Comparison (Headless SwiftShader)
| Metric | v11.0 Desktop | v12.0 Desktop | Delta | v11.0 Mobile | v12.0 Mobile | Delta |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Draw calls** | 440 | **240** | **−45.5%** | 249 | **128** | **−48.6%** |
| **Triangles** | 1,295,193 | **481,201** | **−62.8%** | 788,799 | **429,121** | **−45.6%** |
| **Textures** | 110 | **98** | **−10.9%** | 74 | **66** | **−10.8%** |
| **Primary 3D payload** | `7.37 MB` (14 GLBs) | **`2.51 MB` (`campus.glb` Draco)** | **−65.9%** | `7.37 MB` | **`2.51 MB`** | **−65.9%** |
| **Draco decoder (offline)** | — | `188 KB` WASM + `57 KB` wrapper | cached in SW | — | `188 KB` WASM + `57 KB` wrapper | cached in SW |
| **Software FPS** | 25 | 22 | software | 24 | 25 | software |

## 2. Living Campus Quality Budgets
| Tier | Max Pedestrians | Max Vehicles | Instanced Trees (`trees.json`) |
| --- | ---: | ---: | ---: |
| **LOW** | 20 | 10 | ~2,780 *(1 draw per species)* |
| **MEDIUM** | 60 | 25 | 4,500 |
| **HIGH** | 120 | 50 | 8,395 |
| **ULTRA** | 200 | 80 | 8,395 |

## 3. Build & Bundle Sizes
- `dist/assets/DRACOLoader-*.js`: **`6.32 kB`** (lazy-loaded only when decoding `campus.glb`)
- `dist/assets/GLTFLoader-*.js`: `43.83 kB`
- `dist/assets/index-*.css`: `41.11 kB`
- `dist/assets/index-*.js`: `345.72 kB`
- `dist/assets/CampusScene-*.js`: `729.46 kB`
- Built cleanly in **~849 ms**.
