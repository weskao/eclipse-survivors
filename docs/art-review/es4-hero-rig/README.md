# ES4 Hero skeletal art review

Every atlas here is `QA_PENDING`. The live production renderer keeps its existing assets. The review entry point is the real Vite development Battle Scene at `/?es4HeroRigQa=1` with `VITE_HERO_DIRECTIONAL_ANIMATIONS=1`. Select the matching hero in the normal menu. Only exact registered facing and pose can claim the body draw. All idle clips in this document remain review-only. See the coverage milestone below for registered ordinary run, basic attack/cast and Q. All missing directional poses use existing sprite paths; review coverage below distinguishes the exact accepted slots. Reduced Motion, failed or wrong-sized decode, and missing or unsupported clips also use those paths. Combat logic continues to own timing, damage, hitboxes, equipment effects and projectiles.

| Hero | Review idle facings | Calibrated maximum display | Canonical source |
| --- | --- | --- | --- |
| Knight | E, SE, S, SW, W, NW, N, NE | 108 × 134 | `src/assets/knight.webp`, 340 × 345 |
| Ranger | E, SE, S, SW, W, NW, N, NE | 111 × 144 | `src/assets/ranger.webp`, 336 × 390 |
| Wizard | E, SE, S, SW, W, NW, N, NE | 117 × 147 | `src/assets/wizard.webp`, 327 × 390 |
| Shadowblade | E, SE, S, SW, W, NW, N, NE | 125.28 × 140.7 | Its active `idle-ready@3x.webp` |
| Spirit Summoner | E, SE, S, SW, W, NW, N, NE | 135.72 × 147 | Its active `idle-ready@3x.webp` |
| Crimson Paladin | E, SE, S, SW, W, NW, N, NE | 125.28 × 140.7 | Its active `idle-ready@3x.webp` |

The classic E labels preserve the existing unreflected three-quarter draw. Specialization facings are partitioned from their authored 448 × 448 idle cells with no new mirroring or resizing. Earlier source records put the specialization native content near 313 px before enlargement. Those eleven canonical source partitions fail the native-art requirement and carry `native3x: false`. Eleven packed atlases were staged as RGBA and converted with bare `towebp`. Its local default quality 75 changes color encoding. The reconstructed rest-frame alpha matched the canonical sources exactly after conversion, with a transparent 4 px atlas gutter.

Direction indices follow `E, SE, S, SW, W, NW, N, NE`. In each manifest, `display` is the in-game width and height, `reference` is the source reference canvas, and `anchor` is its battle ground point. `bones` is paint order. A bone's `parent` is a zero-based index, or `-1` for a root. `pivot` and `origin` are in untrimmed reference pixels, while `rect` is its rectangle inside the packed WebP. Transform solving follows parent order independently. A bone without a rectangle can carry a hand socket, hidden joint, or calibrated ground contact. `side` selects the per-side gait phase. `motion` limits how far an individual cut can turn without exposing an unpainted seam. Named weapons and shields stay on their source sides, and the Ranger and Wizard held-effect crops stay separate from the idle bones.

The six WebPs in `overlap-materials/` are crops from two native ImageGen sheets. Their manifest pins both canonical and generated source provenance, the crop and display envelope, staging PNG hashes, and WebP dimensions, size, SHA-256 and exact decoded alpha. They retain the original authored pixel density. The proposed 40 px maximum is provisional and these swatches remain outside the runtime registry until fitted to a specific joint. Broad shoulder and torso generations were rejected after comparison at battle size because they altered armor, silhouette and engraving details.

Batches 97–100 and 102 pass the historical binary inventory checks. Batch 101's local archives also passed ZIP verification. Those batches contain archival or incompatible sources, unverified anatomical sides, or missing joint overlap. Batch 91's provisional Paladin SW attack is a separate four-frame migration and supplies no skeletal idle or articulated overlap art.

The review path reuses Battle's Canvas depth sort, animation clock and fallbacks. It opens a texture only for the selected hero and the requested supported facing, holds at most three facing images, and drops them for a different hero, clock rewind, menu, Reduced Motion or unmount. For production promotion, verify native authorship at three times the actual maximum drawn size, validate all articulated states in Battle, and register only the accepted artwork. Keep its same-hero fallback available.

## Batch 103 — Shadowblade N run review

The `shadowblade/n/` clip packs 13 native-pixel partitions from the prior locally imported six-piece redraw into one atlas. The original north run source remains the visual reference. The wider back and independent cape are requested changes; anatomy, occlusion overlap, hand sockets, in-game visual matching and motion approval remain pending. This is a generated-art candidate, not a canonical pixel reconstruction or production promotion. The existing development query and fallback rules remain unchanged; no additional ticker or rendering framework is introduced.

## Shadowblade N male redraw replacement

The owner-selected rear-view male redraw replaces the Batch 103 review atlas, preserving 13 bones, the existing north-run route and QA_PENDING status. The independent cape, broad shoulder silhouette and both dagger grips are retained. No production promotion. Native density, occlusion and actual gait remain pending visual QA.

## Batch 113 — Knight NE / NW idle review

The NE and NW body sheets were generated independently against the original Battle Scene Knight. Each two-dimensional rig uses nine independently painted body pieces and a rigid longsword attached to the anatomical right-hand grip. No mirrored body art, interpolated source pixels, additional ticker or gameplay changes. The original-pixel crops retain at least three authored pixels per calibrated maximum display pixel on both axes, with per-part crop sizes and provenance recorded in each manifest. The rest assembly has provisional shoulder overlap and whole legs, not an accepted knee-articulated gait.

