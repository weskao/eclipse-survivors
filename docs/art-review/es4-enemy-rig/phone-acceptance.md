# ES4 enemy rig: physical-phone acceptance

**Status for this approval (2026-12-11): accepted by owner waiver; not run.**
Wes4 waived the manual handset acceptance checks for the 20 approved
[monster assets](acceptance.md). Do not schedule or request these tests for
this approval. No iOS Safari or Android Chrome measurements or visual results
were recorded. This guide is retained only for future optional measurements;
if used, test the recorded commit on real devices. Browser emulation does not
count as handset evidence.

1. Check out `feature/es4-adventurer-hall-skill-ecosystem` and record `git rev-parse HEAD`.
   Connect the phone and dev computer to the same trusted Wi-Fi, then run
   `make phone-rig` (or `make phone-rig PORT=5174` if the default port is busy).
2. On the phone, open Vite's **Network** URL. Do not use `localhost` on the phone.
   Start a normal Battle at that URL for the baseline. Use the same URL with
   `?es4HeroRigQa=1` for the candidate. Both use disposable progression. Do not
   sign in, expose the server publicly, or use a production save.
3. For both URLs, record the same hero, arena and wave ranges. Compare portrait
   and landscape with reduced motion off; repeat a candidate run with reduced
   motion on. Use comparable browser-bar, power and temperature conditions.
   Make a cold run and a repeat run, each including movement, hits, attacks,
   defeat and returning to the lobby. Keep the Boss QA panel closed.
4. In the Monster Catalog, check character identity, scroll access to skill art,
   first animated load, and the static path with reduced motion on. Review art at
   the normal game scale, not only in an enlarged contact sheet. For each of
   the 15 rows in the [acceptance ledger](acceptance.md), attach actual game
   clips for movement, receiving a hit, each attack/wind-up and defeat, or
   mark the missing actions as pending. Note foot drift, pose snaps, face or
   costume changes, cropped frames, duplicate bodies, and any missing visuals.
5. Capture matched baseline/candidate Battle traces with Safari Web Inspector
   or Chrome DevTools remote inspection where available. Record sample duration,
   median and p95 frame interval, long stalls after entering Battle/encountering
   a new actor, and repetition after exiting/re-entering. Keep a trace file if
   available. Mark unmeasured fields as **not measured**; do not infer GPU
   memory from Canvas timings. Record visual defects, crashes, or sustained
   candidate-only regressions as blockers for review, not passes.

## Quick first pair without a debugger

1. On the physical phone, use the Network URL from `make phone-rig`. Append
   `?es4PhonePerfQa=1` for baseline and
   `?es4HeroRigQa=1&es4PhonePerfQa=1` for candidate.
2. Use the same hero, game mode, arena and orientation. The sampler starts
   automatically when Battle starts. Stay in the foreground for at least
   20 seconds without pausing, changing orientation, opening a panel, recording
   the screen, or changing tabs. If a level choice interrupts, finish it and
   play another 20 seconds; the interrupted segment is discarded. If the
   viewport changes, pause and resume or start a fresh Battle to record again.
3. Return to the lobby with the in-game Home button and confirm. Tap **Download JSON**
   before pressing Done or reloading. The filename identifies baseline, rig, or
   the Pixi off/on run. If the browser cannot save the file, copy the **entire**
   visible report instead. Repeat on the other URL; send both reports with the
   exact commit, phone model, OS and browser. Check that
   the reported start times in Battle are close. Use separate
   video runs for the actual visual review.

To check the pairing before reviewing the numbers, save the full reports as
`baseline.json` and `candidate.json` and run:

```sh
node scripts/es4-phone-perf-compare.mjs baseline.json candidate.json
```

A valid A/B pair is the **rig timing evidence**. C is optional for the separate
[Pixi weather check](pixi-scene-preview.md); a missing or rejected C does not
invalidate A/B. To collect both comparisons on the same phone, use the same
Network URL and add these queries:

| Run | Query |
|---|---|
| A: baseline, Pixi off | `?es4PhonePerfQa=1&es4PixiPerfQa=1` |
| B: rig, Pixi off | `?es4HeroRigQa=1&es4PhonePerfQa=1&es4PixiPerfQa=1` |
| C: rig, Pixi on | `?es4HeroRigQa=1&es4PhonePerfQa=1&es4PixiPerfQa=1&es4PixiSceneQa=1` |

**Check A → B on each handset before recording C.** Ordinary Battle can roll
different opening enemies even with identical menu choices. Save the full A and B
exports as `a.json` and `b.json`, then run:

```sh
node scripts/es4-phone-perf-compare.mjs a.json b.json
```

