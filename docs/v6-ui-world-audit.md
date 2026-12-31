# AmritaVerse v6.0 — UI & 3D World Audit

**Date:** 2026-12-31  
**Base Commit:** `75420a4` (`feat/amritaverse-5.4-glb-polish`, built atop `origin/main` `7b9a5d8` / PR #1)  
**Target Version:** `AmritaVerse AI v6.0.0 — Immersive Campus Experience`

## Observed Problems & Root Causes

| # | Area | Observed Problem | Root Cause | v6.0 Priority |
|---|---|---|---|---|
| 1 | **Mobile Header (`320–430px`)** | Buttons (`3D/2D`, `Aerial/Walk/Drive`, `Midday`, `AI`, `More ▾`, `Places A–Z`) clip off-screen inside one horizontal row | `.topbar-actions` crammed 7+ controls onto a single row alongside the brand title | **P0 — Critical** |
| 2 | **Mobile Panel Height** | Fixed `max-height: 44dvh` bottom panel covers ~44% of screen on initial load | No draggable/collapsible sheet state (`15% / 40% / 75%`) and no bottom tab navigation | **P0 — Critical** |
| 3 | **3D Map Labels** | Long full-name maroon pills (`Academic Block 1 - School of Engineering`, `Academic Block 3 - International school of Law`) clutter aerial & mobile views | `labelSprite()` used full raw OSM strings + old maroon styling instead of compact royal-blue map pills | **P1 — High** |
| 4 | **Design System & Components** | Styling concentrated in monolithic `styles.css` with ad-hoc overrides; hard-coded colors mixed with tokens | No dedicated `tokens.css` or reusable `MobileBottomSheet`, `MobileBottomNav`, `MapControlCluster`, `LoadingOverlay` components | **P1 — High** |
| 5 | **Loading Experience** | Thin toast banner floating over half-loaded canvas instead of an intentional branded loading state | `data-banner` styled as a small pill rather than a smooth fading royal-blue/navy overlay showing real progress | **P1 — High** |
| 6 | **Landscape Mobile (`844×390`)** | Disclaimer, controls, and bottom sheet compete for vertical height | No coordinated bottom-nav + collapsed-sheet layout rules under `@media (max-height: 480px)` | **P1 — High** |
| 7 | **3D World Assets** | Already significantly upgraded in v5.3–v5.4 (`pitched-roofs.glb` w/ 15 embedded-PBR sloped roofs, `pool-pavilion.glb` live, hollow courtyard hostels, 4-lobe botanical trees, smooth 18-seg road bends, craggy Western Ghats) | Carry forward cleanly from `75420a4` while keeping `desktop ~303` / `mobile ~237` draw calls | **Done (Carry forward)** |

## Verified Baseline Metrics (v5.4, Headless Chrome SwiftShader — NOT real device GPU)
- Desktop (`1280×800`): `303` draw calls, `1,405,215` triangles, `427` geometries, `24.9 MB` JS heap
- Mobile (`390×844`): `237` draw calls, `843,289` triangles, `389` geometries
- Tests: `16/16` files, `94/94` passing; `0` console/page errors
- Live GLBs verified HTTP `200 OK`: `public/models/landmarks/pool-pavilion.glb`, `public/models/campus/pitched-roofs.glb`

## Provenance & Licensing Boundary
- `IDEA-Amrita/Amrita-3D-Map` carries **no license** (`license: null`). Zero code, models, textures, or data were copied. All AmritaVerse assets, UI components, and scripts are 100% original (using ODbL OpenStreetMap footprints and user-supplied photo references).
