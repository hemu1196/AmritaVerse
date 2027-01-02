# AmritaVerse Building Name Verification Audit

Audit date: 2027-01-02 · Branch: `feat/amritaverse-v12-ultimate-campus`

Names are normalized via `canonicalDisplayName()` in `src/data/canonicalBuildings.ts` while preserving original OpenStreetMap feature IDs and searchable aliases so lookups (`"Maitheyi"` / `"Mythreyi"`, `"AB3"` / `"AB III"`, `"AARTC"` / `"Automative"`) all resolve seamlessly.

| Existing Name (OSM / Snapshot) | Corrected Display Name | Verification Source | Confidence | Remaining Uncertainties |
| --- | --- | --- | --- | --- |
| `Amrita Automative Research & Testing Centre` | `Amrita Automotive Research & Technology Centre (AARTC)` | Official Amrita naming & typo correction | High | Confirm exact signage subtitle ("Testing" vs "Technology") on site |
| `Maitheyi Bhavanam` | `Mythreyi Bhavanam` | Official hostel naming / spelling | High | OSM still stores `Maitheyi Bhavanam` (kept as alias) |
| `Aroyga Sadhanam - Boys Gym` | `Arogya Sadhanam (Boys Gym)` | Official Sanskrit/campus spelling | High | None |
| `Vyasa Maharishi Bhavanam` | `Sri Vyasa Maharshi Bhavanam` | Official hostel naming | Medium-High | "Maharshi" vs "Maharishi" regional transliteration |
| `Academic Block 3 - International school of Law` | `Academic Block 3 — School of Law` | Amrita academic casing & format | High | Multi-wing department occupancy changes by semester |
| `school of agriculture -farm` | `School of Agricultural Sciences — Farm` | Amrita School naming & casing | High | Farm boundary extent is approximate |
| `Amrita playground - Agastya/Gautama bhavanam` | `Agasthya & Gauthama Playground` | Hostel spelling normalization & casing | High | None |
| `Academic Block 1 - School of Engineering` | `Academic Block 1 — School of Engineering` | OSM + campus photos R02/R03 | High | Interior room layouts not modelled |
| `Academic Block 2` | `Academic Block 2` | OSM + authorized campus meta | High | None |
| `Academic Block 4` (`custom/academic_block_4`) | `Academic Block 4` | Authorized reference metadata (`campus.glb`) | Medium | Not yet separately tagged in bundled OSM snapshot |
| `Central Library` | `Central Library` | OSM + `amrita.edu` | High | Floor count & interior shelving not modelled |
| `Amrita School of Business` | `Amrita School of Business` | OSM + `amrita.edu` | High | None |
| `Corporate and Industry Relations` | `Corporate and Industry Relations` | OSM + `amrita.edu` | High | None |
| `Main Canteen` / `IT Canteen` / `MBA Canteen` | Preserved verbatim | OSM + campus reference | High | Operating hours not included |
| Unnamed buildings | `Unnamed building (OpenStreetMap)` | OSM (no invented names) | High | Never invented; kept transparent |

## Attribution Note
- Map geometry & raw feature tags: **© OpenStreetMap contributors (ODbL)**.
- Unified architectural `campus.glb`: **© IDEA-Amrita/Amrita-3D-Map** (integrated per maintainer authorization reported by Hemachandra Pinjala; upstream repository has no `LICENSE` file).