If the pair fails, inspect `onlyBaseline`, `onlyCandidate`, and the Battle-time
endpoints when present. Check the settings and repeat only the affected run if
the other report is usable. Keep a copy of the B report from the accepted pair;
use that same file for the next comparison after recording C as `c.json`:

```sh
node scripts/es4-phone-perf-compare.mjs b.json c.json
```

A → B checks the **full DEV rig switch**; B → C checks Pixi under the same rig
settings. Even when B and C show the same sources, the proportion of native to
original draws can differ, so their encounter workload still needs manual review.
With the default DEV launch, A can draw
ordinary hero Canvas art, while B and C can use the hero skeleton alongside
the enemy and boss rigs. The reports record hero identity and submitted enemy
art, not which hero body renderer actually drew. Do not attribute the A → B
timing difference to enemy art alone. Both modes are DEV, not production.

A → B requires verified Pixi-off counters and matching backing size and biome
in both files, plus a matching original-to-native enemy draw. The two simpler
URLs above measure the same full DEV rig switch without the additional Pixi
counters.

If optional C is rejected, check `pixiComparison` before recording again:

| `pixiPasses` / `canvasFallbacks` | What to check |
|---|---|
| 0 / 0 | No Pixi or fallback submission was counted. Confirm the C query and effective in-game settings. Reduced Motion and Low graphics (including Auto resolving to Low) can intentionally skip this weather pass. Keep those results as settings/fallback checks, not Pixi timing. |
| 0 / positive | The renderer attempted the scene but drew Canvas fallback only. Check actual `backingSize`, WebGL availability or loss, and renderer initialization before repeating. Raw phone DPR is not backing size. |
| positive / positive | Keep the mixed result. If measuring steady Pixi separately, return to the lobby and try a warm C in the same tab without reloading. Reuse B only if the workload and settings still match. |

Positive deltas mean longer callback intervals or more gaps in the candidate.
`nativePaired` lists only kinds submitted as original in the baseline and native
in the candidate. If either run drew kinds that the other never drew,
A → B reports `mismatched-enemy-coverage` and exits nonzero. Use
`onlyBaseline` and `onlyCandidate` to choose what to reproduce; timing
and shared coverage remain visible for diagnosis.
The same command accepts Pixi off/on reports with matching backing size and
biome; if the on run also used Canvas fallback, it says `mixed-renderer` rather
than treating it as an all-Pixi timing result. For Pixi, `sourceMismatches`
lists each kind with a different observed source set (native, original, both,
or absent). A `mismatched-art` result still includes timing deltas for diagnosis,
but those differences cannot be attributed to Pixi alone. If neither run drew
living enemies, `no-battle-coverage` preserves the timings for diagnosis but
does not accept the pair; repeat with at least one common kind actually drawn.
These statuses exit nonzero and keep coverage diagnostics. Both comparisons
also report the Battle-time endpoints and elapsed Battle seconds: a difference
over one second in end time or Battle span is `mismatched-battle-span`, even
when 20 wall seconds elapsed in both profiles. An older report without the
end time is `battle-span-unmeasured`. If either Battle clock did not advance,
the result is `battle-clock-stalled` even when both elapsed wall times match.
These statuses preserve timing deltas but exit nonzero; they do not confirm
matching Battle workload. No additional runs are
needed to record this field with the current three-URL procedure. The rig
comparison intentionally allows original-to-native draws. Even `comparable`
does not establish matching draw counts, performance or art approval: manually
confirm the same handset, browser, arena, settings and encounter conditions.
The command works on local JSON only.

The report counts requestAnimationFrame callback intervals, including the median,
95th percentile, maximum, and gaps longer than 50 ms. Battle seconds are read at the same first and last callbacks. The sampler cannot measure an earlier Battle-entry hitch. Neither URL represents
production. `mode` reports which URL was requested, not which assets drew.

`livingArtSubmitted` lists kinds whose living body draw reached Canvas with
overlapping viewport bounds during the sample: `native` means candidate living
art; `original` includes the normal or fallback source, even if animated by the
rig. A kind can appear in both while decoding. An empty list is not coverage.
Only compare workloads the reports actually observed; a quiet opening does not
cover later heavyweight enemies. This is draw submission evidence, not pixel
visibility, GPU telemetry, engine FPS, memory or power.
No measurement runs unless the QA query is present. The report stays on the
device and is discarded when dismissed or reloaded.

| Commit | Phone / OS / browser | Mode / orientation / motion | Enemy / actions | Baseline → candidate timings | Outcome and evidence |
|---|---|---|---|---|---|
| | | | | | |

Stop the LAN server with Ctrl+C. For a future measurement, attach the device
results to the exact serving revision. For the December 11 approval, do not
fill the empty result table with assumed passes or use it as a release gate.