The deterministic `scripts/es4-hero-rig-pack.py` packs transparent PNG inputs with 4 px sprite gutters and invokes bare Polytool `towebp` in an isolated staging directory. It verifies the exact decoded alpha and preserves original-pixel crops; calibrated `drawSize` applies only at draw time. Native review atlases are capped at 1152 px on either axis, 5 MiB decoded each, and three facings cached for the active hero. The production cap remains 1024 px per axis.

The branch review route mounts only the exact NE and NW idle facings. Run, attack, special and unsupported poses, decode failures and Reduced Motion use existing same-hero art. Neither direction is approved for production.

Desktop Chromium Battle QA passed for E, NE and NW Canvas ownership, exact part order, same-hero run fallback, failed decode, Reduced Motion, no opt-in, and menu/hero switch cleanup. Chromium portrait also passed for the existing E route. WebKit, device performance, and the additional motion states remain open.

## Native rear-facing idle review from uploaded parts

- **Ranger N:** Batch 111 hood and built-in quiver, cape, arm and bow art, with exact-back torso and heel-facing corrections. The bow is on the anatomical left. The far forearm is occluded; its transform remains available. No duplicated quiver.
- **Wizard N:** Batch 112 cape and forearms, with a corrected dorsal body, and a compact violet staff on the anatomical right. The separate Batch 112 effects remain source candidates, not idle effects.
- **Crimson Paladin NW:** Batch 109/110 body and sword with the canonical gold sunburst preserved using the native Batch 45 shield crop. Anatomical left shield, right sword.

These three are exact-facing idle review routes only. Co-located manifests record per-layer hashes, calibrated display geometry and source provenance. The integrated rigs do not replace uploaded candidate files or alter combat behavior. Unregistered motion, missing data and Reduced Motion retain same-hero fallback.

Actual Chromium Battle Scene: exact N for Ranger/Wizard and NW for Crimson Paladin passed on desktop keyboard and portrait joystick. This stage brought the count to 17 of 48 review slots.

## Additional native idle rigs — Knight N, Shadowblade SE, Spirit Summoner SE

- **Knight N:** exact rear facing against the original Knight identity. The earlier Batch 110 was a rear quarter and remains a candidate rather than being relabeled. Independent blue cape and anatomical right-hand sword.
- **Shadowblade SE:** exact canonical southeast cut with independently authored violet daggers for the two grips, preserving the asymmetric pauldron and cloak. No separate aura in the idle atlas.
- **Spirit Summoner SE:** exact canonical southeast silhouette with icy staff in the right hand, casting hand free, and no companion effect baked into the body. Padded explicit atlas placement separates staff and leg fragments along hidden seams without resampling.

The preceding tranche brought coverage to 20 of 48 distinct hero/facing slots in development review: 19 idle clips and one Shadowblade N run. All remain `QA_PENDING`. Unsupported actions, unregistered facings and image failures retain the existing same-character paths.

Chromium Battle QA passed for all three exact new idle facings with desktop keys and portrait joystick input. Without matching motion, the existing same-character animation paints the body.

## Native idle review: nine additional facings

Paladin SE/SW/NE complete its eight idle review routes. Knight W, Wizard SE/NE, Shadowblade NW/NE, and Summoner N are also registered. Exact Chromium Battle checks covered desktop and portrait for these new idle routes. That stage brought coverage to 29 of 48 distinct hero/facing review slots, with 28 idle and the existing Shadowblade north run. No production activation.

Motion authors can now supply validated per-joint phase curves. The rig reads the real animation phase, supports interrupted blends and uses the existing behavior when no curve is present. This commit does not register any additional motion.

## Additional idle facings and an authored Knight run

Knight adds S/SE/SW to complete its eight idle review directions. Ranger adds SE/NE and Spirit Summoner adds NE/NW. That stage brought the development registry to 36 of 48 hero/facing slots; Shadowblade N was then a run-only slot. Desktop and portrait Chromium used actual Battle input to verify all seven new directions and same-hero fallback.

Knight NE adds ordinary running to its existing idle. Segmented knees and shins use distinct phase tracks; both feet have contact anchors and the right sword remains rigid to its grip. Real Battle checks verified that it uses the exact directional rig while moving, returns to the same atlas for idle, and falls back where no run is registered. Chromium desktop/portrait and WebKit desktop/portrait passed focused exact-direction tests. The harness uses real game input and isolates network requests to the local game origin. No new action, simulation or production art behavior is enabled.

## All eight idle facings for all six heroes

Ranger S/SW/W/NW, Wizard S/SW/W/NW, Shadowblade SW/W, and Spirit Summoner SW/W fill the last 12 idle facing gaps. Shadowblade N was upgraded from the earlier run-only review source to one native atlas with exact idle and a verified articulated rear run. All 48 hero/facing slots now support idle in the development Battle Scene. The prior Knight/Ranger/Wizard E, Crimson Paladin E/S/W/N and Spirit Summoner E/S legacy rigs were also replaced and checked. At that milestone the two Shadowblade E/S legacy plates still awaited a native density upgrade.

The new Knight E, Wizard NE and Crimson Paladin NW authored runs preserve grip, knee articulation and existing idle/fallback. Guarded real desktop and portrait Chromium verified these and the Shadowblade N replacement. These atlas routes remain QA_PENDING, not production approval or complete action coverage.

## Native-idle and first action milestone (QA_PENDING)

All 48 exact idle facings now pass native 3× calibrated crop checks, including the new independent Shadowblade E/S art. For the first time each of the six heroes also has at least one authored ordinary run, real basic attack/cast and real Q registered in the development Battle Scene:

