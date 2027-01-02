<div align="center">

# AmritaVerse

### Explore Your Campus Beyond Reality

**Immersive Smart Campus & Educational Digital Twin**

[![Launch Edition](https://img.shields.io/badge/Release-v12.2.0-2563EB)](https://github.com/hemu1196/AmritaVerse/releases/tag/v12.2.0)
[![Live Demo](https://img.shields.io/badge/Live-AmritaVerse-0891B2)](https://amritaverse.vercel.app/)
[![License](https://img.shields.io/badge/Code-MIT-22C55E)](LICENSE)

![AmritaVerse campus welcome photograph](public/images/loading-campus.webp)

**Designed & Developed by Hemachandra Pinjala**  
B.Tech Computer Science & Engineering · Amrita Vishwa Vidyapeetham, Coimbatore · 2024–2028

[Explore Campus](https://amritaverse.vercel.app/) · [Latest Release](https://github.com/hemu1196/AmritaVerse/releases/tag/v12.2.0) · [Changelog](CHANGELOG.md) · [GitHub Profile](https://github.com/hemu1196)

</div>

> Independent student-developed educational project. AmritaVerse is not an official university platform, survey-grade map, or live campus monitoring system.

## Overview

AmritaVerse brings the Coimbatore campus of Amrita Vishwa Vidyapeetham into the browser through an interactive 3D environment, geographic data, smart campus navigation, virtual walking and driving, and experimental augmented and virtual reality.

The project began on **20 December 2026** (developer-reported start date), with the initial GitHub commit recorded on **30 December 2026**. The public **v12.2.0 Launch Edition** was released on **2 January 2027**, following iterative architectural reconstruction, GIS integration, performance optimization, accessibility improvements, and responsive testing.

## Explore the experience

| Mode | Experience |
| --- | --- |
| Aerial | Orbit the campus, zoom into buildings, inspect landmarks and switch between 2D and 3D. |
| Walk | Explore on foot with an articulated student avatar, first-person, over-the-shoulder and third-person cameras. |
| Drive | Select one of six vehicles, steer, accelerate, brake, shift gears and follow campus routes. |
| Campus Guide | Search buildings, discover directions and ask the on-device multilingual assistant. |
| AR / VR Preview | Explore the tabletop campus or stationary landmark viewpoints on compatible WebXR devices; screen-based fallback is available. |

## Screenshots

These screenshots were captured directly from the live **v12.2.0** production deployment and archived in [`docs/screenshots/v12.2.0/`](docs/screenshots/v12.2.0/) as well as the [GitHub release assets](https://github.com/hemu1196/AmritaVerse/releases/tag/v12.2.0).

| Grand Welcome | Aerial Campus |
| --- | --- |
| [![Grand Welcome](docs/screenshots/v12.2.0/01_grand_welcome.png)](https://github.com/hemu1196/AmritaVerse/releases/tag/v12.2.0) | [![Aerial Campus](docs/screenshots/v12.2.0/02_aerial_campus.png)](https://github.com/hemu1196/AmritaVerse/releases/tag/v12.2.0) |

| Walk Simulation | Drive Simulation |
| --- | --- |
| [![Walk simulation](docs/screenshots/v12.2.0/03_walk_mode.png)](https://github.com/hemu1196/AmritaVerse/releases/tag/v12.2.0) | [![Drive simulation](docs/screenshots/v12.2.0/04_drive_mode.png)](https://github.com/hemu1196/AmritaVerse/releases/tag/v12.2.0) |

| Campus Assistant | AR / VR Preview |
| --- | --- |
| [![AI Assistant](docs/screenshots/v12.2.0/05_ai_assistant.png)](https://github.com/hemu1196/AmritaVerse/releases/tag/v12.2.0) | [![AR and VR preview](docs/screenshots/v12.2.0/06_ar_vr_preview.png)](https://github.com/hemu1196/AmritaVerse/releases/tag/v12.2.0) |

## Key features

### Geographic campus and architecture

- Interactive 2D and 3D campus maps using OpenStreetMap geographic data and a canonical campus directory.
- Detailed exteriors for academic blocks, hostels, Central Library, cultural landmarks, sports facilities and other public campus places.
- Seamless 7.2 km radial terrain, indicative Western Ghats surroundings, campus walls, approach roads, railway scenery and parking areas.
- Integrated Draco-compressed campus model, original procedural geometry and GLB fallback assets.
- Searchable building names, categories, aliases and provenance information; route guidance and estimated distances.

### Immersive simulation

- Walking avatar with multiple camera perspectives, sprinting, jumping, collision handling and landmark interaction.
- Six selectable vehicles: EV Sedan, EV Shuttle, Hatchback, Campus Van, Bicycle and E-Scooter.
- Driving cameras, steering, accelerator and brake controls, gear selection, speedometer and simulated EV battery.
- Fictional pedestrians, campus vehicles, parked vehicles and a passenger train; vehicle yielding and brake-light effects.
- Ambient audio, live Coimbatore weather when available, and Morning, Afternoon, Evening and Rainy environment presets.

### Student and visitor tools

- Compact campus search, building information, favorites and directions.
- Grand Welcome, guided onboarding, campus tours, missions and exploration achievements.
- Learning Hub and educational landmark exploration.
- On-device campus assistant in English, Telugu and Tamil, with directory-backed answers and supported navigation actions. It is not a hosted large language model.
- WebXR tabletop AR and stationary VR previews with device capability detection and on-screen fallback.
- Midnight Blue, Jade Explorer and Violet Horizon themes, mobile touch controls and an installable PWA with cached offline shell.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, CSS |
| 3D engine | Three.js, WebGL, glTF / GLB, Draco |
| Build and delivery | Vite, Vercel, service worker, PWA |
| Geography | OpenStreetMap, Overpass, local metric projection |
| Models | Blender and Python generation pipelines, authorized reference geometry |
| Navigation | Route graph, Dijkstra pathfinding, map and scene synchronization |
| Environment | Open-Meteo, procedural terrain and Web Audio |
| Immersive features | WebXR capability detection, camera rigs, client-side simulations |
| Quality | Vitest, Playwright, Python GLB validation, npm audit |

## Architecture

```mermaid
flowchart TD
    A["React interface"] --> B["Campus scene / Three.js"]
    A --> C["Search and campus assistant"]
    A --> D["2D map and route planner"]
    E["Canonical directory and OSM geography"] --> C
    E --> D
    E --> B
    F["Authorized GLB + original fallback geometry"] --> B
    G["Walk, drive and living campus simulation"] --> B
    H["Weather and environment presets"] --> B
    B --> I["WebXR preview"]
    J["Service worker and cached assets"] --> A
```

## Getting started

Use a recent Node.js LTS release compatible with the project's Vite version (Node.js 22.12+ recommended), npm and Git.

```bash
git clone https://github.com/hemu1196/AmritaVerse.git
cd AmritaVerse
npm ci
npm run dev
```

Open the local URL printed by Vite.

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

For local mobile testing on the same trusted Wi-Fi network:

```bash
npm run dev -- --host 0.0.0.0
```

Open the computer's LAN address and the port printed by Vite on the phone. Real WebXR sessions may require a compatible secure origin and hardware.

## Testing and release quality

The v12.2.0 release report records the following results:

| Verification | Result |
| --- | --- |
| TypeScript | 0 errors |
| Vitest | 193/193 tests across 39 test files |
| Responsive Playwright checks | 10/10 viewports, 320×568 to 1920×1080 |
| GLB binary validation | 23/23 valid |
| npm audit | 0 reported vulnerabilities at release |
| Production build | Passed |
| Vercel deployment | Ready |
| Returning visitor and cached offline reload | Passed in reported headless browser checks |

To reproduce the checks:

```bash
npm ci
npm run typecheck
npm test
npm run build
npm audit --audit-level=moderate
python3 pipeline/validate_glb.py
```

Install Python Playwright in your own virtual environment and install Chromium before running browser tests:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install playwright
python -m playwright install chromium
python scripts/verify-e2e.py
```

Headless Chromium / SwiftShader results are not physical-device frame-rate measurements. Real MacBook, iPhone Safari and XR headset verification remain important follow-up work. See [launch readiness](docs/v12.2-launch-readiness.md).

## Development journey

| Milestone | Progress |
| --- | --- |
| 20 December 2026 | Project idea and development began (developer-reported). |
| 29–30 December 2026 | Immersive explorer, navigation, campus assistant and initial GitHub commit. |
| v4–v6 | GIS-faithful footprints, original procedural architecture, GLB pipeline, courtyards, terrain and responsive controls. |
| v7–v8 | Midnight Navigator, infrastructure refinement and higher-fidelity landmark assets. |
| v9–v9.2 | Full academic-block exteriors and landmark GLBs. |
| v10–v11 | Seamless surroundings, expanded themes, WebXR previews and architecture optimization. |
| v12–v12.1 | Authorized unified campus asset integration, grand welcome, living campus, walk/drive simulator and expanded surroundings. |
| 2 January 2027 · v12.2.0 | Launch Edition: directory corrections, smoother traffic, terrain polish, responsive UI and offline release improvements. |

See the [initial GitHub commit](https://github.com/hemu1196/AmritaVerse/commit/7de8901d6fd29bfcf77174cc3ea751f43b559786), [full changelog](CHANGELOG.md) and [release history](https://github.com/hemu1196/AmritaVerse/releases).

## Project structure

```text
AmritaVerse/
├── src/
│   ├── ai/           # On-device campus assistant
│   ├── components/   # Welcome, HUDs and user controls
│   ├── data/         # Canonical campus directory
│   ├── gis/          # Geographic projection
│   ├── navigation/   # Routing and directions
│   ├── scene/        # Three.js environment and asset integration
│   ├── simulation/   # Avatar and vehicle simulation
│   ├── tour/         # Campus tours
│   └── ui/           # React application and styling
├── public/
│   ├── authorized/   # Third-party campus assets; separate permissions
│   ├── draco/        # Local model decoder
│   ├── geojson/      # Geographic snapshot
│   ├── images/       # Campus imagery
│   ├── models/       # GLB assets and fallback models
│   └── sw.js         # Offline shell / update caching
├── pipeline/         # Model generation and validation
├── scripts/          # Verification utilities
├── docs/             # Technical reports and release screenshots
├── README.md
├── CHANGELOG.md
└── LICENSE
```

## Data, accuracy and limitations

- Campus geography comes from available mapped data; some elevations, facade details, road widths, surroundings and vegetation are approximate.
- This project is not a surveyed navigation system or a representation of restricted campus interiors.
- All moving people, vehicles, parking activity, EV battery and railway animations are simulated; they are not actual tracking or operational information.
- Live weather depends on network availability. The app uses cached data and available fallbacks when offline.
- AR/VR remains experimental and depends on compatible browsers and hardware; real headset testing has not been completed.
- A known minor launch issue is the directional pad overlapping the assistant at certain desktop sizes.

## License and acknowledgments

Original AmritaVerse software is licensed under the [MIT License](LICENSE). This does not grant rights to third-party content.

- **IDEA-Amrita / Amrita-3D-Map** — unified campus model and related architecture, integrated based on the project owner's reported maintainer permission. The upstream repository has no declared license; public reuse or redistribution requires appropriate authorization from the rights holders. Credit remains with the original creators. See [asset provenance](docs/asset-provenance.md).
- **OpenStreetMap contributors** — geographic data under ODbL. See [OpenStreetMap copyright and attribution](https://www.openstreetmap.org/copyright).
- **Overture Maps** — attributed geographic reference data where applicable.
- **Open-Meteo** — weather information.
- **Amrita Vishwa Vidyapeetham, Coimbatore** — real-world campus inspiration; no official endorsement is claimed.

For detailed source and permission information, see [data sources](docs/data-sources.md), [asset licenses](docs/asset-licenses.md) and [building-name audit](docs/building-name-audit.md).

## Documentation

- [Architecture](docs/architecture.md)
- [Campus assistant architecture](docs/ai-architecture.md)
- [Asset provenance](docs/asset-provenance.md)
- [Building-name audit](docs/building-name-audit.md)
- [Launch readiness report](docs/v12.2-launch-readiness.md)
- [Changelog](CHANGELOG.md)

## Feedback and contributions

Suggestions, reproducible bug reports and verified public campus corrections are welcome through [GitHub Issues](https://github.com/hemu1196/AmritaVerse/issues). Include your browser, device, reproduction steps and a screenshot when relevant. Do not submit personal information or restricted campus information.

---

<div align="center">

**Hemachandra Pinjala**  
B.Tech CSE · Amrita Vishwa Vidyapeetham · 2024–2028

[GitHub](https://github.com/hemu1196) · [LinkedIn](https://linkedin.com/in/hemachandra-pinjala/) · [Portfolio](https://hemu1196.github.io/hem-portfolio/)

**AmritaVerse — Explore Your Campus Beyond Reality.**

</div>
