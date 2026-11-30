# ES5 Stage 01 — development evidence

Owner authorization 2026-11-30: start isolated development before ES4 merges into develop. This supersedes only the development sequencing prerequisite, not G0 runtime, migration, wallet, art, device, CI, release or deployment checks.

## S01-00 — source and integration
- ES4 source: `0633a08f0f452c96a046d004f6f0ed68135c045b`.
- Develop source: `61b1b43ccc166b77d3e03d05bfce77bb2f77ffd0`.
- Two-parent Stage 01 merge: `4aa5dfd2300c45c21531542f7dcd62935d4f3b8b`.
- Remote compare confirms both pinned commits are ancestors of `21ce9dfc83086fa849da2bbd9e9dc28278398aac`. Only Stage 01 written; upstream refs not moved. Preserved ES4 purchase diagnostics and touch activation when applying develop Hall animation checks. Integration is not a completed release gate.
- Worktree status cannot be checked in the available execution environment; isolated GitHub ref used. No production wallet access, release, deploy, PR or force push.

## S01-01 — static balance inventory
Snapshot commit `21ce9dfc83086fa849da2bbd9e9dc28278398aac`. GitHub tree blob SHAs (Git object IDs, not SHA-256). Catalog count: 6 heroes, 9 modes, 5 legacy research nodes/25 ranks and 72 Hall nodes/264 ranks = 77/289. No combat measurement implied.

| Domain path | Blob SHA |
|---|---|
| `src/game/balance/bosses.json` | `494aa6e2a11dc50a899b8b65221229a658c81054` |
| `src/game/balance/combat.json` | `a9f0a96334ab947e9e1dd3921d8e9777c49707b9` |
| `src/game/balance/enemies.json` | `73f8c91964cdfb2f970318e8e6d0188de0b9d7b0` |
| `src/game/balance/events.json` | `71451336cc84892fe833ad260f2ef6e3ec657b2a` |
| `src/game/balance/evolutions.json` | `f78005ba535c3dbf25c4ea218c12768ebf97d057` |
| `src/game/balance/hall-effect-tuning.json` | `cea87d718df4e196beb07510e7fd26dbdcc29e90` |
| `src/game/balance/hall-talents.json` | `aa4be6380b2b83f7224df0b41ffaec62c5ad44f0` |
| `src/game/balance/heroes.json` | `1b05bff09b7993cf9f9b337f57f266e1766da387` |
| `src/game/balance/meta.json` | `06092532cd21030e7cc2b069fa1890556a909bc2` |
| `src/game/balance/modes.json` | `4591ae7db6651c5b2fd7a179cc1fc22328ddeff0` |
| `src/game/balance/progression.json` | `d8355f3352bc7148f65ff112c8c9ed81169d432d` |
| `src/game/balance/relics.json` | `a271753117eb74b525a39ab162b5dfa1c27637b5` |
| `src/game/balance/skills.json` | `9f088ed2a283110decaa4d27a394c49b76346d76` |
| `src/game/balance/weapons.json` | `07ea7f27c47207ee8a1d8ab2e6bf14dbcde964b9` |
| `src/game/balance/world.json` | `d10ec9e5a340bcbbced3fb58c9430151503195a3` |