| Hero | Ordinary run | Basic attack / cast and Q |
| --- | --- | --- |
| Knight | E, SE, S, SW, W, NW, N, NE | E, SE, S, SW, W, NW, N, NE |
| Ranger | E, SE, S, SW, W, NW, N, NE | E, SE, S, SW, W, NW, N, NE |
| Wizard | E, SE, S, SW, W, NW, N, NE | E, SE, S, SW, W, NW, N, NE |
| Shadowblade | E, SE, S, SW, W, NW, N, NE | E, SE, S, SW, W, NW, N, NE |
| Spirit Summoner | E, SE, S, SW, W, NW, N, NE | E, SE, S, SW, W, NW, N, NE |
| Crimson Paladin | E, SE, S, SW, W, NW, N, NE | E, SE, S, SW, W, NW, N, NE |

Guarded real desktop keyboard and portrait game controls verified the listed action integration: exact-direction native body ownership, real projectile/swipe or Q effects including damage or barrier/cooldown, and return to the correct idle route. The fixture and read-only telemetry are DEV-only, and the browser harness blocks requests outside the local test origin. Unsupported states and directions preserve existing same-hero animation. All eight directions for non-idle actions, device/release approval and production activation remain open.

Eight additional ordinary run facings are now registered and verified in guarded desktop and portrait Chromium: Knight S/SE, Ranger E/S, Wizard S/W, and Crimson Paladin S/W. The run matrix is 15/48. Each split keeps source art native and verified at rest, adds separate knee motion, and retains held equipment and same-hero fallback.

Twelve further ordinary run facings are verified in the guarded desktop and portrait Battle Scene, taking the exact run matrix to 27/48. Knight NE adds an authored dash verified with real desktop Space and portrait touch, independent game velocity increase and dash effect, and same-hero fallback for unsupported directions. The browser harness now checks these dash transfers and keeps local-origin isolation active until test context teardown. No changes to production routes.

Fourteen more native run facings passed guarded desktop and portrait Chromium. Exact running now covers 41/48, including every facing for Knight, Ranger and Crimson Paladin. Ranger W also has independently authored basic bow release and Starfall Volley, with real projectiles/effects and idle recovery; SE actions and Wizard SE cast/Q and Paladin SE attack/Q retained their prior tracks and were rechecked after adding those runs. All development review only.

## Complete native idle and ordinary movement matrix (QA_PENDING)

All 48 exact facing slots across all six heroes now have both native 3× idle and authored ordinary run, with true knee/heel articulation or source-visible body articulation calibrated independently per facing. The final seven runs are Wizard N, Shadowblade SE/SW/W, and Spirit Summoner NE/NW/SW. Guarded Chromium desktop and portrait used real controls, exact atlas ownership, same-facing idle recovery, and fallback where still unsupported. No production activation.

Knight NE also has verified hurt, death and victory, adding to its idle, run, dash, basic attack and Q. Real guarded cases checked damage and recoil, surviving idle recovery, zero-HP defeat Canvas, and a legitimate Quick boss kill and victory Canvas beneath the result UI. The DEV fixture uses the original spawning/combat/outcome paths, does not award test progression, and has no production path. All other directional actions, windup/hold coverage and full production acceptance remain open.

The coverage reporter `scripts/es4-hero-rig-coverage.mjs` reads only active exact manifest/atlas pairs and can generate JSON or the Traditional Chinese progress table without counting art candidates, placeholder fallback, or production activation.

Knight E and Ranger S add two more independently authored basic and Q facings. The existing native atlases, ordinary run and idle art are unchanged. Guarded desktop and portrait Battle cases verified real basic damage/projectile or swipe, native skill effect/cooldown, and exact idle recovery. Basic and Q cover 9/48 each after this increment.

Crimson Paladin W adds native sword strike and Holy Bulwark brace with the left sunburst and the anatomically right sword, preserving its native atlas and prior run. Actual guarded desktop and portrait verified both registered moves, exact idle, real damage or barrier/cooldown, and same-hero fallback. Basic and Q now each cover 10/48 in development review.

Wizard E adds independently authored basic cast and Void Collapse with real right-hand staff support and free left-hand gestures. All four guarded desktop/portrait action checks passed with live damage, authoritative Q effect/cooldown and exact idle before and after. The original atlas and E idle/run geometry and curves are unchanged. Basic and Q now each cover 11/48 in development review. The optional Chromium software profile is for resource-constrained QA only and does not change checked Canvas/input/effect assertions or production rendering.

Spirit Summoner E adds a separately authored basic cast and Spirit Rally, preserving the verified native E atlas and its idle/run. Guarded WebKit desktop and portrait verified exact body ownership, idle recovery, actual projectile or Q damage, and the game-owned wisp effect. Basic and Q each cover 12/48 in development review.

Shadowblade E adds independently authored paired-dagger basic and Q stealth strike, retaining the exact native atlas, dagger grips and prior idle/run. Guarded WebKit desktop and portrait verified both active body owners, real damage/stealth Q effects, exact idle recovery and same-hero fallback. Basic and Q each cover 13/48 in development review.

Knight S adds independently authored ordinary front sword strike and Earthrend. Real WebKit desktop and portrait inputs verified exact active atlas ownership, game-owned damage/effect/cooldown, idle and fallback. Basic and Q now cover 14/48 each.

### Natural windup and hold (QA_PENDING)

