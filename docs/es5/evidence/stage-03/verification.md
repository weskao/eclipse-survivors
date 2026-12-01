# Stage 03 evidence

Base a08928f9a953985005bdafa65f8a900ca0911117 Stage 02 candidate, not accepted release. Ruling: implement EN01–04 existing-identity composition first, before new variant art, no additional spawn scheduler or public activation. Config owner enemies.advancedEncounterRosters holds four new roster pairs (EN01 support/phantom, EN02 flanks/archers, EN03 shield/backline, EN04 corruption/frost), no numeric attack change. D2 assault only; D1 and opening/recovery unchanged; existing terrain search and faction cap remain authoritative. Test-first isolated actual factionPulse with boundary dependencies RED 2 / 16 failed; GREEN 16/16; full Vitest, exact CI, threat-budget and new enemy art/runtime still pending. Not complete EN01–04 or accepted Stage 03. No public activation.

## Encounter threat budget candidate
Added the spec's 40-point assault cap, weight classes fodder1/fast2/ranged3/support4/heavy5/elite8 (existing actor IDs explicitly mapped in enemies.json). One D2 per-cycle ledger shared by ordinary and faction scheduler, consumed only on actual insertion. Opening, recovery, bosses, D1 and existing shared actor cap unchanged. Actual isolated spawnMob RED 4/6 → GREEN 6/6; integrated pulse/reset/terrain tests and full CI pending. Candidate values not accepted without paired balance and player QA. New variants/affixes remain open.

## EL01 Ironwall candidate

Parent 1d218b5 full #46478587341 succeeded. Ruling: within isolated D2 screening, the existing armored faction roll may replace the continuous DR with periodic 25% DR (active last 2s of each 6s period), with no additional actor, random roll or affix stack. Exclude shield-guardian and phantom from the replacement to preserve innate defense/phase contracts. Existing elite classification, art and reward remain; identity and explicit active cue need authored UI/art before public use. Keep D0/D1 legacy behavior. Bounded per-actor phase advances only on live simulation ticks. Test-first JS isolate using exact spawn/damage bodies, tick phase slice, actual advanceRunClock and faction config fixtures: RED 2 failed (6.5 instead of expected 10/7.5), 3 passed; GREEN 5/5. Real actor/bridge Vitest and balance invariants added. Full CI, fairness screening, distinct visual cue and release acceptance pending. No public rollout or wallet change.

## Native Hall matrix and EL01 verification

At 98dd31f, run #46574844871 verify job 142394648391 succeeded including the new actual Ironwall tests. Hall job 142394648022 crashed native Linux WebKit desktop-1440. Port exact native matrix and unchanged Hall script transformation proven at Stage 08 74cdb54 (#46574453107), retaining Stage 03 verify job, trigger, contact harness, all 14 viewport assertions and Linux gameplay. All browser scripts and harness checked. New HEAD CI pending; no claim of Linux WPE root cause.

## Exact-head spawn and browser verification

At b44390dc3b2c61bf0e76ccb5e99a32044dc8131a, ecosystem #46575991971, verify 142398479029: 286 files, 2882 Vitest passed, 29 skipped; typecheck/build/release checks and six browser/verify jobs succeeded. The actual spawn test file contains shared accepted-spawn budget and rejected-placement regression tests, all passed. Mark only the native Hall portability subtask checked. Paired balance acceptance, unique monster/affix art and actual release scope remain open; no change to gameplay or workflow in this documentation follow-up.

## EL02 Fury candidate attack cycle

Base 570c4d0e6716bc3fadf4136a77b17a6cbeaafc5b. Implement explicit Fury affix for three compatible actors (dark-archer, fire-imp, crystal-sentinel); no stacking with other affixes and no change to the six legacy random choices. D2 bridge alone accepts explicit candidate spawns; incompatible kinds rejected before actor allocation. Candidate numbers from design (40% HP exclusive threshold; nominal attack cycle rate 1.15) centralized in enemies.furyCandidate. Preserve full windup, attack geometry, attack payload and original recover when inactive; nominal windup+recovery cycle is divided by 1.15 by reducing only recovery, excluding movement time and fixed-step quantization. No changes to D1 or existing behavior. Local Node 22.16.0 actual old recovery expression extracted with actual three catalog values: RED 2 failed / 2 passed; actual new recovery helper body GREEN 4/4. Real runtime, bridge and balance invariants added; full suite and exact CI pending. No public or random selection until distinct cue/art and paired fairness review. The three compatible kinds are a conservative provisional selection, not final author approval.

## Exact-head Fury candidate verification

At aa328f400ca981bab8231dbc5d1de393a88f00c1, ecosystem #46590130593, verify 142445655367: 286 test files, 2887 Vitest passed, 29 skipped; typecheck/build/release check and all five Hall/gameplay shards succeeded. Runtime 31/31, integration 20/20, balance 15/15. Check only the explicit isolated Fury candidate; distinct visual cue, new actors, pool activation and paired pressure acceptance remain open. Documentation-only follow-up; no gameplay or workflow change.
