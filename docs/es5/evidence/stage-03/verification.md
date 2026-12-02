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

## EL03 isolated Soul-link candidate

Base 964839a36a4b2ca4bf706fb7dff216cfa901df2e. Candidate design bounds one active shield globally, only on the first eligible ordinary shadow-assassin summoned by an explicit D2 soul-link necromancer. Use 20% max HP capped at 20 HP and three seconds (provisional numeric choices, not accepted live tuning). The shared summon owner grants only after a successful spawn; no extra actors, RNG, repeating scans, stacked armor, shield refresh or changes to the random pool. The existing damage owner consumes shield before HP/overkill and returns zero for completely absorbed hits. Clear on depletion, expiration or either actor's death (dead link is immediately ineffective; next tick removes stale state). One static ring at the active target in the existing telegraph overlay, not final artwork. Local Node 22.16.0 test-first new module with minimal actor fixture: RED 3 missing-export assertions; GREEN 3/3, module blob fdc761d4fa7a53b62a6fb78268972d1fb1be5689. Added actual summon, damage, reward and D2 bridge Vitest regressions; full suite and paired fairness pending. Shield-only hits do not generate HP damage numbers or count as role/HP contact; distinct shield-hit feedback remains open.

## EL01 and EL03 integrated candidate verification

Ironwall at b44390dc3b2c61bf0e76ccb5e99a32044dc8131a: ecosystem #46575991971 succeeded all six jobs, verify 142398479029 (286 files, 2882 passed, 29 skipped; runtime 28/28, integration 19/19, balance 14/14). Soul-link at d0f9a1bb1788f5b4c6be78dcd01cd6a1c558e592: general #46640807566 passed; ecosystem #46640807651 attempt 2 all six jobs succeeded, verify 142629977118 (286 files, 2891 passed, 29 skipped; runtime 34/34, integration 21/21, balance 15/15; typecheck/build/release passed). First attempt had three cancelled WebKit jobs; no code changes were necessary for the retry. Check only the isolated implementation/CI subtasks consistent with Fury. Dedicated art/audio, live encounter activation, paired pressure/fairness, physical devices and release approval remain open. Documentation-only follow-up.

## EL04 isolated Frost candidate

Base 2451a398c971df2ba14cce4808ae41f5f49b1d88. Ruling: candidate only, explicit D2 frost-wraith replaces its existing projectile with a locked 75px radius circle, one second warning after the attack windup; one active candidate zone across the arena, no refresh, same shared zone cap, original damage and freeze duration, existing hit radius tolerance and LOS, consume once even when missed/immune, caster death cancels. No random-pool addition or release activation. Radius and warning centralized under enemies.frostCandidate. Local Node 22.16.0 --experimental-strip-types --test with minimal actual typed helper and actor fixtures: RED 4 missing-export failures, GREEN 4/4. Helper git blob 43b0087d0974688dc14e6f3b180a09249ab562f0. Actual runtime and D2 bridge tests plus config invariants added; no claim that these tests or Canvas visual acceptance have run yet. Existing zone owner handles collision; new zones receive full warning before ticking. Existing legacy frost projectile and death zone remain unchanged. Paired balance, dedicated art/audio and host integration still open.

## Hostile faction projectile final lifetime

Base 26ea71dbf9505df22f29c79a46b49ea6221d7a46, original runtime blob 7c898329d15b45cf67cf4d1f0e3d54c93a99e534. The old check tested remaining lifetime after subtracting dt, dropping the last physically traversed segment even if the projectile crossed a hero. Use the already-clamped positive travel interval for the swept collision; preserve LOS, damage/status, source, one-shot cleanup and no extension beyond lifetime. Local Node 22.16.0 --experimental-strip-types --test ran the extracted actual collision function and segment helper with minimal actor fixtures: RED 2 failed / 4 passed → GREEN 6/6. Actual runtime Vitest cases added; full CI pending. No balance coefficients changed. Increased real collision pressure from formerly missed terminal shots must be included in paired screening.

## Exact-head Frost and hostile projectile verification

At ed1e8283466b92c2160a671efe53b29a7af0c64c, ordinary CI #46658337244 and ecosystem #46658337435 succeeded; verify 142680769076: 286 test files, 2898 passed / 29 skipped, runtime 39/39, integration 22/22, balance 16/16, typecheck/build/release check; all five browser/gameplay shards passed. Parent #46653144156 originally had two cancelled macOS jobs (verify passed), retry requested; use the newer exact-head all-six success. Check only the isolated EL04 and projectile collision implementation; no claim of candidate numerical fairness, random pool activation, dedicated cues or release. Documentation-only follow-up.


## Boss zone lifetime boundary