Authored prep samples read the existing attack cooldown as a separate one-shot phase; idle/run gait, gameplay timing and effect generation stay unchanged. Hold draws from its authored phase even on a single sampled frame, and windup joins hold at each keyed joint. A guarded nonpersistent Battle fixture primes exact aim, removes only the priming evidence, then observes a natural cooldown, release and target hit. Knight NE is the first verified prep slot, so windup and hold are each 1/48. Guarded WebKit desktop and portrait verified the exact authored windup and hold in order, no attack effects/damage before release, one real directional swipe with 32 target damage, and same-hero E fallback. Native atlas and prior registered actions remain unchanged.

Wizard E now also uses exact windup and hold in guarded WebKit desktop and portrait alongside the original release and target hit; same-hero SE fallback passed. Wizard NE adds exact dash with actual movement and Battle dash effects on desktop and touch, followed by idle recovery; the E fallback remains. This brings exact windup, hold, and dash to 2/48 each. Wizard S adds exact basic release and Q with their existing gameplay effects and no new atlas bytes.

Crimson Paladin S now has exact basic release and Q with their existing gameplay effects. Shadowblade SE now has exact windup and hold, tested under stricter monotonic-phase and no-early-special-effects assertions. Both additions passed live guarded WebKit desktop and portrait cases and the same-hero E fallback controls. Exact windup and hold coverage is now 3/48 each.

Shadowblade N adds exact native dash, verified with real keyboard and portrait HUD dash input, travel in the native octant, original dash effects, return to idle, and same-hero E fallback. Exact dash coverage is now 3/48.

Knight W adds exact native hurt recoil to the original sword rig. Guarded desktop and touch Battle tests delivered actual damage from the west, observed keyed recoil frames, and proved surviving idle recovery and the same-hero E hurt fallback. Knight W settles by the actual 0.4375 hurt exit; no invulnerability, impact effects, or atlas changes. Exact hurt is now 2/48.

Crimson Paladin W adds exact dash, preserving the right-hand sword and anatomical left shield through actual desktop/portrait movement, Battle effects and idle recovery. Crimson Paladin SE adds exact windup and hold into the original release and a real target hit. Guarded same-hero E controls passed for dash and prep. Dash, windup and hold are now 4/48 each.

Wizard W adds exact native hurt recoil with original staff grip, tested against genuine directional damage, surviving idle recovery, and guarded same-hero E fallback on desktop and portrait. Exact hurt is now 3/48. Previous atlas and combat behavior remain unchanged.

Knight NW adds exact directional dash in guarded desktop and portrait Battle using real keyboard and touch input; expected travel, original effects, idle recovery, and same-hero E fallback passed. Exact dash is now 5/48.

Spirit Summoner SE now has exact native windup and hold, verified in desktop and portrait Battle with the original wisp present. The guarded fixture uses a safe same-octant target beyond wisp range and observes the first real projectile through its target hit even when the next normal cooldown begins. Same-hero E fallback passed. No cooldown, invulnerability, gameplay effects or atlas bytes were changed. Exact windup and hold are now 5/48 each.

Ranger now uses exact W dash and SE preparation; desktop and portrait tests verified actual dash travel/effects/idle and the first real bow release and hit after authored windup and hold. Shadowblade W uses distinct hurt recoil with both original grip chains. Its true surviving damage, recoil and idle recovery passed both devices. All same-hero E controls passed. Exact dash, windup and hold are each 6/48, and exact hurt is 4/48.

Knight W adds its exact westward basic sword thrust and planted Earthrend Q: live desktop/portrait verified their original effects, damage, recovery to grounded idle, and unsupported SE controls. Spirit Summoner now has exact NW dash and NE hurt; Ranger adds exact NW hurt. Live Battle input, effects, survival and E fallback passed across desktop and portrait. All registered active native poses are now tested through the renderer's registry and actual body paint admission so an invalid pose cannot silently remove an entire exact-facing atlas. Totals: basic and Q 17/48 each; dash 7/48; hurt 6/48.

Crimson Paladin N adds exact native hurt: rear-cloak follow-through and independently held shield and sword. Actual damage, preserving survival, settled recovery, and same-hero E fallback passed guarded WebKit desktop and portrait. All heroes now have at least one exact native hurt direction, 7/48 total. Production remains unchanged.

Ranger E now uses exact native left-bow basic release and a separately keyed Startrace Q. Guarded desktop and portrait Battle demonstrated the original arrow, real hit, Q effect/cooldown, idle recovery and same-hero SW fallback. Only native angular tracks changed. Basic and Q each now cover 18/48.

Wizard W now uses exact native basic cast and Q while preserving previously verified west hurt. Desktop and portrait guarded the real magic projectile, Q area effect, damage, recovery and same-hero SW fallback. The right-hand staff remains on the original grip; the separately articulated open left palm leads the two distinct motions. Basic and Q each now cover 19/48.

Ranger NW now shows exact native defeat and victory. Both desktop and portrait proved real zero-HP defeat settling at phase 1 and holding through three stable Canvas paints, a real Quick boss kill with a complete victory-loop wrap, and same-hero E outcome fallback. The battle QA runner now supports exact per-hero facing matrices, preserves per-case evidence, and retries one browser transport closure in a fresh process without suppressing assertion failures or allowing external network access. Shadowblade S adds distinct exact dagger basic and Q; real effects, stealth, damage, idle recovery and SW controls passed both devices. Development review totals: basic and Q 20/48 each; death and victory 2/48 each.

Spirit Summoner S basic cast and Spirit Rally use the original anatomical right-hand staff; Paladin N basic and Holy Bulwark preserve the original rear-cloak sword occlusion and left shield. Guarded desktop and portrait Battle passed original projectiles, skill effects, real damage or barrier, idle recovery, and same-hero SW/E unsupported controls. Existing north hurt remains unchanged. Exact native basic and Q are 22/48 each in review.

