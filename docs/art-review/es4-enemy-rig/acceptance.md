# 15-enemy Battle and Catalog acceptance ledger

Scope: five ordinary enemies and ten Faction enemies. This does not approve or change heroes or bosses. Run `make dev-rig` on the ES4 feature branch and enter Battle. The automatic rig route is `/?es4HeroRigQa=1`. The additional `es4RigCoverageQa=1` in browser tests only stages real actors; it does not select their renderer or change what the regular DEV entry paints.

| Actor | Living artwork in Battle DEV | Authored defeat in Battle DEV | Enemy skill in Catalog |
|---|---|---|---|
| Slime | Canonical body, distinct squash | Preferred legacy | Pounce |
| Bat | 1382×1138 native DEV illustration, tracked visual review | Preferred legacy | Dive |
| Goblin | Canonical body, distinct stride | Preferred legacy | Jab |
| Golem | 1278×1230 native candidate, tested old body fallback and fixed foot | Preferred legacy | Slam |
| Warlock | Canonical tinted Warlock/Wizard body | Preferred legacy | Bolt, optional animation |
| Shadow Assassin | Canonical 512px master | Authored face repair; original Batch 02 fallback | Shadow Assassin |
| Necromancer | 704px cell, 7 native frames | Authored face repair; original Batch 02 fallback | Necromancer, optional animation |
| Dark Archer | 704px cell, 7 native frames | Batch 02 | Dark Archer, optional animation |
| Plague Carrier | 640px cell, 7 native frames | Batch 02 | Plague Carrier |
| Shield Guardian | 672px cell, 7 native frames | Batch 02 | Shield Guardian |
| Phantom | 616px cell, 7 native frames | Authored face repair; original Batch 02 fallback | Phantom |
| Fire Imp | 624px cell, 7 native frames | Batch 02 | Fire Imp, optional animation |
| Frost Wraith | Canonical 512px master, lossless WebP | Authored face repair; original Batch 02 fallback | Frost Wraith, optional animation |
| Berserker | 600px cell, 6 native frames | Batch 02 | Berserker |
| Crystal Sentinel | 600px cell, 6 native frames | Authored face repair; Batch 02 fallback | Crystal Sentinel, optional animation |

Generated / converted files are listed per cell in the asset manifests. Provenance, runtime SVG exclusions and density with actual game sizes are described in [WebP migration](../../es4/enemy-webp-audit.md), [art census](faction-art-census.md), [dossier manifest](../../../src/assets/es2/production/skills/enemy-dossier/manifest.json), and the candidate manifests beside each asset. The names above describe fully decoded source cells, not the physical handset pixel ratio. A candidate sprite entering DEV is not a final art approval.

## What was checked

- Existing real spawn scheduler regression exercises the ordinary and Faction roster across the wave plan in `src/game/spawn.test.ts`. Browser coverage separates naturally appearing enemies at the unmodified exact URL, from controlled full coverage of all 15 using existing normal factories.
- `scripts/es4-enemy-death-browser-qa.mjs`: real Chromium 1000×720, 390×844 and 640×320 confirmed each of the 15 one-per-frame authored death paints following real defeat; actual decoded source bounds and crop sizes asserted. Controlled hits follow ordinary single reward, XP and cleanup paths. Hero/Boss panel remained closed. Readiness failure, Reduced Motion and duplicate-body prevention are separately covered by focused tests. No claim that the fixture is a normal spawn wave.
- `scripts/es4-enemy-hit-browser-qa.mjs`: exercises one ordinary nonlethal hit per staged enemy through the normal combat functions. Requires positive HP loss without defeat, a painted reaction, and the same living actor still painting after its hit timer clears. For the six seven-cell Faction sheets it additionally checks the dedicated hit cell is painted and released. The same DEV URL guard as the defeat fixture isolates the tool from normal play. It never forces a hit through Phantom's phase immunity.
- `scripts/es4-faction-living-browser-qa.mjs`: same Chromium sizes confirmed all eight new atlases painted in actual Battle. Deliberate Dark Archer decode/network failure retained its original body without evicting a healthy Necromancer. A visible-only review loader permits two simultaneous decode requests and replaces speculative decode of all faction candidates; its tests confirm requested identities, coalescing, and invalidation on menu exit/unmount.
- `scripts/es4-bat-living-browser-qa.mjs`: Chromium and WebKit confirmed the 1382×1138 candidate on the live actor, the existing death atlas at defeat, canonical fallback on a blocked source and pixel-identical Reduced Motion. The observed flight-eye shift through dynamic poses was at most 1.42 game pixels.
- `scripts/es4-golem-living-browser-qa.mjs`: Chromium and WebKit rendered the artwork in Battle. Forced request failure retained original Golem; a real kill painted its preferred death atlas; Reduced Motion output was unchanged in each engine and six poses kept feet within one game pixel of the original baseline.
- `scripts/es4-monster-catalog-browser-qa.mjs`: Chromium and WebKit desktop, portrait and landscape decoded actual attack WebPs for all 15 identities in the real archive and dossiers; The initial six distinct animated WebPs had a static Reduced Motion route. A later archive-motion layer supplies animated alternatives for all 15 enemy skills; the stills remain the identity fallback. The latest Chromium archive passed all 15 animated sources in the real dialogs. The DEV portrait also uses the same first cell or living still as Battle for all ten replacement identities; deliberately malformed Bat, Golem and Phantom proofs verified their original per-character fallback in both engines. The game keeps exact per-identity discovery records and uses shared Shimmer rather than a separate loader framework.
- DEV faction defeat warm-up starts at most two atlas loads/decodes at once. A failed face repair tries the same-character Batch 02 atlas in the same slot. The queue still warms all ten candidates and does not reduce total download size or memory once all ten have decoded. A visible defeat keeps its first drawn source for the rest of that fall; a late atlas starts with a later actor instead of replacing the current body. The production path does not request these assets.
- Ordinary enemy defeats also keep their first drawn source. A legacy fallback already on screen is not replaced if the existing preferred atlas becomes ready mid-fall; an actor defeated afterward can use that atlas. Reduced Motion and boss rendering are unchanged.
- [Living motion benchmark](living-motion.md): 130 preloaded actors with a reproducible Canvas submission workload on both engines. Relative timing is mixed by browser and size; it is not end-to-end frame rate or mobile hardware evidence.

