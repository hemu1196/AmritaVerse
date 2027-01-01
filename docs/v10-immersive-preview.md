# AmritaVerse v10.0.0-beta.1 — Immersive Campus

Base: merged v9.2, main commit fce8d9b. The beta retains all v9.2 original GLBs and map, tours, assistant, responsive dashboard, weather and sound.

## Physical world
- The optional campus outline comes directly from OSM way 128964693 (ODbL). It drives the visible illustrative wall and dashed 2D outline. If the map source lacks that way, no wall is invented. The wall's style, dimensions and openings are visualization approximations, not surveyed physical infrastructure.
- Continuous 12 km terrain uses a conservative flat region covering the mapped geography and illustrative distant hills. This replaces the overlapping ridge meshes for geographic mode. No DEM accuracy claim.
- Deterministic avenue trees, spatial separation, corridor/footprint checks, and separate palm/broadleaf instances. Plant placement is illustrative.
- Three approximate residence facade families with differentiated fenestration rhythm, modeled sills and sunshades. Existing courtyard and footprint geometry is preserved. Individual facades and building heights are not survey-verified.
- Progressive model loading in batches of two; fallback stays visible on load failure.

## XR preview
- More → Immersive AR / VR. Uses secure-origin WebXR capability detection.
- AR places a lightweight map-based 85 cm tabletop on a hit-tested surface; no camera recording or real-world navigation.
- VR offers a head-tracked, stationary ground-level view using the existing world; locomotion, headset controller navigation and physical-device verification are future work.
- Unsupported devices retain on-screen exploration. No claim of universal iOS/Android/headset support.

## Provenance
Our existing Blender/GLB pipeline and authorized OSM geometry remain the basis. The benchmark repository IDEA-Amrita/Amrita-3D-Map was inspected separately at de263b0; its README asks for permission before using code or assets. No benchmark code, geometry, images or textures were integrated.

## Known gaps
Not a finished digital twin: no verified AB-4 footprint, surveyed wall, ground-truth DEM, photo-matched individual hostel models, XR hardware tests, or AR pedestrian navigation. UI and feature behavior still require browser testing. Production is unchanged until reviewed.
