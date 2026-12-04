# Stage 11 — candidate unlock and invasion capacity

- Stage IV unlock depends on the committed Chapter III clear contract. No public selection or save schema change.
- Shared wave adapter now counts externally owned living actors and pending reservations before and after actual spawns. Test-first extracted active-count expression: RED 1/3, GREEN 3/3; actual adapter Vitest covers cap and retry.
- No numeric tuning. Actual invasion, Chapter IV map/mechanics, B06, art, final achievements, host integration and release gates remain open. Exact-head full CI pending.

## Hall CI process isolation

Original HEAD `ed40c794df3c1241d55af23fc520c334e28a53bf`, ES4 run #46478900587 attempt 3, job #142108317807: WebKit portrait-390 page crashed while waiting for the Hall element. Earlier attempts failed at different viewports. Candidate diagnostic/containment: separate Chromium, WebKit portrait, WebKit landscape, WebKit large, and gameplay on distinct GitHub runners; fail-fast false; unique evidence artifacts; unchanged 14 Hall viewport assertions and gameplay controls/result/contact coverage. No retry, timeout inflation, skipped viewport or changed game code. Local Node selection test RED 2 failed / 1 passed (baseline unconditional matrix), GREEN 3/3. Full actual browser validation and physical-device root cause remain pending; this does not establish a memory leak or a fix.

## Native WebKit platform comparison

Run #46493749683: verify, Chromium, WebKit portrait and gameplay passed; WebKit landscape and large crashed on separate Linux runners. At `5b60454`, run #46495023485 job #142117480283, kernel logs captured `WPEWebProcess ... trap invalid opcode ... libWPEWebKit-2.0.so.1.7.0`; after the crash 13 GiB RAM was available and /dev/shm was 1% used. This is a native process crash, not proof of JIT fault or absence of transient memory pressure. Ruling: retain Playwright 1.56.1 and all 14 Hall browser checks, run WebKit Hall shards on macos-15 (native WebKit) while Chromium and the full gameplay matrix stay on Linux. This changes test OS, not game behavior; Linux WPE-specific Hall stability is not thereby accepted. Compare results before applying elsewhere; no assertion, timeout, retry or coverage reduction in browser/viewport cases. Local Python YAML matrix test RED one failed, GREEN one passed, all five shard identities preserved. Real native browser CI pending; physical Apple device QA still required.

## Standard clear receipt guard

Carry the shared Chapter III unlock correction from Stage 10 `e0adc0d` into both chapter gates, with added Chapter IV regression. Identical actual shared function extracted in local Node 22 RED 4 failed / 2 passed → GREEN 6/6 for early, non-finite and mismatched mode; actual store-backed Vitest for both wrappers and exact CI pending. Finite duration comes from canonical Standard mode config; legacy modeId fallback preserved. No wallet, save schema or public launch change.

## Verified candidate acceptance at 0abd2ed

Full workflow #46498212917 attempt 2 succeeded: verify job 142351415089 (284 Vitest files, 2851 passed, 28 skipped; typecheck, build, release check successful), native macOS WebKit portrait, landscape and large shards, Linux Chromium Hall and Linux gameplay all successful. Mark only the chapter receipt guard and browser matrix subtasks checked; chapter mechanics, actual host integration, art, physical device acceptance and release gates remain open. Linux WPE-native crash root cause is not claimed fixed. Documentation-only follow-up does not change code or workflow; its own HEAD verification remains separate.

## Verified matching committed run reward

At 7bdd6f779011d25b9ee44f98e2b3267c744935ea, ecosystem #46655584422 passed all six jobs; verify: 284 Vitest files, 2852 passed, 28 skipped; chapter unlock tests 9/9. Exact matching reward ID/type required; zero-valued run reward remains valid. Mark only this guard, not the chapter host, artwork, combat or release gates. Documentation-only follow-up.


## Boss zone lifetime boundary

Base 671f07fab09bb1270cb4ca1dc4027ede72a2d368; original controller blob 2a9d94af2f0b68dc066a930bd74a97486ab4c918. Port the Stage 01 0a498c3a exact shared hazard-function fix and real Darkness Field controller regression without changing stage-specific mechanics. Local extracted actual function with strike fixture: RED 2 failed / 3 passed → GREEN 5/5. Strictly pre-expiry scheduled pulses only, including valid terminal pulses; preserve cadence and one pulse per tick. Actual integrated Vitest and full CI pending; no balance or release acceptance.


