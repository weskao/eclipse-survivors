# Stage 05 evidence

Base 2f6d6c69eb21d489cd5fe7af27dd4bac181764c3 Stage 03 candidate (not release accepted). EN05–08 candidate extends existing D2 assault composition to eight rosters with already-authored faction identities; one real existing spawn pulse, no extra actor or scheduler. Numeric owner enemies.advancedEncounterRosters; no numeric attack change. Actual extracted factionPulse with real config RED 9/18 failed → GREEN 18/18; full Vitest/CI pending. New variants, affixes, full threat budget, arts and QA not complete; D3+ and public release absent.

Inherited D2 shared threat budget from Stage 03 commit 78033c3; eight rosters retained, no duplicate scheduler. Full verification and balance acceptance pending.

## Hall CI portability remediation

Latest pre-change HEAD c012cc7, run #46478680934 attempt 4: verify passed, Hall WebKit desktop page crashed (job 142116080992). The same Hall assertions and native macOS WebKit matrix passed all six jobs on Stage 11 0abd2ed, run #46498212917 attempt 2. Port only the tested Hall workflow tail, exact matrix selector/test, and minimal script transform (byte-equal to tested Stage 11 script); preserve Stage 05 branch triggers, verify job, package tests, Linux gameplay/contact checks, all 14 Hall viewports and assertions. No timeout increase or suppressed failure. Existing WPE-specific crash remains unroot-caused; macOS is the native WebKit validation environment. Full Stage 05 exact-head verification pending.

## Verified candidate implementation at 396bb61

Full CI #46562528721 succeeded: verify 142353339674 (286 Vitest files, 2879 tests passed, 29 skipped, typecheck/build/release checks), all five browser/gameplay jobs passed. Check the existing-identity EN05–08 candidate and Hall portability subtasks only. Threat budget paired pressure acceptance, new enemy/elite identities, authored assets and release gates remain open. This documentation follow-up changes no runtime or workflow.

## EL05 Swift candidate

Parent 5b6c6fd full #46563429784 succeeded. Ruling: isolated D2 existing Swift elite roll replaces old continuous +45% movement and shortened tell with the proposed +10% approach speed for the final 2s of each 8s cycle. The same runtime/renderer windup helper preserves legacy timing outside the candidate and retains original warning duration for candidate. No new actors, random rolls, attacks or reward changes; no change to ordinary actors, other affixes or D1. Test-first JS isolate with exact movement/telegraph bodies, actual advanceRunClock and tick phase slice: RED 3 failed / 2 passed; GREEN 5/5. Actual actor, bridge and balance Vitest tests added. Candidate-specific art/cue, paired pressure measurement, full exact CI and public acceptance remain open.

## Exact-head spawn and browser verification

At 61de9b5d2c903f88b392808ab74c272e5ce6c2d3, ecosystem #46575295199, verify 142396151164: 286 files, 2883 Vitest passed, 29 skipped; typecheck/build/release checks and six browser/verify jobs succeeded. The actual spawn test file contains shared accepted-spawn budget and rejected-placement regression tests, all passed. All eight candidate rosters also tested. Paired balance acceptance, unique monster/affix art and actual release scope remain open; no change to gameplay or workflow in this documentation follow-up.

## Swift exact-head verification and EL08 isolated Revenge

At aec538777646b1f5e007b342c9240027af6b5898, ecosystem #46587962730 passed all six jobs, verify 142438401071: runtime 28/28, integration 19/19, balance 14/14, 286 files / 2883 passed / 29 skipped; typecheck/build/release checks passed. Mark only the isolated EL05 candidate.
EL08: use a provisional one-second warning per arena-hazard design minimum, existing explosive radius 75 and actor attack damage (no status or persistent damage). Select only explicit D2 berserker/crystal-sentinel spawns, no change to random pool. Shared death reward path creates at most one bounded zone; the existing zone renderer shows the warning and hit uses existing range and LOS owner. At first crossing consume zone even if missed, blocked, invulnerable or a large dt crosses the deadline; do not hit other actors, spawn recursive effects or alter legacy hazard behavior. Isolated actual old death/addZone/tickZones function bodies with minimal actor/catalog fixture and real advanceRunClock: Node 22 RED 2 failed / 2 passed, GREEN 4/4. Actual runtime, bridge and balance tests added. Full CI and distinct art/cue, balance, live encounter and physical-device acceptance pending. Compatible kinds and the warning/radius are conservative candidate choices, not new approved live tuning.

