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
| Crystal Sentinel | 600px cell, 6 native frames | Reviewed face repair; Batch 02 fallback | Crystal Sentinel, optional animation |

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

## Release boundary and open checks
See the [physical-phone acceptance procedure](phone-acceptance.md) for the repeatable iOS and Android check.

Production already uses the original five preferred legacy deaths and the lossless attack, hit and Frost Wraith WebP migrations. Dossier illustrations are shipped via the existing resolver. The new DEV living and Faction death candidates remain excluded by the build/asset gate. Production enablement requires resolved per-species face/identity issues, complete visual transition checks, and appropriate performance/device evidence. No handset temperatures, battery, GPU memory or physical-device frame rates have been measured. Older branch or canceled workflows are not passing evidence; compare exact current CI.

The eight candidate textures would occupy about 99.4 MiB as uncompressed RGBA if all are decoded, excluding browser/GPU overhead and canonical fallback art. This is a dimensions-derived budget, not measured actual GPU memory. The candidate lifetime is scoped to visible encounters; leaving Battle or unmounting clears application-owned references and invalidates late completions.

Exact integrated verify at `9d91f3e`: 3,306 unit tests passed, one skipped, and typecheck/build/release checks passed. One unrelated failure remained in `src/assets/es2/production/ui/ui-runtime-sizing.test.ts`: concurrent achievement art no longer exposes the expected 64px-only CSS selector. The existing achievement budget is not waived or changed by this enemy tranche.