## S01-02 — partial, offline scenario enumeration
Implementation commit: [21ce9dfc](https://github.com/weskao/eclipse-survivors/commit/21ce9dfc83086fa849da2bbd9e9dc28278398aac).
- Command: `node --test scripts/balance-simulation/matrix.test.mjs` (isolated Node 22 fixture harness, not full repository Node 24/pnpm/Vitest). RED: 3 failures, 0 passed; expected count 8100 and 810, missing invalid seed rejection. GREEN: 3 passed, 0 failed; `node --check scripts/balance-simulation/matrix.mjs` exit 0. Refactor unnecessary for this small implementation.
- 8,100 unique input tuples enumerated from fixture shape; no simulation executed. 810 inputs per seed. Endless modes use 900s. Input labels are not validated legal Hall fixtures yet. Existing engine, real RNG injection, policy decisions, telemetry, paired reporting and Vitest still pending.
- Package test command includes new Node tests. [CI for implementation SHA](https://github.com/weskao/eclipse-survivors/actions/runs/46298997203) pending at first observation; ordinary CI job is not evidence of full verification. Exact latest HEAD must be checked again.

## S01-02 — existing RNG validation (additional partial evidence)
Implementation: [b04b6bd9](https://github.com/weskao/eclipse-survivors/commit/b04b6bd9204cf0351ddf8a201d476f3e423385fb). Exact original math.ts blob 8c2eb732e797b83de65eca65daf480b0072ba05f verified before RED. Actual existing `seeded()` silently accepted NaN, Infinity, negative, fractional and out-of-uint32 inputs. Node 22 command `node --experimental-strip-types --test scripts/balance-simulation/seed.test.mjs`: RED 2 passed, 1 failed (missing RangeError); minimal validation and nonprobabilistic reset-test refactor. Combined `node --experimental-strip-types --test scripts/balance-simulation/matrix.test.mjs scripts/balance-simulation/seed.test.mjs`: GREEN 6 passed, 0 failed; syntax check exit 0. Remote math.ts blob ef909a9ac4bbaf0ad28c3f01d394c231fbc3bc07 and test blob b29f4fbc609da3a6da31090cb1d208fd4a919c2d match locally tested files. Existing valid seed sequence and default random source retained. Does not establish deterministic full engine replays; current RNG injection is global and future simulation must serialize and restore it. No actual battle runs.

CI extension: [a31875ee](https://github.com/weskao/eclipse-survivors/commit/a31875eefb124aa0c9e200844088b1f5bddaf3a1) adds Stage 01 to the existing ES4 verification workflow, not a new duplicated workflow. [Full verification at workflow commit](https://github.com/weskao/eclipse-survivors/actions/runs/46299206872) was queued when first checked. Exact current HEAD verification remains open.

## S01-10 — numeric change status

### S01-10 / W00-09/10 — paired reporting (partial)
Implementation [d442d949](https://github.com/weskao/eclipse-survivors/commit/d442d9492e8a80795ed2817714afdac0a638b2f9). Command `node --test scripts/balance-simulation/report.test.mjs` in isolated Node 22 workspace. RED 3 failed (new function deliberately unimplemented); GREEN 3 passed. Second RED: missing scenario seed incorrectly paired, 1 failed/3 passed. Added validation, final GREEN 4 passed, 0 failed; `node --check scripts/balance-simulation/report.mjs` exit 0. Verified both remote Git blob IDs match tested content before updating branch. Package test command registers the suite. Uses fixture data only, not measured combat; hardware status is explicitly not measured. No runtime or balance values changed. Full pnpm/Vitest unavailable locally (pnpm missing; GitHub hostname not resolvable); Vercel connector returned no teams. No full-suite success claim. Owner requested continued TDD across stages without waiting for CI; later-stage implementation remains dependent on actual Stage 01 results and independent stage boundaries. No new deployment permission.


No production balance JSON or gameplay values changed. No before/after DPS, survival, TTK, XP or embers data. No candidate tuning approved or published.

## Open gates
G0; all S01 parent tasks; real legal fixtures and engine runs; Q/talent/proc/BAL-01/BAL-02/monster/build/economy audits; full pnpm test/typecheck/build/check-release and make verify; exact HEAD CI; actual desktop/mobile/tablet/foldable gameplay, audio and physical QA. No claim of release-ready/published. No Stage 02 work.

## S01-05 / W00 telemetry — partial
Implementation [e892c5ef](https://github.com/weskao/eclipse-survivors/commit/e892c5ef1b2b0455d53a9e5a529091d3cad8f03e). Verified original combat-telemetry.ts blob f30672b9d15ae4a9cdb6d4c37ad8c982c88ce02d. `node --experimental-strip-types --test scripts/balance-simulation/telemetry.test.mjs` on Node 22: RED 3 failed (missing new damage recording function); GREEN 3 passed, exit 0. Module/test Git blobs a34f801fc345437674f3bc3dbcc87af9c8978326 / e369027e2f4d3368cf04eb746443580a9bde6fd9 match locally tested files. No new dependencies or gameplay numeric changes. Both legacy hit and faction integration use shared accounting; faction callback reports post-armor/frontal-shield potential, not raw input. Existing effective damage total remains the authority for DPS and rewards. Missing hallSource is recorded as unclassified; full source classification, healing, shield absorption, Q counts, boss dwell and full runtime regression remain open. Added two Vitest integration guards to existing combat/faction tests; NOT executed locally because full project and pnpm are unavailable. No complete S01/W00 checkbox claimed. No actual full battle simulation or physical device QA performed.

## S01-05 / W00 recovery and casts — partial
Implementation [0b55dd60](https://github.com/weskao/eclipse-survivors/commit/0b55dd60c5c30246367015cc27312467250a03c9). Prior module blob a34f801fc345437674f3bc3dbcc87af9c8978326 verified in isolated workspace. `node --experimental-strip-types --test scripts/balance-simulation/recovery.test.mjs`: RED 3 failed (missing new recovery functions); GREEN 3 passed. Combined locally available matrix/seed/recovery tests: 9 passed, 0 failed. Module/test blobs fd4c73d5b5251ba4d9dad6cff6a3219d76480247 / 37bf4c9f8e7aeaba47e8f7beddc47dd38de7898d matched remote tree before ref update. No new balance constants or dependencies. Recovery helper records effective missing HP only, refuses nonpositive/nonfinite healing and dead heroes. Preserves existing relic periodic minimum-HP floor and negative delta formula separately; stat max-HP increases are not counted as recovery. Both classic and specialized accepted casts increment once at their adapter boundary after effects. Hall and Paladin record actual shield consumption, not nominal capacity or DR. New counter work is constant space/time per accepted event; no new per-frame actor scan, event list, GPU work or device performance claim. Existing combat telemetry sample cap remains 120. Integration assertions added to existing classic, roster, Hall Vitest tests, not run locally. Full pnpm/Vitest, engine simulations, separate self-cost/incoming audit, complete source attribution, phase dwell and physical/device measurements remain open. Owner authorizes continuous multi-stage implementation and performance-conscious design without waiting for remote CI; this is not numeric-tuning, production rollout or release authorization.

## CI regression repair (Stage 01, unverified GREEN)
Baseline [full verification 46301628873](https://github.com/weskao/eclipse-survivors/actions/runs/46301628873) at 45331c39f445dc55a4605e428a35230235a3e25d: Node 63 passed, Vitest 2615 passed / 4 failed / 1 skipped; verify failed in hero-candidate-preview.test.ts for shadowblade-SW, spirit-summoner-SW, crimson-paladin-SW and crimson-paladin-N, all zero panels. Existing manifest files have @3x.webp basenames rejected by the safe filename pattern; accept the exact optional @3x suffix, not directory paths. Hall browser failed at desktop-1440 Chromium confirm.hover: the dynamically previewed offense-war-master disabled confirmation moved under the pointer during scroll. Use actual fine-pointer movement instead of layout-induced pointerenter for the shared node preview, retaining selection and keyboard focus. Existing browser RED and newly added component regression guard; new guard and full candidate GREEN require CI, not run locally. No test weakened, no art approval, no numeric tuning. Local checkout still blocked by DNS/pnpm absence. Both fixes stay on Stage 01.

## BAL-01 mode scaling and fixtures
[a740200](https://github.com/weskao/eclipse-survivors/commit/a74020024728c5709ced4541332fe45a1b68ab03): isolated exact source bodies with type annotations removed and actual pinned config. RED: 144/225 attack/mode combinations and 6/9 summon/mode combinations failed; GREEN: 225/225 and 9/9 passed. Summon position fixture deliberately open. Mode multiplier applied once at attack creation, projectile uses stored telegraph damage, summon creation uses existing modifier. Existing contact 22 and summon 11 moved into owning bosses.json without changing their base values. No numeric retuning. Added integrated controller Vitest coverage, not yet run. BAL-02 and full engine runs remain open.

Fixture RED: 30 requested fixture calls unavailable. GREEN: 30/30 legal fixtures through actual pinned Hall, research, mastery, equip and validation functions (isolated execution with type annotations removed). Investment costs for fresh/legacy/early/mid/mature: 0/4875/470/6005/49755; active Hall ranks: 0/0/3/40/169. Independent states, no cloud wallet, no storage, immutable resolved snapshots. Presets are explicit screening choices, not production defaults or balance recommendations. Full Vitest suite for fixtures added but not yet executed. No completed combat run, DPS measurement or performance claim; 8,100 matrix remains unrun.

### BAL-02 phase ownership
Pinned actual tickEnemies, brain and updateBossPhase bodies (TypeScript annotations removed) executed with recovery-state fixtures: five boss identities × four HP values = 20 checks. RED: eight failures, four named bosses had premature phase change and an extra legacy announcement at 50% or 25% HP. GREEN: 20/20 passed after restricting legacy phase updates to unnamed boss. Visual/status decay unchanged; named controller remains sole phase owner. Added integrated tickEnemies + controller regression for all four named bosses: direct phase 1→3, stale warning cleanup, no repeated notification, true lethal damage reward exactly once. Full integrated Vitest not yet executed. Does not introduce new phases, forced transition or new hot-loop scans. Phase dwell metrics and actual battle runs remain open.

### Actual-engine screening driver (integration pending)
Driver contract RED 5/5 unavailable; GREEN 5/5 against a deterministic stub engine boundary (horizon/censoring, receipt-driven loss, stalled-clock guard, invalid horizon, invalid policy). This is not evidence of real combat runs. New offline-only typed driver uses engine.advance(1/60), legitimate offered upgrade/relic/event commands, three explicitly synthetic movement/cast schedules, bounded choice and tick loops, authoritative result receipt for win/loss, no renderer mount, no fake reward at horizon. Added real-engine Vitest smoke (30 legal investment fixtures distributed across all nine modes and three policies, 10s max each, same-seed replay). Real metadata store runs on a disposable storage port; no real wallet, no cloud writes, no production change or dependency. Integration tests have not been executed locally. No full 8,100-run matrix, human skill inference, balance change or measured runtime performance claim.

CI observation: baseline regression repair at 7cd852f passed full ES4 verification (46350388011); BAL-01 at a740200 passed full ES4 verification (46350800277). Subsequent fixture and phase commits require exact-HEAD verification; no inherited green claim.

### Verified HEAD and inbound ES4 check
2026-11-30: GitHub comparison confirms ES4 HEAD `0633a08f0f452c96a046d004f6f0ed68135c045b` is the merge base and an ancestor of Stage 01 HEAD `976b2a67036837d783c479262728a36aec68dab9` (0 incoming, 19 Stage 01-only commits). Already up to date; no new merge or conflict resolution necessary. Full verification [46352161857](https://github.com/weskao/eclipse-survivors/actions/runs/46352161857) and generic CI [46352161853](https://github.com/weskao/eclipse-survivors/actions/runs/46352161853) succeeded at that exact code HEAD. Verify job 141628029077: 281 Vitest files, 2696 passed, 1 skipped; fixtures 32 passed and runner 31 passed (30 actual 10-second screening cases + replay test). pnpm test/typecheck/build/check-release and Hall browser job 141628029349 all succeeded. The original short-smoke TODO is checked. No 8100 full-horizon runs or physical-device measurements claimed; release gates remain open. This observation is historical exact-SHA evidence, not proof of CI for subsequent commits.