Knight SE and SW have independently chambered right-hand sword attacks and planted Earthrend strikes on the original native directional rigs. Guarded desktop and portrait Battle verified both exact body owners, genuine damage and Q effects, idle recovery, and same-hero NW fallback. Exact basic and Q now each cover 24/48 in development review.

Ranger exact SW and N basic releases and Startrace skills preserve the original left bow grip; the obscured far draw hand stays behind the original cape in the N facing. Desktop and portrait confirm true arrow release, cooldown, damage, skill effects and idle recovery. Knight W now has exact defeat settling and held on zero HP, plus an exact full victory-loop wrap on genuine Quick boss victory. Same-hero unsupported controls passed in the respective review scenes. Native atlas bytes unchanged. Exact basic and Q now 26/48 each; defeat and victory 3/48 each.

Wizard adds exact SW/N basic and Void Collapse with original staff and separate free hand, preserving directional occlusion. Its W now uses exact settled defeat and a distinct victory loop, without replacing earlier W cast, Q or hurt. Native review ownership, real combat/outcomes, idle or terminal stability, full victory wrap, and unsupported same-hero controls passed guarded desktop and portrait. Exact basic and Q are 28/48 each; defeat and victory 4/48 each. No production enablement.

Shadowblade now has exact SW and NE dagger basic/Q preserving both grips and actual rear off-hand occlusion, plus W defeat and victory. Guarded desktop and portrait confirm genuine damage, stealth and effects, real zero-HP defeat held at phase 1, full Quick victory loop, and same-hero fallbacks. Test journals pin exact atlas and pose track hashes. Exact basic/Q 30/48 each and defeat/victory 5/48 each in review.

Spirit Summoner SW/W cast and Spirit Rally retain the original staff grip and use distinct body gestures. Its NE defeat and victory preserve prior hurt and every original staff segment. Desktop and portrait verify real cast/Q effects and damage, recovery, same-hero control, zero-HP terminal pose stability and true Quick victory loop. Original atlas bytes unchanged. Exact native basic/Q 32/48 each; defeat/victory 6/48 each in review.

Paladin E/SW basic and Holy Bulwark preserve its original right sword and left shield, each with its actual direction-specific occlusion. N uses exact rear-facing defeat and victory without changing earlier N hurt/cast. Desktop and portrait prove genuine damage or barrier/effects, recovery, fully settled defeat, victory loop and unsupported control. Evidence journals record exact source atlas and pose-track hashes; optional bounded loopback-only warm-image and already-controlled positive-only shards leave default fallback and production checks unchanged. Exact basic/Q 34/48 each and defeat/victory 7/48 each. No production activation.

Each hero adds an independently keyed native preparation pair: Knight E, Ranger E, Wizard S, Shadowblade E, Spirit Summoner S, and Crimson Paladin S. Both WebKit desktop and portrait observed the exact windup and hold in natural order, no early effects or damage, and the original first release and target hit. The original atlas, prior actions, and cooldown rules remain unchanged. Same-hero unsupported controls were separately validated for every hero on this runtime. Exact windup and hold now each cover 12/48 in review.

Knight N/NW exact sword basics and Earthrend preserve the original anatomical right grip, rear cloak and NW dash. The original release, skill effect and damage, idle return, and exact pinned native body owner were observed in both desktop and portrait Battle. Actual same-hero unsupported controls on earlier shards and deliberate decode/accessibility fallback remain. Knight is now the first 8/8 basic and Q hero; overall native basic and Q 36/48 each in development review.

Ranger NW and NE now have individually keyed basic release and Startrace Q with original anatomical left bow and true opposite draw hand. Both profiles verify real arrow and side-specific damage/effect, recovery, and matching atlas/track hashes, while NW defeat, victory and hurt are preserved. Ranger now has 8/8 exact basic/Q; total exact native basic/Q 38/48 each in development review.

Wizard NW and NE now use independent rear-diagonal native Magic Missile and Void Collapse, preserving the actual right-hand staff and original NE dash. Desktop and portrait prove real projectile release, target damage, Q effect and idle recovery, each pinned to its original atlas and authored tracks. Wizard joins Knight and Ranger with 8/8 for both action groups. Overall exact review basic/Q 40/48 each. No production promotion.

Six original silhouettes gain exact directional locomotion and recoil: Knight S and Ranger, Wizard, Shadowblade, Spirit Summoner, and Crimson Paladin E. Trusted desktop and portrait inputs verified dash motion and original effects, plus real damaging impacts, correct recoil, survival and idle recovery. Each retains earlier registry actions, prior art, grip and atlas bytes. Exact dash and hurt now each cover 13/48 in development review.

Shadowblade adds original W/NW/N dagger combat; the exact N cape and paired grips stay native, the NW far blade remains occluded, W defeat/victory/hurt and N dash are preserved. Guarded desktop and portrait verified original strike and Q cooldown/effects, true target damage, recovery and exact source hashes. Shadowblade basic/Q 8/8; total exact native basic/Q 43/48 each in review.

Spirit Summoner NW/N/NE and Crimson Paladin NW/NE complete the six-hero exact native basic attack/cast and Q groups: all 48/48 of each. Reused original right-hand staff/sword and left shield, maintained true rear occlusion, and preserved earlier Summoner NW dash and NE hurt/outcomes. Guarded desktop and portrait established the exact owner, real game projectile/attack and ability effects, target damage or barrier as applicable, and idle recovery. Prior unsupported controls and intentional file/accessibility fallback coverage remain separately preserved. Other action families and production acceptance remain in review.