## Chapter original audio review
Base de4fac4d78c172fb30ed596db901da9101b369d6. Missing chapter score/cue entries RED 9 → actual table/finite phrase checks GREEN 9/9; all opening phrases distinct, including legacy. Four original chapter/Boss P1-P3 motifs and 5 original cue phrases. Added scheduler and tone-table Vitest, responsive local gesture-only review page `tests/es5/chapter-iv-audio/index.html`, one existing audio context, independent volumes, no account storage, cancel RAF/interrupt on hidden, dispose on pagehide. These authored audio candidates are listenable in the isolated preview; gameplay binding intentionally remains open until actual chapter/B05/B06 runtime and original art are implemented/approved. Full exact-head CI, audible mix and device QA pending.


## Audio compatibility regression follow-up
Full CI RED on 77438b55153238d7b8c39c4a2f232d4bfd9e2c90. Exact legacy cooldown fixture retained; explicitly assert new chapter cue cooldowns. Isolated actual table check RED → GREEN; full suite rerun pending. No production audio values changed.


## WLD05/WLD06 live isolated screening
Base fd56ebfb73211045c4b2de8a90def1f8dfeaa91a. New-only world.json candidate first warning 8s, period 10s, tell 1.8s, release visual .45s, outer 136px/inner 72px, corruption damage 16, 4 planned invaders at 320px, minimum 132px from hero at actual spawn, 36px marker/clearance. No legacy values changed. Alternating annulus corruption and mixed-faction warning points; actual damageHero/faction bridge own damage/admission/AI/rewards. Fixed seeded positions, no catch-up, no reserved invisible actors, admission rechecked at release. Canvas culls before bounded paths; reduced-motion static tell. Explicit DEV-only Standard `VITE_ES2_UNLOCKED=1 VITE_ES4_HALL=1 VITE_ES5_CHAPTER_IV=1 pnpm dev` host, no cloud wallet/settlement. Isolated actual scheduler checks GREEN 6/6 using damage/faction adapters, added full Vitest and engine test; exact-head CI/device/balance acceptance pending. Not a full new chapter map or B06, and not an official Chapter IV unlock bypass. Chapter III approval dependency remains open.


### 2026-12-02 — expired chapter hazard regression

Baseline: `13d2659a62dc69fe47ccb941ec799a0ec5922bba`. Test-first isolated execution of the fetched production chapter functions with real world JSON, minimal combat/faction doubles and the new assertions: RED expected 0, received 16; expected length 0, received 4; GREEN 2/2. Type annotations stripped only for isolation; full Vitest, typecheck, release build and actual browser checks are not claimed. New Vitest cases use existing real state/combat/faction setup. Expired warning/release windows now discard rather than produce invisible damage or spawns. No balance values changed; no added allocation, dependency or timer. Full CI pending; no TODO gate claimed.

### WLD06 offscreen warning visibility (isolated Chapter IV playtest)

Baseline `9bac3ca9eb90d3aee228fa181b1e180c2f6dfa67`. The world had a valid fixed invasion warning schedule but its Canvas renderer silently culled each spawn marker lying wholly outside the viewport. Narrow screens could lose all directional warning. Renderer RED at 320×640, 375×812, 640×320 and 812×375: 4 failed / 2 passed; the existing visible and released-marker controls passed. The existing world warning pass now draws one static, inset chevron instead of the culled marker per offscreen spawn during the warning, plus at most one existing localized invasion label. No after-release mark, second canvas, animated fallback, runtime asset, or camera-dependent simulation. Existing in-world marker unchanged. Per fully offscreen marker the additional work is one Canvas path and one fill; one label per group, one existing save/restore per hazard. At most the existing four warning locations are considered, with no new cache or per-actor state. This is a paint-operation bound, not GPU or device performance evidence.