## EL08 exact-head integrated verification

At 527869bfdee7061479b3484c6457a3ede136d015, general #46595050944 and ecosystem #46595050875 succeeded. Verify 142461955038: runtime 31/31, integration 20/20, balance 15/15, 286 files / 2888 Vitest passed / 29 skipped; typecheck/build/release and all five Hall/gameplay jobs succeeded. Mark only the isolated explicit Revenge candidate. Distinct cue, actual encounter integration, paired pressure, physical devices and release gates remain open. Documentation-only follow-up.

## EL06 isolated Erosion candidate

Base 1257a8193a3250a5c0d8420c099565449a8d1ee0. The authored spec supplies a 10% movement reduction for two seconds, nonstacking. Provisional compatible owner: dark-archer only, explicit D2, never chosen by legacy random affixes; preserve the original tell, trajectory and damage. Status is applied only through accepted projectile HP damage (not body contact), refreshes a single bounded slot, causes no extra DoT, and freeze clears it and prevents a queued slow. Reuse existing status lifecycle, fixed clock and step movement multiplier, no new per-actor scans. Local Node v22 --experimental-strip-types --test against extracted actual receiveDamage, tickStatuses and movement getter with minimal damage owner fixture: RED 3 failures / 1 pass, GREEN 4/4. Actual runtime projectile, bridge, pause/reset/immunity and balance Vitest added; full CI pending. Distinct presentation cue, paired pressure and actual host activation remain open; no new artwork or final tuning acceptance.

## EL07 isolated Quake candidate

Base 9267ad6832e8992193d28df9c31819e00f7556fd. Explicit D2 berserker candidate: use design-required 1s full windup, 90px provisional radial hit (ordinary radius 69), shared warning/hit geometry and existing single hit, same damage/recovery/approach range/LOS/actor caps; no additional control, attack or random-pool entry. Shared factionWindupSeconds already drives actual renderer pose; candidate radius also drives the release visual. Local Node v22.16.0 test-first actual prior windup body and inlined radius adapter: RED 2 failed / 1 passed; GREEN 3/3 with exact new helper bodies and actual berserker catalog values. Actual runtime, D2 bridge and Canvas warning regressions added. Full suite, paired pressure, dedicated art/audio and live enablement remain open. Candidate 90px is provisional, not final author approval. Prior Erosion browser rerun was still in progress when this work began.

## EL06 and EL07 isolated candidate verification

Erosion at 9267ad6832e8992193d28df9c31819e00f7556fd: ecosystem #46625771438 all six jobs succeeded, verify 142616041761: 286 files, 2894 passed, 29 skipped; enemy runtime 32/32, integration 24/24, balance 16/16. Quake at 65ef32f1509077164ed0c0d5b948fba386324380: general #46641240036 passed; ecosystem #46641240054 attempt 1 verify 142620632729 (286 files, 2898 passed, 29 skipped; typecheck/build/release passed), only portrait-320 Hall animation assertion failed (expected /hall-awaken/, got empty animationName, script line 128). Same-SHA rerun attempt 2 completed successfully, all six jobs success, portrait job 142630409046. No source or assertion changes in the retry; intermittent root cause remains unconfirmed. Mark only isolated EL06/EL07 implementation and integrated CI subtasks, consistent with previous EL05/EL08 candidate entries. Dedicated art/audio, paired acceptance, actual encounter activation, physical devices and release remain open.

## Hostile faction projectile final lifetime

Base f3404a31af1b66a1e519bcacdbc5496b02d059ed, original runtime blob 142c9213654205abdd3f64c47eceebd020674bc7. The old check tested remaining lifetime after subtracting dt, dropping the last physically traversed segment even if the projectile crossed a hero. Use the already-clamped positive travel interval for the swept collision; preserve LOS, damage/status, source, one-shot cleanup and no extension beyond lifetime. Local Node 22.16.0 --experimental-strip-types --test ran the extracted actual collision function and segment helper with minimal actor fixtures and the current erosion duration config fixture: RED 3 failed / 4 passed → GREEN 7/7. Actual runtime Vitest cases added; full CI pending. No balance coefficients changed. Increased real collision pressure from formerly missed terminal shots must be included in paired screening.


## Boss zone lifetime boundary