Knight, Ranger, Wizard and Shadowblade E add exact independent defeat and victory; Spirit Summoner S adds exact defeat. Both desktop and portrait show genuine zero-HP resolved defeat holding through three stable terminal paints, and the four newly accepted victories wrap their original 1.2s loop after a real Quick boss result. Prior combat, prep, movement and atlas bytes preserved. Native exact defeat 12/48 and victory 11/48 in development review.

### Production-readiness wiring (not enabled)

A separate, default-off production flag and an explicitly empty approved-only import table preserve the original Battle sprite path. A hero will enter that separate registry only with all eight exact native facings, ten actual authored poses and standard renderer admission; other heroes remain on the original path. Review manifests and assets are not imported. The approved route reserves up to 12 MiB of aggregate decoded RGBA for at most three directions, respecting existing per-file caps. Failed loads release reservations and use the same-hero fallback. Normal and explicit-empty production builds both passed release checks with zero approved native atlases emitted. Physical iOS and Android validation and the separate exact release allowlist still gate any activation; no art or runtime release was promoted.

Knight S/W, Ranger S/W, and Wizard SE/W add six independently authored exact native preparation pairs. Guarded desktop and portrait prove correct body ownership in both stages and the original first release and target damage, with no early effects. Prior art and gameplay unchanged. Exact windup/hold 18/48 each in review.

Shadowblade S/SW, Spirit Summoner E/W, and Crimson Paladin W/N add six exact preparation pairs. Real desktop and portrait observe each actual windup and hold followed by the correct first attack and target hit. Original effects, cooldown, dagger/staff/sword/shield roles, and earlier outcomes are unchanged. Exact native windup and hold now each cover 24/48 in development review.

Spirit Summoner S victory and Crimson Paladin S defeat/victory complete the first expanded outcome wave. A fresh portrait rerun after a browser transport closure proved the original Quick victory loop and stable zero-HP state with the same pinned textures/tracks. Earlier combat, dash, hurt and prep remain intact. Exact native defeat and victory 13/48 each in review.

Exact native Battle verification: Windup/hold: crimson-paladin E, knight N, knight NW, ranger NE, shadowblade N, spirit-summoner N, wizard N, wizard NE. Each accepted track and atlas was fingerprint-matched on desktop and portrait. Timing, output and actor grips preserved; no production promotion. Current review coverage: basic 48/48, special 48/48, windup 32/48, hold 32/48, dash 13/48, hurt 13/48, death 13/48, victory 13/48.

Exact native Battle verification: Dash: shadowblade S, spirit-summoner S, crimson-paladin S, knight SE, ranger SW, wizard SE; Hurt: shadowblade S, spirit-summoner S, crimson-paladin S, knight SE, ranger SW, wizard SE. Each accepted track and atlas was fingerprint-matched on desktop and portrait. Timing, output and actor grips preserved; no production promotion. Current review coverage: basic 48/48, special 48/48, windup 32/48, hold 32/48, dash 19/48, hurt 19/48, death 13/48, victory 13/48.

Exact native Battle verification: Defeat: knight N, ranger N, wizard N; Victory: knight N, ranger N, wizard N. Each accepted track and atlas was fingerprint-matched on desktop and portrait. Timing, output and actor grips preserved; no production promotion. Current review coverage: basic 48/48, special 48/48, windup 32/48, hold 32/48, dash 19/48, hurt 19/48, death 16/48, victory 16/48.

Exact native Battle verification: Dash: knight E, ranger N; Hurt: knight E, ranger N; Defeat: shadowblade S, crimson-paladin E, spirit-summoner E; Victory: shadowblade S, crimson-paladin E, spirit-summoner E. Each accepted track and atlas was fingerprint-matched on desktop and portrait. Timing, output and actor grips preserved; no production promotion. Current review coverage: basic 48/48, special 48/48, windup 32/48, hold 32/48, dash 21/48, hurt 21/48, death 19/48, victory 19/48.

Ranger N native windup/hold now passed exact real Battle desktop and portrait checks after increasing only the minimum visual hold to 34 ms, just above the existing 33 ms frame cap. Skill release, collision, damage, and cooldown timing are unchanged. Knight E and Spirit Summoner S passed the same cross-profile regression checks. Windup/hold review coverage: 33/48 each. No production promotion.

Exact native Battle verification: Dash: crimson-paladin N, spirit-summoner N, wizard N; Hurt: shadowblade N, spirit-summoner N, wizard N. Each accepted track and atlas was fingerprint-matched on desktop and portrait. Timing, output and actor grips preserved; no production promotion. Current review coverage: basic 48/48, special 48/48, windup 33/48, hold 33/48, dash 24/48, hurt 24/48, death 19/48, victory 19/48.

Exact native Battle verification: Windup/hold: knight SE, knight SW, ranger NW, ranger SW, shadowblade NE, wizard NW, wizard SW. Each accepted track and atlas was fingerprint-matched on desktop and portrait. Timing, output and actor grips preserved; no production promotion. Current review coverage: basic 48/48, special 48/48, windup 40/48, hold 40/48, dash 24/48, hurt 24/48, death 19/48, victory 19/48.

Exact native Battle verification: Windup/hold: crimson-paladin NE, spirit-summoner NE; Dash: knight N, ranger NE, shadowblade NE; Hurt: knight N, ranger NE, wizard NE. Each accepted track and atlas was fingerprint-matched on desktop and portrait. Timing, output and actor grips preserved; no production promotion. Current review coverage: basic 48/48, special 48/48, windup 42/48, hold 42/48, dash 27/48, hurt 27/48, death 19/48, victory 19/48.

