# Stage 07 evidence

Base c54928f0133c328ae66fbbe3a2d174ac397f5130 Stage 04 candidate, not accepted. Ruling: implement only three stat oaths as isolated candidates; D3–D5 numbers and cap per design spec, config owner difficulties (same modifier lifecycle). Explicit API validates unlocked tier and rejects Quick/unknown/duplicate/no-op oaths; ordinary D0–D2 selector unchanged. Combined modifiers use additive mode + tier + effective oath, clamp and freeze; eligible reward candidate not connected to wallet. RED missing function, GREEN 11/11 isolated actual function; real spawn Vitest authored, CI pending. Not implemented B03/B04, remaining oath mechanics, unlocks, public UI, settlement or art. No release activation.

## A05 — Barren Land (candidate only)

Base `9036f49ca735e6a613f6f43e9cc714205f61025e`. Adds the specified two-point healing oath to the isolated mastery snapshot, with its provisional 0.80 multiplier in `difficulties.json`. Ruling: apply after the existing relic-adjusted per-heal cap, before missing-HP clamp, to prevent capped lifesteal bypass; no changes to damage or blood costs, public selection or wallet. Local Node 22 isolated copies of the two actual functions with Standard-mode/config/state fixtures: 7 cases, RED 5 failed (unsupported oath and ignored healing factor), GREEN 7 passed. This is not the locked Node 24/pnpm Vitest suite. Added real-state Vitest and balance validation; full CI, paired balance screening, artwork/UI, physical QA and release gates remain open. No public activation.

## A06 — Broken Pact (isolated candidate)

Base `507f831bfaa12334de6638f3bff7cb88fb3eabca`. A06 has two candidate points and withholds one ordinary chest reroll from the existing combined relic/Hall availability, floor zero. Ruling: the withheld unit stays available for special-tier chests when the underlying relic budget permits; no permanent Hall ownership or wallet mutation. Display and action share the same availability function; existing spend order and failed-roll behavior are retained. Local Node 22.16.0 `node --experimental-strip-types --test`: extracted actual resolver plus inventory/action functions with minimal config/state/Hall/catalog fixtures, RED resolver 2/3 failed (unsupported oath), runtime 2/5 failed (unreduced budget); GREEN 8/8. Real relic runtime Vitest and balance assertions added; locked full suite and paired screening pending. No public activation or settlement.

## A04 — Blood Moon Horde (isolated candidate)

Base `d4e5cd02d8c4a223ff237e97f7299bf20f0edef7` full verification run #46494484300 succeeded (2891 passed / 29 skipped). Ruling: replace the recurring swarm-rush assault cohort with the existing elite-invasion composition, preserving original pulse count/cadence, recovery and shared placement/cap; both legacy and faction paths use the replacement. No additional wave scheduler, no numeric actor tuning, reject Boss Rush and Chaos Arena for this oath, two provisional points from spec. Local Node 22.16.0 extracted real tickSpawning and resolver with schedule/spawn/faction/config fixtures: RED 4 failed / 2 passed; GREEN 6/6 passed. Actual game-state Vitest added; CI and paired screening pending. Public wave label/selection and wallet acceptance remain open.

## A11 Chaos Gate (isolated candidate)

A04 parent e160880 passed full #46496746900. A11 three provisional oath points; compatible Standard, Endless, Challenge only, reject objective-mode overlap until tested. At an accepted ordinary world-event pulse, attempt at most one extra challenge-capable distinct marker per run, only when capacity and no pending objective permit; reuse existing placement, marker budget and choice/receipt owner. Failed placement is retryable on a later normal pulse, reset clears the extra marker allowance, scene change does not renew it. No extra timer, auto reward or permanent wallet change. Actual source spawn and scheduler-tail extracted into JS isolate with real event settings and deterministic fixture event definitions: RED 2 failed/3 passed, GREEN 5/5. Full director and live-state Vitest plus balance assertions added; native game CI pending. Reward points are candidate only; actual pressure and no-effect cases need paired acceptance.

## Verified A01–06 and A11 candidates at b951987

Full verification #46562974636 succeeded: verify 142354847314 (287 files, 2898 Vitest passed, 29 skipped, typecheck/build/check-release) and Hall succeeded. Mark the existing stat resolver, A05 and A11 isolated implementation subtasks; A04 and A06 previously checked. No claim of paired fairness, A07–10/A12, mythic combat, UI, actual rewards or physical device acceptance. This documentation-only follow-up changes no runtime or workflow.

## Stage 07 Hall CI portability