Base 880640e6b3dacce547711f89762719db19503d1a; original controller blob 3449c4289456397f0aa0b4bf4274daf0817587a0. Port the Stage 01 0a498c3a exact shared hazard-function fix and real Darkness Field controller regression without changing stage-specific mechanics. Local extracted actual function with strike fixture: RED 2 failed / 3 passed → GREEN 5/5. Strictly pre-expiry scheduled pulses only, including valid terminal pulses; preserve cadence and one pulse per tick. Actual integrated Vitest and full CI pending; no balance or release acceptance.

## Faction zone release-step warning boundary

Base `a6ad77d2f8448c82aefa984c5ecc4c0f7d406e65`. Ordinary fire/poison zones previously aged during the same tick that released them, allowing an immediate hit on a long step. Extracted actual `tickZones` body (TypeScript annotations removed; hit callback fixture): RED 2 failed / 1 passed → GREEN 3/3, covering new warning/lifetime, existing damage, and mixed expired/new compaction. Added real runtime Vitest cases for both enemy identities and updated the scoped performance rule. Reuse the existing zone-count snapshot and in-place compaction; no new allocations, damage tuning or render work. Full Vitest, exact-head CI, paired pressure and player/device acceptance pending.


## E05 Spellguard isolated gameplay candidate

Base `450a2865613d690fd08c495cba964d2d7160d808`. Local actual spawn/damage functions with exact faction JSON, no-soul-link damage fixture: RED 5 failed / 1 passed → GREEN 6/6. Extracted real body-contact function: RED 1 failed → GREEN 1/1. Adds explicit candidate ID `spellguard`, candidate HP 200/ATK 22 per spec, explicit base contact 11 (unchanged role), original guardian speed/radius/range. Reuses EL01 shared six-second armor clock: only frontal hits during final two seconds reduce damage by 25%; no global or legacy permanent frontal DR stacking; the remaining four seconds are unguarded. Dedicated recovery animation/cue, visual direction and asset/dossier acceptance remain open. Explicit D2 bridge only; no automatic spawn, affix/summon combination, public registry/discovery or settlement change. Candidate stats/contact are provisional; paired data/approval and full real Vitest/typecheck/build/CI/player QA pending. Do not count E05 complete.


## E05 active frontal guard visual feedback

Base `b00856d6448c972595675132354bd5c491f110db`. Extracted actual telegraph function with minimal Canvas fixture: RED 2 failed / 2 passed → GREEN 4/4 (both facings, reduced motion, inactive and offscreen). One visible-only stroke shows the existing frontal mitigation threshold, using shared dot constant and cached half angle; follows authoritative facing and ironwall clock, fades at the end of its finite window, static reduced-motion version. No extra canvas, timer, assets, save/restore per actor or gameplay changes. Added renderer regression, full CI/real Canvas operation measurement, authored art and player/device acceptance remain pending.


## E03/E04 isolated candidate mechanics

Base `3384ca5cdd7ce46671741c138c87961b49698875`. Actual extracted spawn/release functions with faction balance JSON and callback fixtures: RED 2 failed / 3 passed → GREEN 5/5. Shared explicit variant base/stat table, no normal/random admission; no affix stacking. E03 HP68/ATK14 uses original locked arrow trajectory, warning length and range, distinct warning color; E04 HP105/ATK8 retains original 75px radius and 2.45s active poison duration after a full 1s tell. Contact bases 4/5 retain original roles; provisional numbers. Added runtime, contact, bridge and telegraph regressions. No new draw stroke, resource or timer. Full CI, unique authored art/cues/dossier, actual seeded replacement and paired pressure/device acceptance pending.


## E02 isolated support and shield feedback

Base `6e6e8a74a4e0350a873372af6fb907d2ba9d58fa`. Extracted actual shield module with direct actor fixtures: RED 3 failed → GREEN 3/3 (three bounded recipients, nonstacking, expiry/dead caster). Candidate HP120/ATK7, 10% recipient max HP, three seconds, eight-second cast period, original 280px range, independent contact base 3. Arena-wide three-recipient cap and deterministic actor order are conservative provisional choices. Replaces that variant's summons, never stacks with EL03 on the same recipient. One existing Canvas warning and one visible-only ring per live link; bounded shield array, expiry compaction, no added renderer. Runtime and renderer Vitest added, full CI, art/audio, catalog and real-device validation remain pending.


## E01 isolated flank dash and warning parity

Base `3eeee69f08f0b0b2b57db2778b8a9b4a028b4d84`. Actual extracted telegraph and attack branch: RED 3 failed → GREEN 3/3 (reachable endpoint, bounded long frame, wall rejection). Candidate HP82/ATK18, existing flank/0.55s warning/300px-s speed/0.34s dash and 0.85s recovery, independent contact base 7. Locks reachable endpoint rather than overpromising range, rejects obstructed movement or hit, uses original warning and release renderer. Shared explicit D2-only candidate table; no art, audio, random admission or paired balance claim. Full runtime/render CI pending.


