# v4 Step 0 — Audit of v3 claims

Method: code inspection + full test suite (48/48 passing at audit start).
No headless browser exists in the build environment, so **no screenshots,
FPS, or draw-call numbers could be measured here** — claiming otherwise
would be fabrication. Phone test instructions are at the bottom.

| v3 claim | Verdict | Evidence / problem found |
|---|---|---|
| AB I hero model | **Partial — wrong identity** | Sign read "ACADEMIC BLOCK I" (photo: AMRITA VISHWA VIDYAPEETHAM); 6 white portico columns (photo: dark, grouped L/R); gold finials ×3 (photo: ~7 dark bronze); glazing 9×6 blue (photo: ~14×4 pale square panes + brown openings); no wood window, no flagpole, wings peach 4-floor texture but no peach parapet |
| Statue + fountain | Partial | Gold halo/crown/veena (photo: all white); round basin (photo: curved white planter wall + spiky plant row); jets existed, no ripples/splash |
| Palm avenue | Partial | Cone-crown palms, brown trunks (photo: royal palms, grey trunks, green crownshaft, drooping fronds); hedges present |
| Facade kit | Partial | Cream/peach + canopy existed; buildings looked cloned (same tint) |
| Students + vehicles | Works (code+tests) | Seeded sim, 2-min on-graph test; no agent-vs-agent avoidance |
| Confidence labels | Works | Registry + card rows; but said "photo refs (pending upload)" after photos arrived |
| Day/sunset/overcast | Works | Flat background colour, no sky gradient/clouds |
| Camera bookmarks | Works | R02/R03/R04 bookmarks existed; captions said "photo pending" |
| Check-in demo | Works | Fictional, reset, labelled |
| Railway vignette | Works | Labelled conceptual, animated train |
| Quality tiers | Partial | Manual only; no automatic drop on low FPS |
| Roads (R04) | Partial | Pale kerbs (photo: black-and-white); dry grey asphalt (photo: wet dark, sheen) |
| Nataraja | Partial | Bronze/gold (photo: bronze-green patina); no pebble bed; flame ring small |
| Mobile UI | Partial | Panel was a card, buttons <44px, no safe-area, no loading progress |
| Share links / photo mode / compare / sound / PWA | **Missing** | v4 Step 4 features, not in v3 |

Broken-first fixes in v4: facade lettering, column colours/grouping,
finials, glazing, statue colour/planter, kerb colours, wet asphalt,
"pending upload" text. Then Steps 2–5.

## Performance (honest status)
- Load size: measured from production build (see test-report.md) — total
  dist ≈1.4 MB including reference photos, far under the 12 MB budget.
- FPS / draw calls: **not measured** (no browser/device here). The scene
  exposes an FPS counter, `drawCalls`, quality tiers and now an automatic
  quality drop; verify on a real phone (below).

## Phone test (Hem, 3 minutes)
1. `npm run dev -- --host`, open the LAN URL on your phone (same Wi-Fi).
2. Wait for "real map" counts in the header. Tap **Arrival tour**.
3. Settings → note FPS feel at Balanced; walk the avenue; drive one road.
4. **Compare photo** → slide against R02; judge AB1 resemblance (your gate).
5. Report: FPS if shown, any building in the wrong place, label crowding.