At `3e2d2e2d89e07c2cce5d39f30e0a56f2b952f0a4`, #46575429623 verify succeeded (142396599081), but Linux WebKit portrait-390 page crashed in Hall image assertion at line 156 (142396598699). Controls and contact browser checks passed; no conclusion about the WPE native crash cause. Initially requested failed-job-only retry. Port the exact Hall workflow transformation from Stage 02 dce2499b (full #46575917945 green), preserve Stage 07 triggers, verify job, all fourteen original Hall engine/viewport checks, gameplay and contact checks; no assertion, timeout or game-code change. Node 22.16.0: original unsharded enumeration isolated RED 2 failed / 1 passed; GREEN 3/3 with exact tested selector and test blobs 713d991d487d4602e887d2761b98a8200ccd46d5 / a52f4599a46cbca6cc3f37a2f6d947d191cc066d. Port commit `8a7b48f600532d571099ccb05daa4bbcce0fe347`: ES4 skill ecosystem verification #46577165262 queued/pending; CI #46577165258 completed/success. Native browser result must be independently verified at current HEAD; do not equate portability with Linux WPE remediation or physical device QA. Documentation-only follow-up.

## Native Hall matrix verification at 1304037e

General CI #46577484644 and ecosystem #46577484549 succeeded at `1304037e2d26d58923b97616fdfda4057f773a25`; all six jobs passed (hall-browser (webkit-portrait, macos-15) 142403632139; hall-browser (webkit-landscape, macos-15) 142403632395; verify 142403632460; hall-browser (gameplay, ubuntu-24.04) 142403632483; hall-browser (chromium, ubuntu-24.04) 142403632559; hall-browser (webkit-large, macos-15) 142403632600). Mark only native portability verification; WPE-specific crash root cause, actual mythic gameplay, oath fairness and physical-device gates remain open. Documentation-only follow-up, no runtime or workflow change; its new HEAD is independently verified by CI.

## Exact-head four-boss isolated overflow verification

At f41f1fdfe9a05382cd8d7667d1abcd95bd50edde, ecosystem #46581615738, verify 142417308131: 287 files, 2898 Vitest passed, 29 skipped; typecheck/build/release checks and all five browser/gameplay shards succeeded. controller.test.ts (64 tests) includes isolated ordered phase and lethal overflow describe blocks. Check only the isolated overflow contract, not live mythic forms or boss encounter activation. Remaining combat integration, fairness, assets and physical-device/release gates stay open. Documentation-only follow-up.

## A08 Eternal Hunter candidate planned pursuit share

Base 84e2944a25c7312b2e46e22a34f71dacab1118b6. Two-point candidate in standard/endless/challenge only; existing shadow-assassin/phantom identities represent pursuit candidates until unique variants are accepted. One replacement per ten planned pulses (10 percentage points on complete compatible stable roster periods); only rosters dividing the period, cap resulting planned share at 50%, never lower already-authored rosters above cap. Preserve original spawn count, cadence, RNG consumption, positions, other modifiers, opening, cap and recovery. Existing sequence drives selection, no extra scheduler or per-frame work. Actual accepted share may differ with interrupted/mixed rosters and rejected positions; paired measurements and final variant/reward acceptance remain open. Local Node v22.16.0 --experimental-strip-types --test: old roster index selector adapter RED 2 assertion failures / 2 passes; new exact selection body with real rule fixture GREEN 4/4. Actual live pulse, resolver and balance tests added. No public activation. Candidate compatible modes, pursuit identities and substitution policy are provisional.

## Exact-head candidate verification

At d38824dd08b61db201ccd7fb0bb6897216b01699, ecosystem #46596469688 verify 142466717095: 287 Vitest files, 2902 passed / 29 skipped, typecheck/build/release check and all five Hall/gameplay jobs succeeded. spawn.test.ts 27/27, es5-mastery-oaths.test.ts 7/7, balance.test.ts 13/13. Nominal share only, accepted-spawn share and fairness not established. Mark only this isolated subtask; actual content, paired balance, physical devices and release gates stay open. Documentation-only follow-up.

## Explicit mastery base-health screening candidate

Base 8afebbcf776eb5ff545541cca8f621b9554470a9; original controller blob c01d3a30c2eada1bfedee382987a0b6c7c1682c2. B01 3100, B02 3300 at D3–5 and B03 4000, B04 3600 at D4–5 from the existing design spec, centralized in bosses.json. Replace base before existing combined multiplier once. An explicit controller screening option is required; reject absent/lower/incompatible/mismatched mode snapshot, not a silent ordinary spawn. No change to ordinary controller, identity, attacks or public mode. Local Node 22.16.0 --experimental-strip-types --test with extracted actual spawn HP calculation and minimal configuration/mode fixtures: RED 4 failed / 1 passed → GREEN 5/5. Actual controller integration regressions added; full CI pending. Candidate numerical balance, real distinct attacks/art/cues and release gates remain open. The option alone does not represent a mythic form.


## Boss zone lifetime boundary