Exact native Battle verification: Hurt: shadowblade NE; Dash: spirit-summoner NE. Each accepted track and atlas was fingerprint-matched on desktop and portrait. Timing, output and actor grips preserved; no production promotion. Current review coverage: basic 48/48, special 48/48, windup 42/48, hold 42/48, dash 28/48, hurt 28/48, death 19/48, victory 19/48.

Exact native Battle verification: Dash: crimson-paladin NE; Hurt: crimson-paladin NE. Each accepted track and atlas was fingerprint-matched on desktop and portrait. Timing, output and actor grips preserved; no production promotion. Current review coverage: basic 48/48, special 48/48, windup 42/48, hold 42/48, dash 29/48, hurt 29/48, death 19/48, victory 19/48.

Exact native Battle verification: Windup/hold: crimson-paladin NW, crimson-paladin SW, shadowblade NW, shadowblade W, spirit-summoner NW, spirit-summoner SW; Defeat: knight NW, ranger NE; Victory: knight NW, ranger NE. Each accepted track and atlas was fingerprint-matched on desktop and portrait. Timing, output and actor grips preserved; no production promotion. Current review coverage: basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 29/48, hurt 29/48, death 21/48, victory 21/48.

Exact native Battle verification: Defeat: shadowblade N, spirit-summoner N, wizard NE; Victory: shadowblade N, spirit-summoner N, wizard NE. Each accepted track and atlas was fingerprint-matched on desktop and portrait. Timing, output and actor grips preserved; no production promotion. Current review coverage: basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 29/48, hurt 29/48, death 24/48, victory 24/48.

Exact native Battle verification: Defeat: crimson-paladin NE; Victory: crimson-paladin NE. Each accepted track and atlas was fingerprint-matched on desktop and portrait. Timing, output and actor grips preserved; no production promotion. Current review coverage: basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 29/48, hurt 29/48, death 25/48, victory 25/48.

Exact native Battle verification: death: knight S, ranger S, wizard NW; victory: knight S, ranger S. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 29/48, hurt 29/48, death 28/48, victory 27/48.

Exact native Battle verification: hurt: knight NW; victory: wizard NW. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 29/48, hurt 30/48, death 28/48, victory 28/48.

Exact native Battle verification: dash: crimson-paladin NW, ranger NW, shadowblade NW, wizard NW; hurt: crimson-paladin NW, shadowblade NW, spirit-summoner NW, wizard NW; death: crimson-paladin NW, shadowblade NE, spirit-summoner NW; victory: crimson-paladin NW, shadowblade NE, spirit-summoner NW. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 33/48, hurt 34/48, death 31/48, victory 31/48.

Exact native Battle verification: dash: knight SW; hurt: knight SW. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 34/48, hurt 35/48, death 31/48, victory 31/48.

Exact native Battle verification: death: knight SE, ranger SE, wizard S; victory: knight SE, ranger SE; dash: ranger S, shadowblade SE, spirit-summoner SE, wizard S; hurt: ranger S, shadowblade SE, spirit-summoner SE, wizard S. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 38/48, hurt 39/48, death 34/48, victory 33/48.

Exact native Battle verification: dash: crimson-paladin SE; hurt: crimson-paladin SE; death: crimson-paladin SE, shadowblade NW, spirit-summoner SE; victory: shadowblade NW, spirit-summoner SE, wizard S. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 39/48, hurt 40/48, death 37/48, victory 36/48.

Exact native Battle verification: victory: crimson-paladin SE; dash: knight W. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 40/48, hurt 40/48, death 37/48, victory 37/48.

Exact native Battle verification: dash: ranger SE, shadowblade SW, spirit-summoner SW, wizard SW; hurt: ranger SE, shadowblade SW, spirit-summoner SW, wizard SW. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 44/48, hurt 44/48, death 37/48, victory 37/48.

Exact native Battle verification: dash: crimson-paladin SW; hurt: crimson-paladin SW; death: knight SW, ranger SW; victory: knight SW. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 45/48, hurt 45/48, death 39/48, victory 38/48.

Exact native Battle verification: victory: ranger SW, shadowblade SE, wizard SE; hurt: ranger W; death: shadowblade SE, wizard SE; dash: wizard W. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 46/48, hurt 46/48, death 41/48, victory 41/48.

Exact native Battle verification: death: crimson-paladin SW, spirit-summoner SW; victory: crimson-paladin SW, spirit-summoner SW; hurt: crimson-paladin W, spirit-summoner W; dash: shadowblade W, spirit-summoner W. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 48/48, hurt 48/48, death 43/48, victory 43/48.

Exact native Battle verification: death: ranger W, wizard SW; victory: ranger W. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 48/48, hurt 48/48, death 45/48, victory 44/48.

Exact native Battle verification: death: shadowblade SW, spirit-summoner W; victory: shadowblade SW, spirit-summoner W, wizard SW. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 48/48, hurt 48/48, death 47/48, victory 47/48.

Exact native Battle verification: death: crimson-paladin W; victory: crimson-paladin W. Exact desktop and portrait atlas and motion fingerprints matched; timing, gameplay and holder identity preserved. No production promotion. Current review coverage: idle 48/48, run 48/48, basic 48/48, special 48/48, windup 48/48, hold 48/48, dash 48/48, hurt 48/48, death 48/48, victory 48/48.

## All 480 exact development Battle slots verified