Base bfe017c5df521540a8702700f90e164c6c7cec64; original controller blob 3449c4289456397f0aa0b4bf4274daf0817587a0. Port the Stage 01 0a498c3a exact shared hazard-function fix and real Darkness Field controller regression without changing stage-specific mechanics. Local extracted actual function with strike fixture: RED 2 failed / 3 passed → GREEN 5/5. Strictly pre-expiry scheduled pulses only, including valid terminal pulses; preserve cadence and one pulse per tick. Actual integrated Vitest and full CI pending; no balance or release acceptance.

## Faction zone release-step warning boundary

Base `b166113f57c0c635897d22627673b5afa90db8f0`. Ordinary fire/poison zones previously aged during the same tick that released them, allowing an immediate hit on a long step. Extracted actual `tickZones` body (TypeScript annotations removed; hit callback fixture): RED 2 failed / 1 passed → GREEN 3/3, covering new warning/lifetime, existing damage, and mixed expired/new compaction. Added real runtime Vitest cases for both enemy identities and updated the scoped performance rule. Snapshot zone count before actor updates and retain in-place compaction; no new allocations, damage tuning or render work. Full Vitest, exact-head CI, paired pressure and player/device acceptance pending.


## E07 Molten Bomber isolated gameplay candidate

Base `b93c6034568bf9ba188530df25fa595af5617ad8`. Local actual spawn/release functions with exact faction JSON and zone callback fixture: RED 3 failed / 1 passed, GREEN 4/4; extracted single-burst and body-contact owners RED 2 failed → GREEN 2/2. Adds explicit candidate ID `molten-bomber`, candidate HP 52/ATK 16 (spec), existing Fire Imp radius/speed/range/windup, one stationary one-second 82px explosion with one ordinary hit, no burn DoT or affix combination. Explicit base contact 8 retains the original role contact damage rather than inheriting the attack increase. Candidate numbers, contact parity and geometry are provisional; no paired balance approval. The existing D2-only explicit bridge accepts the candidate, but normal/random spawns, public registry/discovery, art and actual selection remain unchanged. Real runtime/bridge/contact/config Vitest added; exact-head CI, separate authored assets/cue/dossier and paired pressure/player/device QA pending. Do not count E07 as complete or publish this candidate.


## E07 release motion feedback

Base `17783c8e764ec3ae0c683bb816165bcf45c086c3`. Real tickZones body with isolated callbacks: RED 3 failed / 1 passed → GREEN 4/4 (hit, evasion, wall, unrelated elite). One presentation-only callback at the existing single-burst expiry, independent of damage success; no additional per-frame effect pool, asset allocation, timer or renderer. Integration reuses the bounded 37-entry impact queue and existing 0.38s Canvas motion; existing zone owns the prior warning. No new camera shake, particle spam or collision change. Added actual runtime/bridge Vitest; exact-head CI, representative Canvas counts, real browser and device acceptance remain pending.


## E09/E10 isolated candidate mechanics and warnings

Base `6f05288b0848988b01c7204b67a15bc819ec2615`. Actual extracted spawn/windup/movement functions: RED 5 failed / 2 passed → GREEN 7/7. E09 HP150/ATK22, original low-health speed multiplier only after completing a visible 1s warning; no arm from short normal tell or cancellation. E10 HP190/ATK26, original 1.2s windup/2s recovery and exact 400px/34px beam capsule; candidate warning shows collision width with one stroke, restores context state, culls before drawing. Shared candidate table and independent base contact 10/12 preserve original roles. Isolated explicit D2 only; full runtime/bridge/render tests added, not locally executed. Dedicated art/cues, paired numbers, actual seeded replacement, real browser and device acceptance remain pending.


## E06/E08 isolated phase step and frost path

Base `fc19851fbabb213826c0803a26f537a3cfbadd06`. Extracted actual telegraph/release and zone-tick branches: RED 4 failed / 3 passed → GREEN 7/7. E06 HP58/ATK15, 0.65s visible locked step, max60px, stops48px from original aim, no phase immunity; blocked path stays put. E08 HP78/ATK12, locked 260px path, provisional 24px half-width, 1s complete warning, single ordinary hit and 15% slow capped at 2s; no multiplier stacking, freeze takes precedence. Shared zone cap and one visible Canvas capsule stroke, no new renderer/queue. Contact bases 6/4 preserve original roles. Actual runtime/bridge/telegraph Vitest added; complete suite, art/cues, catalog, seeded production admission and device validation pending. Geometry and phase step are provisional decisions.