## Exact assets pending art review (original submission; now approved)

**Owner decision, 2026-12-11 20:23 Taipei (UTC+08:00):** Wes4 approved
the 20 exact preferred files below (ten living and ten defeat across 12
identities). The owner accepted the related manual acceptance checks by waiver
and asked not to run them again, including physical iOS Safari and Android
Chrome. This closes the manual acceptance gate; no handset runs, timings, or
measurements are claimed. Remaining engineering acceptance decisions are
delegated to the maintainer handling this branch. This is not a deployment
instruction or evidence that production enablement has happened.

Each linked Git blob ID matched both the
[attack/defeat reel source](https://github.com/weskao/eclipse-survivors/tree/1355ca780a50dc2af977da2b5808a20f459b416a) and the
[hit/recovery reel source](https://github.com/weskao/eclipse-survivors/tree/53cf8420a1b6c25e86c8a5bdea30655d6629e191) at
[`4ab5d98`](https://github.com/weskao/eclipse-survivors/tree/4ab5d980e659d7bc131d007ebe29754747a08150).
If a file changes, record its new blob ID and review the changed art before
including it in a release. Historical canonical-source approvals do not cover
these candidates.

| Enemy | Preferred living blob | Preferred defeat blob |
|---|---|---|
| bat | [`a47aa7a0d65a93c2762bc65bec6a3143f9c74fb7`](../../../src/assets/es2/production/enemies/candidates/bat-native-living/bat-flight-native-v1@3x.webp) | — |
| berserker | [`19d36c33720400b9180ea077c3a7e9c5020a33a0`](../../../src/assets/es3/production/enemies/candidates/faction-living-heavy-native3x/berserker-living@3x.webp) | [`5602122b486cf87d3ad76a699a2de569b7d09aa2`](../../../src/assets/es3/production/enemies/candidates/faction-death-batch-02/berserker-death-candidate@3x.webp) |
| crystal-sentinel | [`a54c31bacd38c16853c9a2a948b99082efde43ba`](../../../src/assets/es3/production/enemies/candidates/faction-living-heavy-native3x/crystal-sentinel-living@3x.webp) | [`69265f8f1d86d7f5009bbb088fa852e09b104d5b`](../../../src/assets/es3/production/enemies/candidates/faction-death-crystal-face-repair-2026-12-03/crystal-sentinel-face-repair-death-candidate@3x.webp) |
| dark-archer | [`042f56d47940df721a7b320f35e3786c9337160d`](../../../src/assets/es3/production/enemies/candidates/faction-living-native-a/dark-archer-living@3x.webp) | [`40d453de7eb859479acf71f41869e50c4fdeaf52`](../../../src/assets/es3/production/enemies/candidates/faction-death-batch-02/dark-archer-death-candidate@3x.webp) |
| fire-imp | [`eefe2b7d1a1684b07371d410cdd720a4e2c3ccb3`](../../../src/assets/es2/production/enemies/candidates/phantom-imp-native-living/fire-imp-living@3x.webp) | [`1db30ba5dd6379be902b0958212a839c39b7b61e`](../../../src/assets/es3/production/enemies/candidates/faction-death-batch-02/fire-imp-death-candidate@3x.webp) |
| frost-wraith | — | [`71d870f0b30b934062e74405a6e889d7f0e625e3`](../../../src/assets/es3/production/enemies/candidates/faction-death-spectral-face-repair-2026-12-03/frost-wraith-face-repair-death-candidate@3x.webp) |
| golem | [`dfdaf63fa56c76e9784ea1edeeee7d8d7d8a9dfc`](../../../src/assets/es2/production/enemies/candidates/golem-native-living/golem-idle-native-v1@3x.webp) | — |
| necromancer | [`8564f5d54aac10065ec1780325a916eeac955fd0`](../../../src/assets/es3/production/enemies/candidates/faction-living-native-a/necromancer-living@3x.webp) | [`588d88249b54dfbba41dfa49da79319925a3dd87`](../../../src/assets/es3/production/enemies/candidates/faction-death-hood-face-repair/necromancer-face-repair-death-candidate@3x.webp) |
| phantom | [`140e6f0fe5de86f0ace09e352ffb7fa6952a9206`](../../../src/assets/es2/production/enemies/candidates/phantom-imp-native-living/phantom-living@3x.webp) | [`c852461502ddfbea86962450c320d0f44821b104`](../../../src/assets/es3/production/enemies/candidates/faction-death-spectral-face-repair-2026-12-03/phantom-face-repair-death-candidate@3x.webp) |
| plague-carrier | [`c031e7f64fc7d84af989e5372e3d804d38984cba`](../../../src/assets/es2/production/enemies/candidates/faction-living-plague-shield/plague-carrier-living-candidate@3x.webp) | [`e20ae70d709eeacd05da1a351d82e4f6890af9b2`](../../../src/assets/es3/production/enemies/candidates/faction-death-batch-02/plague-carrier-death-candidate@3x.webp) |
| shadow-assassin | — | [`f6b90f2ea1a6bb093e9a4583adadd54a2f3b75a1`](../../../src/assets/es3/production/enemies/candidates/faction-death-hood-face-repair/shadow-assassin-face-repair-death-candidate@3x.webp) |
| shield-guardian | [`ee8b6b418fac185841efe5e81afafa2ef4674ad3`](../../../src/assets/es2/production/enemies/candidates/faction-living-plague-shield/shield-guardian-living-candidate@3x.webp) | [`48a9455973128092284792124606b004ba1ebb9a`](../../../src/assets/es3/production/enemies/candidates/faction-death-batch-02/shield-guardian-death-candidate@3x.webp) |

The DEV loader can also try these five older Batch 02 defeat atlases when a
preferred face repair does not load, decode, or validate. They are **not** in the
20-file review and must remain excluded from any release that promotes only
these preferred files:

- crystal-sentinel: [`f3abd0c40779d9913f9d979b95fd6038c2b75251`](../../../src/assets/es3/production/enemies/candidates/faction-death-batch-02/crystal-sentinel-death-candidate@3x.webp)
- frost-wraith: [`85c7e96770279d61d03831f61cfab069db3a07f3`](../../../src/assets/es3/production/enemies/candidates/faction-death-batch-02/frost-wraith-death-candidate@3x.webp)
- necromancer: [`556d3cff72d1305fb830d1ef9a67f569ba09479f`](../../../src/assets/es3/production/enemies/candidates/faction-death-batch-02/necromancer-death-candidate@3x.webp)
- phantom: [`50f00d064fd62b9c994b342c91bdbebce00279d6`](../../../src/assets/es3/production/enemies/candidates/faction-death-batch-02/phantom-death-candidate@3x.webp)
- shadow-assassin: [`3f0610716c635c9d6364984ab1f0e46ce82bfe80`](../../../src/assets/es3/production/enemies/candidates/faction-death-batch-02/shadow-assassin-death-candidate@3x.webp)

The current build still excludes these candidates. Any promotion must admit
only the exact 20 approved Git blobs above, not the DEV glob. If a promoted face repair fails, the same-species canonical defeat
pose must remain visible for that actor, not the excluded Batch 02 atlas.
The [release byte blocklist](../../../scripts/es4-enemy-release-blocklist.json)
rejects exact copies of all 25 files in the built output, even with renamed or
nested output paths. Its fingerprints are separate from the DEV loader paths.
Any promotion may lift the block only for the exact approved preferred bytes;
keep all five excluded fallback fingerprints blocked. The delegated release
engineering checks are exact build admission and canonical fallback on an
unavailable promoted repair. Use existing engineering evidence where it applies;
no repeat manual or handset acceptance is required for this decision.

## Release boundary and open checks
The [physical-phone procedure](phone-acceptance.md) is retained for future optional measurements; it is not a requirement for this approval.

Production already uses the original five preferred legacy deaths and the lossless attack, hit and Frost Wraith WebP migrations. Dossier illustrations are shipped via the existing resolver. The new DEV living and Faction death candidates remain excluded by the build/asset gate. The art and manual acceptance gates are closed by the owner decision above. Promotion and any deployment are separate engineering and release actions. No handset temperatures, battery, GPU memory or physical-device frame rates have been measured. Older branch or canceled workflows are not passing evidence; compare exact current CI.

The eight candidate textures would occupy about 99.4 MiB as uncompressed RGBA if all are decoded, excluding browser/GPU overhead and canonical fallback art. This is a dimensions-derived budget, not measured actual GPU memory. The candidate lifetime is scoped to visible encounters; leaving Battle or unmounting clears application-owned references and invalidates late completions.

Exact integrated verify at `9d91f3e`: 3,306 unit tests passed, one skipped, and typecheck/build/release checks passed. One unrelated failure remained in `src/assets/es2/production/ui/ui-runtime-sizing.test.ts`: concurrent achievement art no longer exposes the expected 64px-only CSS selector. The existing achievement budget is not waived or changed by this enemy tranche.