## Explicit seeded variant screening

Base `97195b3745f7982d8e72005c7d721b10338058d1`. Existing extracted spawn bridge RED 1 failed / 2 passed → GREEN 3/3 for explicit D2 replacement, D1 parity and elite exclusion. Actual pure resolver (annotations removed) verified all five identities, zero/full shares, 1,000 deterministic draws per base at 25% (observed 256/1000), invalid seeds. `createEngine({ screeningDifficulty: 'd2', screeningVariantShare: ... })` is restricted by existing isolated DEV Hall guard, no new public selector or persistent save changes. No global RNG draw, actor-cap or threat-budget increase; accepted nextId keys replacement and denied spawns do not advance it. Default undefined/zero keeps all previous play. Added Vitest and actual bridge guard regressions; full CI and art/paired acceptance pending.


## Original E01–E10 warning/release sound palette

Base `ef9999191ff54ff54bd9a637eef4190004b30e1c`. Missing palette RED (no variant cue path), actual generated tone-table function checks GREEN 3/3 (20 distinct finite bounded phrases, unknown silent). Two dedicated shared SFX keys use the existing volume, rate and voice budget; only explicit candidate actors emit them on the real simulation warning/release callbacks. E07/E08 release at the armed zone burst, not the earlier cast. Paused and cancelled attacks do not release; no music ownership change, second context, new audio file, loop or dependency. Added Vitest palette, FakeAudioContext and bridge regressions before wiring. Full CI and actual audible mixing/device QA pending; these are short original synthesized motifs rather than recorded orchestral/Foley assets.


## Audio compatibility regression follow-up
Full CI RED on 1fa97937da17e905c38263532199d9f30b9f8916: legacy exact cooldown fixture omitted new explicit ES5 keys; dynamic variant routes have intentionally empty static fallback table. Preserved exact legacy fixture, explicitly assert extension cooldown values and all ten warning/release phrases per dynamic key while retaining nonempty static tone assertion for every other cue. Isolated check executed against actual cooldown table: prior fixture fails, updated exact partition passes. No production sound values changed. Exact-head full CI pending.


## Distinct variant death sound
Base bea500e14c8b6d4b53408f66a072471248aa13ca. Test-first expanded phrase contract and added actual bridge kill idempotency regression. Actual extracted palette RED 20/30 distinct → GREEN 30/30, finite bounded 3-tone phrases. Uses real reward callback closure and replaces ordinary kill cue for candidate variants, never layers both, preserves legacy XP/kill/elite bookkeeping. Shared cooldown and audio bus, no extra dependencies. Full exact-head CI pending.

## Batch 05 evolved faction art — isolated D2 review

Base `6303b9419b04e901a18d7bab54b14deac9296977`. Reuse five existing authored WebP candidate strips and their runtime binding from batch `60c007dd5feaceee1fd56c1855ea0042de66797b`. The original PNGs and contact sheet remain on the batch branch; the Stage 03 diff adds no duplicate source images. The [manifest](../../../../src/assets/es5/batch-05/manifest.json) records both SHA-256s, sizes, six cell rectangles, draw anchors and measured alpha bounds. Decoded WebP and PNG alpha matched byte-for-byte; RGB matched at alpha ≥128. All 30 cells had a distinct, inset alpha ≥128 silhouette; decoded resolution is 3× the runtime draw size, not proof of original generation resolution. Candidate status remains QA_PENDING.

- RED: the built release failed the new exclusion check at the eager batch importer; the focused renderer suite failed 1/44 because a structurally valid 96 px variant strip replaced the 3× art path. GREEN: targeted renderer, faction runtime + bridge, spawning and balance suites passed 164/164. Vite build and release checks pass with default settings and with `VITE_ES2_UNLOCKED=1`: no batch WebP or review-query marker in the production output.
- The separate lazy asset loader runs only on an unlocked Vite DEV screening run. Base/master art remains the fallback until a variant WebP has exact dimensions. The existing Canvas consumer owns drawing, sprites remain separate from hitbox and warning geometry, and normal D2 behavior is unchanged unless the candidate share is explicitly enabled.
- Real headless Chromium DEV lobby, keyboard Start → Battle Scene, 1280×800 / DPR 1: five candidate WebP requests, and observed Canvas source cells for Phantom Hunter, Abyss Priest, Night Sniper and Corruption Apostle at their intended game sizes. This particular early-run screenshot did not show Spellguard. Full motion, physical-device / performance, audio and art acceptance, paired balance and release CI remain separate.