Base 00d57ca1cf6d37a78cbebd883b84a0e71546b6ae; original controller blob b0f6dedcbbb8f1feb79c25c0a158a5ef4aff93ef. Port the Stage 01 0a498c3a exact shared hazard-function fix and real Darkness Field controller regression without changing stage-specific mechanics. Local extracted actual function with strike fixture: RED 2 failed / 3 passed → GREEN 5/5. Strictly pre-expiry scheduled pulses only, including valid terminal pulses; preserve cadence and one pulse per tick. Actual integrated Vitest and full CI pending; no balance or release acceptance.


## Live isolated mastery screening entry

Port Stage 04 0575c84f engine, store and UI blobs only where exact original blobs match Stage 07. Parent c88d26c8 verify 142777590142 passed 2914 tests/29 skipped, controller 73/73, but browser large shard was cancelled. Local Node 22.16.0 test-first host eligibility helper with config/resolver fixtures RED 3 failed → GREEN 3/3. Actual Stage 07 Vitest tests cover compatible tier/boss, unsupported oath, fixed Standard live encounter with selected D4 Titan and Barren Land, single health scaling and zero settlement. Explicit unlocked Hall DEV only via engine request or VITE_ES5_MASTERY_TIER/BOSS/OATHS. Existing boss forms only; no claim of new mythic attacks, art, audio, balance or production approval. Full CI pending.


## Distinct mastery candidate patterns and elemental attack audio

Port source-verified AT03 geometry (Node RED 4 failed → GREEN 4/4, exact blob 2e0286ac, actual Stage 09 Vitest 4/4 at 5376ac0) and original PCM generator (Node RED 5 failed → GREEN 5/5, exact blob 645ca3aa; strict TS passed). Existing audio files had byte-identical pre-port ancestors. Actual Stage 07 controller regressions written first. Explicit mastery host only: B01–B04 use distinct phase warning geometry and matching original warning/release audio; no new health coefficient, preserve existing mastery base, tier caps, sequential phase rules and oath semantics. Ordinary attack banks and original boss tests unchanged. New named final mythic mechanics and original form-specific art remain unapproved; not a final ES5 art/attack/physical-device acceptance or public release. Current full CI pending.


## Original phase-specific mastery music
Base 207213618f58136b8e952fb474a0e0be18307a36. Port six exact Abyss/Frost motifs from Stage04 b69bccbfd9e77dc2acb925e8190e0d17ff2560cd and author Infernal/Seraph P1/P2/P3. Actual theme table RED 12 missing → GREEN 12/12 supported phase selection; all 20 distinct opening phrases checked. Explicit isolated mastery only, ordinary sampled boss track/warning unchanged. Shared scheduler crossfade on actual phase change, no extra audio context/timer, fallback preserved when adapter unavailable/fails. Actual score Vitest added; exact-head CI, audible mixing and physical QA pending.

## A07 Soul Sanctum / A10 Eclipse Corruption candidates (2026-12-02)

Base c59b64e719eea0d043e8fc85cbf64d31e80f1642. Isolated Standard only, mutually exclusive, 2/3 candidate points, no stat changes or account reward. Reuse actual simulation clock and damageHero/runModifiers. A07 alternates safe-center ring and circle; A10 ring; fixed geometry and a single release, expired warnings discarded, clear on scene/reset/menu/result and suppress during active boss encounters. Shared Canvas warning geometry, viewport culling, reduced motion/flashing static outline and existing finite scene/boss warning cues. No extra actor scans, timers, listeners or dependencies. Candidate values in difficulties.json (A07: radius 110/inner 58, period 14s, damage 10; A10: radius 140/inner 72, period 12s, damage 12; both warn 1.8s, first delay 8s, visual .4s). No existing value changed. Escape routes around real terrain, audio mix, combined pressure and owner balance approval remain pending. Actual extracted resolver with real difficulty JSON and Standard fixture RED 2 failed/1 passed → GREEN 3/3; isolated actual new scheduler with minimal damage/clock adapter GREEN 3/3 (new module has no baseline implementation); real Vitest cases included, full CI pending. No compound TODO/release gate claimed.


### Circle escape guard

Base 64423b1ecd043f3a75c31f89b19dd78ec1d97f9a. Test-first extracted actual scheduler with controlled current speed and terrain adapters: RED blocked/slow circles both inflicted 12 damage → GREEN both retain safe central pocket (0 damage), open terrain still has full circle. The live rule checks current speed and up to eight deterministic existing terrain/approach queries only when creating an A07 circle, otherwise uses ring. Existing terrain caches remain bounded. This guards static geometry/current speed, not a guarantee against subsequent crowd or slow effects; human balance remains pending. Vitest added for slow hero; fix test optional-difficulty type assertions. Full CI pending.
