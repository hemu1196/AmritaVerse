# AmritaVerse v12.0 — Implementation Plan

**Branch:** `feat/amritaverse-v12-ultimate-campus` (base: `origin/main` `92a3053` / merged PR #16 `v11.0.0`)

## Authorization & Attribution Note
Per the project owner's explicit statement, permission was obtained from the `IDEA-Amrita/Amrita-3D-Map` maintainers to integrate `campus.glb` and derived datasets from `/Users/hemachandra/Downloads/Amrita-3D-Map-main` (upstream commit `de263b05757765669e77d50065d69429b7131c22`). The upstream repository itself does not yet contain a `LICENSE` file; full attribution to `IDEA-Amrita/Amrita-3D-Map`, OpenStreetMap contributors (ODbL), Overture Maps, and Open-Meteo is retained in `docs/asset-provenance.md`, `README.md`, and the in-app attribution bar.

## Phases (RED → GREEN → REFACTOR → VERIFY → COMMIT)
1. **Phase 1 — Audit & Baseline:** Stage authorized `campus.glb`, datasets, and local `DRACOLoader` decoder (`public/draco/`). Inventory all `129` named nodes and coordinate offset (`+98.33 m E, +100.08 m S`).
2. **Phase 2–4 — Unified Campus World Engine:** `src/scene/authorizedCoord.ts` (unit-tested coordinate transforms), `src/scene/authorizedWorld.ts` (`DRACOLoader` + `campus.glb` + `8,395` instanced real trees/palms/bushes + `289` emissive streetlights + `getGroundHeight` raycaster + building picking map over all `129` meshes). Cleanly replaces procedural fallback when loaded, preserving fallback if offline/missing.
3. **Phase 5–6 — Environment, Living Campus & Eco Layer:** 6 lighting/weather presets (`Early Morning`, `Midday`, `Golden Hour`, `Sunset`, `Night`, `Rainy Campus`), terrain-snapped `walk_graph.json` vehicles (Indian left-hand lane offset, night headlights) & fictional pedestrians (`LOW: 20/10`, `MEDIUM: 60/25`, `HIGH: 120/50`, `ULTRA: 200/80`), animated passenger train on real mapped railway elevation, Eco Campus Layer toggle (verified solar/pool vs. proposed concept stations).
4. **Phase 7–9 — WebXR, Audio & Dashboard:** Retain Midnight Blue / Jade Explorer / Violet Horizon themes, AR/VR controls synced to unified world, `src/audio/ambience.ts` Web Audio procedural spatial ambience, compact Living Campus settings panel, clear simulation disclaimers.
5. **Phase 10–13 — Optimization, Testing & Visual QA:** Full `npm ci`, `typecheck`, `test`, `build`, `npm audit`, `validate_glb.py`, `verify-e2e.py` (10 viewports), matched live screenshots, `docs/v12-visual-quality-report.md`, `docs/v12-performance-report.md`, `docs/v12-final-verification.md`, push branch, open PR, verify Vercel preview. **Do not merge until approved.**