At `d86c846e`, all six heroes have the original Battle character identity across eight exact directions and ten native 3× states (idle, run, basic attack/cast, Q, dash, hurt, defeat, victory, windup and hold). All 480 are included in the active development review registry and were guarded in desktop and portrait Battle. Review executes the real scene input and rendering paths, not a reconstructed sprite demo. The table excludes fallback frames.

| 英雄 | 原生待機 | 跑步 | 普攻／施法 | Q 技能 | 衝刺 | 受傷 | 死亡 | 勝利 | 蓄力 | 架勢 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 騎士 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| 遊俠 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| 法師 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| 影刃行者 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| 靈魂召喚師 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| 赤紅聖騎士 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 | 8/8 |
| **合計** | 48/48 | 48/48 | 48/48 | 48/48 | 48/48 | 48/48 | 48/48 | 48/48 | 48/48 | 48/48 |

Production remains off and uses the original validated sprite fallback. This milestone does not waive the physical iOS/Android review, per-file artwork limits, the explicit approved allowlist, or the remaining integrated CI and runtime checks in the project TODO.

## Natural-motion art and animation follow-up

This follow-up uses the ordinary Battle body as the visual reference. It is separate from the 480-slot functional registration above. Shadowblade: distinct forward and chambered daggers, joined windup/hold/release, contained west/rear stab, and a weight-bearing south dash. At the SE Q crest, measured knife-tip motion separated about 69° instead of 2°. Actual desktop Chromium reused the live Battle inputs and damage/VFX for E and SE basic+Q and S dash; 112 asset/renderer tests passed. Native atlas pixels and ordinary/production sprite paths were unchanged by this slice. Other directions were visually reviewed offline; this is not cross-device final art approval.

Natural-motion follow-up: Knight and Crimson Paladin calibrated across 16 exact facing clips against ordinary Battle. Knight E body height 125→132 px (ordinary 134) and vertical stride bob 8.0→4.4 px. Paladin W painted width 112→93 px (ordinary 83), with improved NW torso/foot placement instead of centering the cape; attacks start from the held preparation pose rather than jumping to neutral. Indoor Chromium Battle saw actual run and damage on Knight E and Paladin W/NW, and the ordinary route kept its original sprite. Two terminal knockout refinements (Knight NE, Paladin NW) were motion-checked offline and still require integrated live review. 112 focused asset/renderer tests passed. Exact atlas pixels and production route are unchanged.

Natural-motion shared foundation: previewed anticipation now reads the actual basic-attack target and aim without touching cooldown, damage, collision, or the original sprite's animation history. Closed-air feints no longer replace idle; a moving actor keeps its real stride under compatible preparation and never swaps to an opposing body simply to wind up. Existing sole markers outrank painted ankle pivots; dash and hurt respond promptly without abandoning interrupted-pose continuity. Six heroes' representative native run and prep passed 24 actual WebKit desktop/portrait cases; 241 combat/render/engine tests and app typecheck passed. Preview only; production not promoted.

Natural-motion follow-up: Ranger now has eight recalibrated bow raises, anatomically restrained hand tracks and genuine bowstring tension. The fixed painted line was rebuilt at native pixel size (including physically orienting the rigid bow when needed), with all pixels outside the edited bow slot preserved. Only in the development rig, an authored invisible launch point can join the first visual projectile frames to the actual weapon before fading onto the unchanged simulation path; Q, damage, targeting and collision are untouched. Seven exact Chromium desktop/portrait Ranger cases (hold, basic, Q, defeat, run) passed, plus 179 selected tests in the integrated candidate. E/SE draw rises toward the cheek, while the foreshortened W/NW off-hand retains a physically reachable lower pull. Actual ordinary Battle remains unchanged.

Natural-motion follow-up: Wizard leads his release and higher-tier counter-sweep with the violet staff, with exact painted-gem socket locations; Spirit Summoner leads with the free hand and keeps the wisp separate. Retargeted 16 directional clips and selectively repainted icy silver/periwinkle hair and robe planes on NW/N/NE at native resolution; all three still fit one exact review atlas under existing caps. Authored invisible train contacts prevent the old deep ground clipping during resolved defeat. Forty-two guarded Chromium cases across desktop and portrait, including both spell gesture families and all three revised Summoner rear defeat profiles, plus 141 scoped tests, passed on the isolated caster changes. Combined candidate with shared renderer passed 356 tests; desktop Wizard E release was also exercised with the socket hook during an ongoing integrated smoke. Production visuals are unchanged.

Natural-motion verification now has an isolated, optional ordinary-vs-native Battle comparison: the control opens the literal no-query game; the rig side only adds the native query. Both use the same viewport, genuine directional input, the same actor-centered 1× crop and at least three consistently owned paint frames. Verified six actual Chromium captures (Ranger E, Paladin W, Summoner NW, ordinary and native) on the integrated art/runtime revision; the brief timing samples are descriptive only and do not establish an FPS win. No change to the normal artwork, gameplay, or production renderer. Tightened the bow-string safety test's tuple typing; app and Node typechecks now pass.

Shadowblade east/west running in native DEV review now deliberately uses the ordinary Battle sprite and timing requested by the owner: the same original four-frame sheet after decode, with its ordinary west mirror. It never paints both bodies in a run frame. Other directions, idle, dash, attacks and launch ownership remain native. Verified four same-direction Chromium normal/preview pairs across desktop and portrait (8 captures), including matching original atlas and mirror direction, and eight WebKit side-run and native side-attack cases across both profiles. 25 focused regressions and app typecheck passed. No production change.
