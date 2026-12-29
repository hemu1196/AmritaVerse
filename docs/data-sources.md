# Data sources & provenance

## Real dataset (primary, fetched at runtime)

| Field | Source | Licence / attribution |
| --- | --- | --- |
| Building footprints, roads/paths, leisure/landuse/water/parking polygons, named places (incl. hostels) | OpenStreetMap via Overpass API (`overpass-api.de`, fallback `overpass.kumi.systems`), bbox S 10.894 W 76.888 N 10.913 E 76.908 around centre 10.9036, 76.8997 | © OpenStreetMap contributors, **ODbL**. Attribution is rendered in the 3D disclaimer bar, 2D map, minimap and place cards. Share-alike applies to derived databases; this app fetches live and caches ≤24 h in the browser only |
| Fetch date | Dynamic — shown in-app from the actual fetch timestamp | — |
| Building heights | OSM `height` tag → `building:levels` × 3.2 m + 1 → estimated default by building type/category (labelled per building in the UI) | Estimation is ours, not OSM's |
| Road widths | OSM `width`/`lanes` tags → default by `highway` class | — |
| Categories (hostel/academic/food/…) | Derived from OSM tags + name matching; known hostel names matched only when the OSM name matches | No positions are ever invented |
| Trees, lamps, facade texture, car, foothills | Procedural/original, scattered avoiding real buildings/roads | Original artwork |

**Not official:** OpenStreetMap is community-mapped; coverage, names and
heights may be incomplete or outdated, and this is not an official
university map. No Google Maps data or imagery is used anywhere.
Exteriors only: no security/access layout, residence interiors or
tracking, restricted spaces, biometrics, or personal data.

Overpass politeness: one query per load, mirror fallback with timeout,
24 h localStorage cache, no bulk scraping. Query builder + parser:
`src/gis/osm.ts` (unit-tested with a synthetic fixture).


## Schematic fallback dataset (offline only)

| Field | Source | Date | Accuracy |
| --- | --- | --- | --- |
| Landmark names & categories (AB1/2/3, Central Library, School of Business, Amriteshwari Hall, Main Canteen, Sports Ground, Swimming Pool, Library Garden) | Official Amrita page: https://www.amrita.edu/campus/coimbatore/infrastructure/ | Checked 2026-12-24 | Public names |
| Positions, footprints, heights, rotations | Authored schematic layout for AmritaVerse (foothills west/NW, academic core centre, sports east) | 2026-12-24 | `schematic-position/public-name` — **not surveyed, not OSM/satellite-derived** |
| Roads/paths & routing graph | Authored schematic ring + entrance spurs matching the drawn scene | 2026-12-24 | Illustrative only |
| Terrain & foothills | Procedural (sin/cos undulation + westward rise) | 2026-12-24 | Decorative context |
| Descriptions & tour narration | Original text written for this project | 2026-12-24 | General, no timings/access claims |
| Projection origin (10.9025, 76.9003) | Approximate reference near Ettimadai campus for future GIS import | 2026-12-24 | Approximate; current positions were not derived from it |

Every record in `src/data/places.ts` carries `source`, `sourceChecked`,
`accuracy`, and `permission` fields, and the UI shows them on the place
card. The visible in-app disclaimer states the schematic nature.

## Explicitly not included

Gate/security layout or access procedures, hostel/residence interiors or
tracking, restricted/private spaces, biometrics/facial recognition,
personal data, copied satellite imagery, or any claim of surveyed accuracy.

## Historical note: how the schematic was to be replaced (done via OSM above)

1. **Decide the source with permission:** an authorized campus dataset, or
   OpenStreetMap public features. OSM data is © OpenStreetMap contributors
   under the ODbL — visible attribution ("© OpenStreetMap contributors",
   linking https://www.openstreetmap.org/copyright) is **required** in the
   app and docs if OSM geometry is used, and share-alike terms apply to
   derived databases. Do not import until that is acceptable.
2. In QGIS: import the permitted extract, project to a metric CRS
   (UTM 43N suits Coimbatore), clip to approved public areas, validate and
   simplify polygons, export GeoJSON with a dated source manifest.
3. Convert coordinates with `src/gis/projection.ts` (`latLonToLocal`),
   verify two known distances and north alignment against the scene axes
   (X east, Y up, Z south).
4. Update each `Place` record's position/footprint and change its
   `accuracy` to reflect the real source (e.g. `osm-public-centre` or
   `authorized-survey`), keeping `source` + `sourceChecked` current.
5. Rebuild graph entrance nodes from the real public path network; keep
   the no-route behaviour for anything unverified.


## Realistic upgrade provenance (2026-12-24)

- Confidence registry: `src/data/confidence.ts` classifies footprint /
  facade / height / location per building as verified public data (OSM),
  photo-referenced approximation, inferred, or fictional; shown in cards.
- Facades (AB I hero, cream/peach kit, palm avenue, road markings) are
  modelled from the Realistic Upgrade Master Prompt's descriptions of
  photos R02–R08. **The photos were not attached** — see
  [reference-audit.md](reference-audit.md). Hem must upload R02–R08;
  his review gates resemblance claims.
- Welcome pavilion, check-in demo, Nataraja placement, railway vignette
  and NPC life are fictional/conceptual and labelled as such in-app.
- Road widths/markings/sidewalks are approximate where OSM does not tag
  them; road topology and building footprints remain OSM geometry (ODbL).