GREEN: `vitest run --maxWorkers=1 src/game/content/chapters/eclipse-render.test.ts src/game/content/chapters/eclipse-world.test.ts src/game/engine.test.ts` → 3 files, 163 tests passed. The actual-engine tests retain the DEV isolation and Home cleanup guard. No numeric configuration, encounter admission, identity art, audio scheduler, wallet, release or acceptance state changed. Full exact-head CI and physical mobile/audio QA are not claimed. B06 remains pending its detailed attack specification and original humanoid rig/art integration.

## Controls browser handoff after settings (2026-12-03)

> Historical verification on the pre-merge ES5 checkout. Counts and browser outcomes below do not certify the ES4-integrated tree.

The published Stage 11 ecosystem gameplay job reached a visible and enabled Start button, but its WebKit tablet click timed out after scrolling. Two earlier faithful local runs did not reproduce the timeout. The controls harness now waits for the actual settings backdrop to leave and uses the native touch action in touch-marked viewports; desktop still clicks. Start must still transition to the genuine play state. If activation fails, the existing artifact directory captures the viewport, hit-test target, backdrop and screen state without retrying or replacing the original error. No CSS, control implementation, art, activation gate, or game rules changed.

The two added Node regressions initially failed before the helper existed; all four profile-runner/handoff regressions passed after. This does not establish that the original remote timeout was fixed; remote WebKit and publication acceptance remain open.

Five actual local Chromium profiles (320/402 portrait, 874 landscape, 768 tablet and 1440 desktop) completed real Start, handedness, simultaneous casting, reward hold/release and canvas movement. The local browser adapter selects the installed Chromium only; original WebKit in the workflow is unchanged.

Exact local verification: 3,070 Vitest tests passed (297 files, 28 skipped), 79 Node suite checks plus all four standalone profile/handoff checks, both type checks, production build and release artifact checks.

## Exact admission time for original encounter objectives (2026-12-03)

The original Monster Ambush can lose an otherwise valid guardian defeat if it occurs on the same fractional simulation tick as admission. Reconstructing the start by subtracting the duration moved that boundary slightly later. This records the original time without altering the deadline, enemy actors, art, future/old event handling, or reward. The ordinary-name regression independently reproduced zero instead of one before the fix. It also rejects earlier/late defeats and duplicate callbacks.

Actual desktop and 390×844 Reduced Motion Chromium used the original UI and combat to defeat three tagged ambushers in one update, then paid the original reward once. Controlled fixtures, not native hardware QA.

Exact local verification: 79 Node, 297 Vitest files (3071 passed, 28 skipped), both types, production build and release artifact checks passed. No GitHub or public release change.

## Original Phase 2 turn continuity (2026-12-03)

Port the existing Stage 10 upper-body turn blend, preserving original gait time, textures, authored attachment geometry, hitboxes and movement AI. A heading reversal retains the previous lean on the first real draw; it eases to the new lean over 100 milliseconds. A fresh vertical stride uses neutral lean. Both regressions failed independently in this stage before the port.

Actual desktop and 390×844 touch Chromium drew original eclipse-seraph Phase 2 through a real direction change: preceding positive lean, visible intermediate lean and settled negative lean. The fixture repositions the hero only and retains the real boss movement and renderer. No physical-device or release approval.

Exact full local verification: 79 Node checks, 297 Vitest files (3073 passed, 28 skipped), both type checks, production build and release artifact check passed.

## Preserve the battle pause through a complete dismissal gesture (2026-12-03)

The original battle dialog dismissed on pointer-down, letting a canceled gesture prematurely resume play. The backdrop now waits for an eligible primary gesture to end outside and the ensuing click. A release inside, canceled gesture, secondary input, or disabled dismissal does not close the dialog. Only the explicit backdrop surface permits native click synthesis through the existing touch guard; game surfaces and other controls keep their existing policy. Original character textures, rigs, visual style and game tuning are untouched.

Desktop mouse and 390-pixel portrait touch passed with Chromium native browser event sequences: the dialog stays up through a drag inward or touch cancellation and a complete backdrop gesture resumes the game without activating the underlying controls. This does not verify Safari or physical phones.

Three targeted regressions independently reproduced the old behavior; 92 focused cases then passed. Exact local verification: 79 Node, 298 Vitest files (3075 passed, 28 skipped), both type checks, production build and release artifact checks passed. No GitHub or public release change.
