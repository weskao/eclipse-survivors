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
