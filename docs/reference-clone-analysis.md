# Local Reference Clone Analysis — `IDEA-Amrita/Amrita-3D-Map`

> **License Warning (STOP):** The cloned repository at `/Users/hemachandra/.gemini/antigravity/scratch/Amrita-3D-Map-ref` contains **NO `LICENSE` file** and explicitly states in its `README.md`:
> *"This repository does not yet include a license file. Please ask the maintainers before reusing its code or assets."*
>
> Accordingly, **zero code, `.glb` models, textures, data JSONs, voice files, or exact UI designs were copied into `AmritaVerse`.** This document records architectural study only.

## High-Level Architecture Observed
- **Separation of concerns:** Offline `pipeline/` (Python + Blender + Shapely) bakes static geometry and metadata; `web/` (Next.js 16 + React 19 + React Three Fiber 9 + drei 10 + Tailwind 4 + `suncalc` + Three.js `0.187`) serves static exported files with **zero Python/Blender at deploy time**.
- **Asset inventory (`web/public/`):**
  - `models/campus.glb` (`2.62 MB`, Draco-compressed)
  - `draco/` decoder (`draco_decoder.wasm` `192 KB`, `draco_decoder.js` `512 KB`, `draco_wasm_wrapper.js` `58 KB`)
  - `data/trees.json` (`279 KB`), `data/campus_meta.json` (`182 KB`), `data/walk_graph.json` (`45 KB`), `data/streetlamps.json` (`7 KB`)
  - `images/loading-wide.webp` (`239 KB`), `images/loading-tall.webp` (`135 KB`), `images/amrita-logo.svg` (`74 KB`)
  - `icons/` PWA icons (`192`, `512`, maskable `512`)
  - `voice/` pre-recorded MP3 cues (`arrival.mp3`, `left.mp3`, `east.mp3`, `hall.mp3`, `offer.mp3`)
- **Key data sources credited by reference repo:** OpenStreetMap (ODbL), Overture Maps, Open-Meteo elevation, Esri World Imagery (modelling reference), and campus photographs/videos.
- **AmritaVerse policy:** Because `Amrita-3D-Map` is unlicensed, **do not merge any files from `/Users/hemachandra/.gemini/antigravity/scratch/Amrita-3D-Map-ref` into `AmritaVerse` until written authorization is granted by the maintainers.**

## How to Run the Reference Clone Locally (Private Study Only)
```bash
cd /Users/hemachandra/.gemini/antigravity/scratch/Amrita-3D-Map-ref/web
npm install
npm run dev
# Opens Next.js dev server at http://localhost:3000
```

## AmritaVerse v5.2 Independent Improvements Applied (100% Original)
- **Royal-Blue & Navy Premium UI Theme** (`src/ui/styles.css`): Deep navy frosted topbar (`#0a1b33`), royal-blue primary accents (`#1d4ed8` / `#2563eb`), muted gold trims (`#d4af37`), crisp ivory cards, matching dark-navy floating camera controls and `More ▾` popover menu.
- **Ambient Sound Volume Slider** (`src/ui/ambient.ts`, `src/ui/App.tsx`): Live `0–100%` master WebAudio gain slider in Settings alongside the existing mute/unmute toggle.
- Retains **100%** of AmritaVerse's original features: real OSM geometry + offline snapshot, AB I 25-vertex reconstruction, AB II/III/Library/CIR/ASB/Auditorium/Pool/Hostels, continuous `9.6 km` terrain + Western Ghats, perimeter wall, animated railway crossing + barriers, Walk/Drive/Aerial, 2D map, multilingual AI assistant, themed tours, Photo Compare/Mode, synthetic mobility analytics, local map corrections, and hybrid Python/Blender GLB pipeline.
