# AmritaVerse AI — assistant architecture

## What ships in 3.0 (on-device, honest scope)

`src/ai/assistant.ts` is a **local retrieval assistant**, not a hosted LLM
and not a RAG backend:

- Intent parsing for locate / route / tour / facilities / facts / help,
  with English, Telugu and Tamil keywords (native script + common
  transliteration).
- Place lookup over the live directory (real OpenStreetMap names, or the
  labelled schematic fallback), including aliases users actually type
  (AB1/AB2/AB3, library, canteen, main gate).
- Typed actions returned to the UI: `focus`, `route`, `tour`, `list`,
  `none`. The assistant never navigates by itself; the app executes.
- A small verified fact base (library size, campus acreage, pool, hostel
  names) citing Amrita's official infrastructure page; directory answers
  cite OpenStreetMap (ODbL). Anything else returns confidence `unknown`
  and says so instead of inventing.
- Voice input via Web Speech `SpeechRecognition` where the browser
  supports it (guarded, with a typed fallback notice); voice output via
  `speechSynthesis`, **off by default**.
- Unit tests: AB III lookup, library route, explicit from/to, themed
  tours, verified facts, unknown handling, Telugu/Tamil.

## Future server-side design (not built, not claimed)

When Hem approves a backend, the planned shape is:

```
React client ──HTTPS──> FastAPI service
                          ├─ /assistant  (RAG over approved public docs)
                          ├─ /places     (PostgreSQL + PostGIS)
                          └─ /corrections (moderation queue)
```

- **Corpus:** only approved public university pages/documents, chunked
  with source URL + fetch date stored per chunk; answers must cite chunk
  sources and refuse when retrieval confidence is low.
- **Embeddings/vector store:** pgvector in the same PostgreSQL; place
  geometry in PostGIS (`geometry(Point, 4326)` + footprint polygons),
  seeded from the same OSM extract the client uses, with ODbL attribution
  and a refresh job that diffs upstream changes.
- **Model:** provider API key server-side only (never in the client
  bundle); the client keeps the on-device assistant as offline fallback.
- **Actions:** the server returns the same typed action schema as
  `src/ai/assistant.ts`, so UI integration does not change.
- **Privacy:** no student identity, no location tracking, no chat logs
  retained by default; corrections enter a moderation queue and never
  auto-apply to the map.
- **AR readiness:** place IDs and the local metric frame are already
  stable; a WebXR mode can anchor to the same directory entries later.

## Non-goals

No face recognition, no biometric or ID verification, no real access
control, no tracking of real students, no fabricated live data.
