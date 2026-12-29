# Reference audit — Realistic Upgrade Master Prompt (R01–R08)

Date: 2026-12-24. Prompt file:
`AmritaVerse_Realistic_Upgrade_Master_Prompt.txt` (PDF twin also supplied).

## Photo status: NOT ATTACHED ⚠️

The eight reference photographs/screenshots R01–R08 were **not attached** to
the request that started this upgrade. Everything visual in this phase was
built from the prompt's written descriptions only and is labelled
**photo-referenced approximation** in the app's confidence registry
(`src/data/confidence.ts`) and building cards.

**Hem must upload R02–R08** (originals, not screenshots of screenshots) for
exact AB I matching. **Hem's review gates any resemblance claim**: until he
compares the AB1 Front (R02) / Oblique (R03) / Palm Avenue (R04) bookmarks
against the real photos and approves, nobody should call the resemblance
satisfactory.

| ID | Prompt description | Used for | Status |
| --- | --- | --- | --- |
| R01 | Existing AmritaVerse screenshot | Baseline audit | Not attached; baseline taken from repo + prior delivery notes |
| R02 | AB I front elevation + Saraswati-style statue | AB1 hero front, portico, glazing, statue/fountain, "AB1 Front" bookmark | **Photo pending** — built from description |
| R03 | AB I angled facade, wings, fountain, gardens | Wings, hip roofs/finials, hedge ring, "AB1 Oblique" bookmark | **Photo pending** — built from description |
| R04 | Palm avenue, asphalt, markings, hedges, kerbs | Road realism (kerbs/sidewalks/markings/weathering), palm avenue, "Palm Avenue" bookmark | **Photo pending** — built from description |
| R05 | Academic facade + covered passage (identity to verify) | Cream/peach facade kit + covered-passage canopies for academic/hostel buildings | **Photo pending**; building identity still to verify — kit is generic, not assigned to a named building |
| R06 | Entrance tiled-roof architecture + tropical landscape | Welcome pavilion roof/landscape atmosphere (concept) | **Photo pending** — concept only, not a mapped layout |
| R07 | Arrival atmosphere, generic people/vehicles | NPC students/vehicles mood, welcome demo | **Photo pending** — all people/vehicles generic, blank plates |
| R08 | Nataraja sculpture, facade, mountain backdrop | Nataraja-style concept sculpture | **Photo pending**; placement **unverified** — labelled concept in-app, coordinates not claimed |

## Evidence hierarchy applied

1. **Footprints/roads/names:** live OpenStreetMap geometry (ODbL, attribution
   in-app). AB I hero sits on the real OSM footprint of the building OSM
   names as Academic Block 1 / AB1; if OSM has no such name, the largest
   academic footprint is used and that fallback must be checked on device.
2. **Facades/landscape:** prompt descriptions of R02–R08 → status
   `photo-approx`.
3. **Heights:** OSM `height`/`building:levels` → `verified`; type estimate →
   `inferred`.
4. **Welcome pavilion, railway vignette, Nataraja placement, NPC life,
   check-in:** `fictional` demo/concept, labelled in-app.

## Excluded by design

No gate-security layout, access procedures, facial recognition, biometrics,
real student IDs, CCTV, residence interiors, restricted interiors, or
operational railway detail. No Google Maps data/imagery. No copied assets —
every mesh/texture is procedural and original (see asset-licenses.md).

## v4 update — photos received
R02/R03/R04/R05/R08 were uploaded by Hem on 2026-12-24 and are stored in
`docs/reference-photos/` (originals) with downscaled copies in
`public/reference/` for the compare slider. AB1/avenue/facade/Nataraja were
rebuilt against the actual photos; see docs/photo-comparison.md.
Still open: Nataraja's real location (Hem to confirm), Hem's resemblance
approval, on-device FPS.
