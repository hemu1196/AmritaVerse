# Photo comparison — AB I vs R02/R03/R04 (v4, 3 self-review rounds)

No headless renderer exists in the build environment, so side-by-side
render screenshots could not be produced here. Instead: three rounds of
code-vs-photo review, each listing differences and the fix applied.
**Hem's in-app Compare slider + his judgement is the resemblance gate.**

## Round 1 — identity errors (v3 → v4)
1. Facade sign "ACADEMIC BLOCK I" → **AMRITA VISHWA VIDYAPEETHAM**, serif,
   larger initials, on the deep white fascia (R02).
2. White portico columns → **dark columns grouped left/right**, centre open.
3. Tall white columns moved to the **side bays** (R02/R03).
4. Gold finials ×3 → **7 dark bronze finials** along the ridge.
5. Blue 9×6 glazing → **14×4 pale square panes + 4 brown openings** low centre.
6. Missing floor-2 window → **wide wood-framed window** + baluster balconies.
7. Gold statue accents → **all-white statue**, bigger veena with two gourds.
8. Round fountain basin → **curved white planter wall + spiky plant row**.
9. Brown cone palms → **royal palms**: grey trunk, green crownshaft, drooping fronds.
10. Pale kerbs → **black-and-white kerb segments**; dry asphalt → **wet dark sheen**.

## Round 2 — proportions & composition
1. Roof too brown/dark → red-orange tile texture with row shading (R02/R03).
2. Centre gable was a pediment on the wall → **white triangular gable on the
   front roof slope** with trim ledge.
3. Portico slab thin → **deep fascia (1.7 m) + dark beamed underside** (11 beams).
4. Wings looked cloned → cream/peach variants, peach piers/parapet, per-building tint.
5. No flagpole → **thin flagpole + cloth flag** in front of centre, animated.
6. Fountain jets only → jets + **expanding ripples + splash** phase.
7. Hedges plain boxes → two-tone clipped hedges along avenue + main roads.
8. Flat sky → **gradient sky dome + drifting cloud sprites** (R03/R05).
9. Nataraja bronze/gold → **bronze-green patina**, flame aureole ×28 tips,
   lotus pedestal, **white pebble bed** (R08). Placement still unverified.
10. Bookmarks too far/high → R02 front radius tightened, polar lowered to
    near-eye-level composition; R04 looks down the avenue at the statue.

## Round 3 — remaining known differences (honest)
1. Statue figure is stylised — face, jewellery, exact veena posture not modelled.
2. Roof is a scaled hip cone; real roof has ridge + valley geometry and
   visible tile courses at glancing angles.
3. Glazing is a texture, not individual panes with reflections/interior depth.
4. Wing windows are texture rhythm; real wings have recessed balconies/corridors.
5. AB1 footprint/orientation come from OSM; if OSM names a different block
   AB1, the hero sits there — verify on device.
6. Trees are instanced stylised canopies/palms, not species-accurate foliage.
7. No ambient occlusion pass (desktop) yet; contact shadows are sun-shadow only.
8. Mountain backdrop is layered silhouettes, not surveyed terrain (labelled).
9. Fountain water is particles + emissive disc, no refraction/caustics.
10. Nataraja placement is a labelled concept — **Hem: where does it really stand?**

## How Hem reviews
Open the app → **Compare photo** → R02/R03/R04 slider against the live 3D
at the matching bookmark. Approve, or list what still looks wrong.