## Explicit seeded variant screening

Base `77de97e100fc3de817caf63991b4f8a7623f02d4`. Existing extracted spawn bridge RED 1 failed / 2 passed → GREEN 3/3 for explicit D2 replacement, D1 parity and elite exclusion. Actual pure resolver (annotations removed) verified all five identities, zero/full shares, 1,000 deterministic draws per base at 25% (observed 256/1000), invalid seeds. `createEngine({ screeningDifficulty: 'd2', screeningVariantShare: ... })` is restricted by existing isolated DEV Hall guard, no new public selector or persistent save changes. No global RNG draw, actor-cap or threat-budget increase; accepted nextId keys replacement and denied spawns do not advance it. Default undefined/zero keeps all previous play. Added Vitest and actual bridge guard regressions; full CI and art/paired acceptance pending.


## Original variant audio
Port identical stable cue palette from Stage 03 1fa97937da17e905c38263532199d9f30b9f8916. Before implementation, no variant-specific tone routing. Isolated palette GREEN 3/3 on shared actual source; actual bridge and fake audio tests added, including delayed E07 release. No extra context/music track, rate limits shared. Full CI and audible QA pending.


## Audio compatibility regression follow-up
Exact-head full CI RED on 0c2e43bc76d34458386f53776cc848a0babd4f58. Preserve exact legacy cooldown fixture; explicitly assert new extension cooldowns and, where applicable, every dynamic variant phrase instead of requiring a static fallback. Isolated actual table check RED → GREEN; full suite rerun pending. No production cue values changed.


## Distinct variant death sound
Port exact tested shared palette from Stage03 5360e2b44657b3711b9a2254626fc36a0ccfee16 (isolated actual table 20/30 → 30/30 distinct bounded phrases). Added bridge Molten Bomber lethal/repeated-hit regression before wiring; candidate death replaces ordinary kill cue, preserving existing reward/counter paths. Extended exact cooldown fixture, no new dependencies or audio owner. Exact-head full CI pending.

## Native evolved battle art and isolated D2 review

Base `c0d3554691b5dae3d66ec8049d162074496207d5`. The existing Stage 05 engine already owned the five candidate identities and actual D2 behavior, but no real browser entry exposed that screening and the faction renderer ignored a separate evolved body. Reproduced in the real renderer test: the candidate actor drew the original Frost Wraith master despite a correctly sized evolved atlas. The route test also failed before the helper existed. The new direct DEV entry uses the existing isolated unlocked Hall; normal builds, disabled Hall, the cloud emulator, and an absent/invalid URL opt-in keep ordinary behavior. Reuse the original Canvas owner, canonical six-frame order, exact world size and foot anchor; an invalid image falls back to base art. No spawn, physics, stats, timing, payout, wallet, or public progression rule changed.

Generated native source sheets for Void Walker, Molten Bomber and Frost Weaver against their existing Battle Scene forms. Native 3× integer crops (456, 426, 498 px) preserved visible alpha, with no resampling. Verified the three decoded WebPs, source/encoded hashes, artwork within every cell and the project Polytool conversion. The remaining two IDs use the original fallback. The renderer/QA gate suite went GREEN (56 tests); full Node/Vitest suite also passed (297 files, 3,104 passed, 29 skipped). Both TypeScript projects, the production build with an intentionally enabled unlocked environment variable, and `check-release` passed. Production output does not contain the preview route or candidate WebPs.

In real desktop 1280×800 Chromium, Frost Weaver appeared after the ordinary D2 lobby/Start and reinforcement progression; at 22.01s the 2988×498 atlas drew native 498×498 cells at 166×166, with no page errors or document overflow. A separate fresh 390×844 touch/reduced-motion context rendered it at 21.66s, again 498→166, with real touch input and level-up choices. The fixture pins the director RNG at engine Start only; actors, time, warning, movement and Canvas were not mocked. Screenshots and draw logs were captured. This is a gameplay/render spot check, not all pose, video, full responsive matrix, audio, balance or physical-device acceptance. All three articles remain QA_PENDING.

The same desktop browser battle procedure also observed Void Walker at 18.05s (456×456→152×152 from a 2736×456 atlas) and Molten Bomber at 17.73s (426×426→142×142 from a 2556×426 atlas). Both used normal seeded reinforcements and their authored first two frames, with no page errors or overflow. This verifies all three new sheets reach the intended runtime consumers without changing their attack data or visual render owner.
