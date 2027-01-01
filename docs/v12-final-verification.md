# AmritaVerse v12.0 — Final Verification Summary

- `npm run typecheck`: **0 errors**
- `npm test`: **31/31 test files, 168/168 tests passed**
- `npm run build`: clean `dist/` in **849 ms**
- `npm audit`: **`found 0 vulnerabilities`**
- `python3 pipeline/validate_glb.py`: **ALL 23 fallback GLBs valid**
- `authorizedLoaded`: **`true`** (`campus.glb`, `campus_meta.json`, `trees.json`, `streetlamps.json`, `walk_graph.json`, `draco_decoder.wasm` all HTTP `200 OK`)
- `page_errors`: **`[]`**, `console_errors`: **`[]`**
- Service Worker cache: **`amritaverse-v12.0.0`**

## Remaining Limitations (Honest Disclosure)
1. **Authorization record:** `campus.glb` and derived datasets were integrated per the user's explicit representation of maintainer permission; the upstream repo (`IDEA-Amrita/Amrita-3D-Map`) does not yet ship a `LICENSE` file. Obtain/retain written license confirmation before redistribution outside authorized scope.
2. **Physical hardware testing:** WebXR AR/VR sessions, real MacBook Air Chrome FPS, and iPhone Safari FPS have **not** been tested on physical hardware (headless Chrome SwiftShader and unit tests only).
3. **Aerial `low`-tier Z-fighting:** On `GROUND_MainSports` from extreme high aerial altitude under `low` quality, faint terrain Z-fighting appears (`campus.glb` internal ground vs. terrain). Close-up and Walk/Drive views render cleanly.
4. **Simulated activity:** Vehicles, students, daily presets, Eco Campus EV concepts, and outside passenger train are strictly fictional simulations — not live campus operations or real schedules.
