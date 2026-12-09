# Six heroes: complete Canvas frames

The Battle Scene should choose one full-character frame from the real game action,
facing, and phase, then paint it inside the existing Canvas 2D actor pass. This
is not an animated image element, an assembly of body parts, or a new render loop.
Existing gameplay, attack and projectile timings, hitboxes, camera, and VFX are
unchanged. Retain the original Battle art, scale, and ground point as the reference.
Do not ship a substitute hero or count a held picture as an animated pose.

## Source inventory and reuse

| Hero | Existing whole-frame sequences usable as candidates | Still to migrate/verify |
| --- | --- | --- |
| Dawnsteel Knight | Canonical Battle sprite; old Canvas body cache does not include matching equipment poses | Exact complete directional action sequences |
| Nightmark Ranger | Canonical Battle sprite; old Canvas body cache does not include matching bow/hand poses | Exact complete directional sequences, including bow draw, release, and recovery |
| Void Arcanist | Canonical Battle sprite; old Canvas body cache does not include matching staff/hand poses | Exact complete directional sequences, including cast and recovery |
| Shadowblade | Four drawings per run heading (independent except allowed E→W); E basic and Q candidates | Longer/other motion clips, actual identity, scale, and runtime acceptance |
| Spirit Summoner | Four drawings for E, SE, S, SW, N, NE run; E basic and Q candidates | Independent W and NW (retain staff hand); remaining motions and acceptance |
| Crimson Paladin | Four drawings for all eight run headings; E basic and Q candidates | Remaining motions including attack, preserving the shield hand; acceptance |

The existing specialization directional sheet has eight intact idle and eight
guard frames, not eight idle animations. The provisional run strips also
currently drive dash in the fallback pipeline; that is not a separate authored
dash. The optional Paladin SW attack path does not count without matching
artwork and gameplay review. The separately staged Shadowblade side-stage
review contains intact drawings; audit its identity, anchors, equipment and
timing before reusing it rather than importing the review rig. The source
inventory is not release approval.

Additional source inspection: the Shadowblade SW run keyframes `A16–A19`
depict a different, unhooded character and must not fill a slot. The
Paladin SE victory batch 14 has connected artwork across its cell boundary
and baked lighting; batch 19 is only four cels. Neither supplies a complete
eight-cel victory sequence. Keep the original ordinary fallback for these
motions until compatible, intact drawings are available.

Specialization playback in this migration uses the recorded alpha-foot anchor
and the same Battle dimensions for each existing sheet. A missing or invalid
clip now holds the intact same-facing art or the same hero's portrait until
decode, without procedural articulation or ghost equipment. The classic
fallback and optional skeleton review are separate legacy paths, not evidence
that this migration is complete.

## Acceptance

Count one verified slot per hero × 8 facings × 8 actions (384 slots): idle,
run, basic, Q, dash, hurt, death, victory. Include required windup/hold/release
and recovery in the relevant basic or special slot; a stock hold or unrelated
clip does not pass. Inspect source identity, true native 3× alpha crops,
handedness, ordered unique frames and natural motion; compare ground anchor and
body size to the original Battle Scene at actual 1× size. Verify each clip in
desktop and mobile portrait gameplay, with no extra character silhouette,
no incorrect direction and no projectile/skill behavior changes. Track
manual and physical device acceptance separately from emulation.

For death and victory, a successful Canvas draw underneath an opaque result
dialog does not establish player-visible playback. The manual `canvas-clip-review`
record must explicitly set `battleActorVisible: true` only after witnessing
the whole in-scene terminal action. A CSS entrance for the result portrait
is separate and cannot stand in for the Battle actor.

For an authored death, `scripts/es4-hero-canvas-death-browser.mjs` drives a
real Battle loss through the plain entry page, with no HP or facing injection.
Set `ES4_CANVAS_DEATH_HERO` and `ES4_CANVAS_DEATH_DIRECTION`. Directional
input lines up with live enemies, but only the last living body's observed
heading and the matching settled heading can prove the request. Terminal art
uses the exact whole body that painted, with the ordinary sampled heading as
the fallback when no intact frame painted. Neither source changes aim or
damage. Capture requires the same source page, body dimensions and planted
anchor, with all eight consecutive cels visible before the result overlay.
`ES4_CANVAS_DEATH_STOCK=1` instead checks that a normal loss with no authored
body reveals its result immediately.
That stock check never emits an animation progress record.

Run `python scripts/es4_hero_canvas_pack_audit.py` (Python with Pillow) to
verify every committed pack's exact WebP hashes, distinct body crops, gutters,
and decoded memory including optional companion layers. If a pack supplies
`source-cels.json`, the preflight also reproduces each bound original stock
crop and its ground anchor from the checked-out source images. It rejects
resampling, edits to the original visible pixels, and mismatched source
hashes. For authored packs, keep `source-recipe.json` next to the manifest
and the original PNGs under that pack's `sources/` directory. Recipe paths
are relative to the repository root. The audit reconstructs each crop and ground anchor from
those PNGs and compares the result with the decoded packed RGBA. Its output is
a pixel preflight only and does not increment the
ordinary or formal progress. Register and test each new committed pack in the
ordinary Battle source fixtures; the on-disk test rejects new manifests
without corresponding exact-crop coverage. That regression test is not a
substitute for actual ordinary browser playback and visual acceptance.

After short travel or a cast, the renderer can reuse one exact-facing idle
clip, including an already-requested decode that stayed within budget. An
active motion set can evict retained idle frames or speculative terminal
pages before requesting its own images. Deliberate travel can also warm a
matching future neutral body once per exact heading when memory has room;
a warm neutral body never replaces a real cast, strike or impact.
A deliberate travel turn during any actual shot, dash, cast or recoil is
remembered for the next idle pose. The visible action retains its own aim,
direction, cooldown and already selected source set. The 24 MiB decoded review cap
and same-character fallback are unchanged.

### Reproducible provisional smoke

For an authored ten-cel run, set `ES4_CANVAS_RUN_HERO` and
`ES4_CANVAS_RUN_DIRECTION` on `scripts/es4-hero-canvas-run-browser.mjs`.
The direction defaults to `s` for the original six run checks. With
`ES4_CANVAS_REQUIRE_ORDINARY_LOOP=1`, the browser must observe every cel
through a real, uninterrupted loop in the requested travel octant. If a
normal reward screen interrupts travel, select a real reward and try another
run rather than joining samples from different attempts into one loop.
An off-axis attack target does not suppress the ordinary authored run. When
the target is in the actual travel octant, the original wind-up can still
appear until that exact basic sequence is available.

Run `make dev` and point the Playwright script at its loopback Vite URL:
`PREVIEW_URL=http://127.0.0.1:5173/ node scripts/es4-hero-canvas-smoke.mjs`.
This tests the current East run candidates for the three specialization heroes
with normal keyboard input and trusted Chromium touch input, no rig or action
query flags. It checks one actual Canvas draw per Battle frame, all four
source rectangles, and an unchanged target footprint. The screenshots and JSON
are written under `artifacts/es4-hero-canvas-smoke`. This does not advance
the acceptance count for the planned ten-frame run animations or replace
visual review, Safari coverage, or testing on a physical phone.

The existing Spirit Summoner West batches 8 and 13 are reference-only: their
boot/outfit silhouette departs from the canonical West pose, and their cells do
not establish an alternating ground contact cycle. Keep the right-hand staff
and independently authored West/Northwest facings for any replacement.

Ordinary basic attacks select an explicitly registered hero and aim
octant. Preparation uses the real aim preview only while planted;
release/recovery uses the actual strike clock. A ranged basic cast is
not Q, and retargeting does not splice cels from two clips. A Q sequence likewise only
uses an exact registered hero and octant, with the facing frozen by the
real activation. Warming that source never substitutes it for neutral or
ordinary casting. Use the ordinary-regression ledger below for current
registrations; new headings require art and real-play verification.

### Reproduce in ordinary Battle

From the project root, start the game:

```sh
make dev
```

Open the local URL printed by Vite at its plain root, with no QA query string.
For a quick visual check, enter ordinary Battle as Ranger, move down-right
(south-east in screen coordinates), then release movement with no nearby enemies.
The idle should loop in that facing. Compare the body and planted foot against
the original Ranger in the same scene and at the same zoom. Q and dash must
come from the actual controls, not the rig preview.

List the exact south-east Ranger idle case from a second terminal:

```sh
node scripts/es4-hero-canvas-ordinary-regress.mjs --heroes ranger --actions idle --directions se --dry-run
```

Dry-run only lists the cases; it does not open a browser. If Playwright and its
Chromium browser are installed, remove `--dry-run` and point `PREVIEW_URL` to the
actual local Vite port (5173 in this example):

```sh
PREVIEW_URL=http://localhost:5173/ node scripts/es4-hero-canvas-ordinary-regress.mjs --heroes ranger --actions idle --directions se
```

Omit the filters to list or run the whole registered set, including the
explicitly reflected West run. See
`artifacts/es4-hero-canvas-ordinary-regress/report.json` for the per-case
results; a skipped route is not a pass. In particular, registration or a
successful image decode is not proof of an exact-facing terminal action:
victory needs a genuine win in that facing and visible Battle playback before
results appear. Browser evidence is separate from manual art approval and
physical device testing.

For an idle recheck, set `ES4_CANVAS_IDLE_DIRECTION`, and use
`ES4_CANVAS_IDLE_ROUTE=spacing` for ranged heroes whose live auto-attacks
interrupt neutral animation. The probe only reads live threat spacing to
choose normal movement, dash and Q inputs, handles real visible rewards,
and never edits actor positions, enemies, phase clocks or damage.
Optional `ES4_CANVAS_IDLE_EXPEDITION=standard` selects the actual expedition
through its menu; `ES4_CANVAS_IDLE_PROFILE=portrait` and
`ES4_CANVAS_IDLE_WIDE_PORTRAIT=1` narrow a retry to a real portrait
viewport. The separate profile alone does not constitute two-profile proof.

### Source sheet preflight

Run `scripts/es4_hero_canvas_audit.py` with Pillow before packing, supplying the
row-major grid, number of populated cells and planned visible Battle dimensions
(e.g. `python scripts/es4_hero_canvas_audit.py sheet.png --columns 4 --rows 2
--frames 8 --display-width 108 --display-height 134`). A nonzero exit means at
least one crop has insufficient density, painted pixels in the gutter, a
duplicate/empty drawing, or art in an unused cell. Use the reported one-pixel
edge peak to distinguish an intact frame with tight margins from a cut frame
that needs a new source. Raw alpha bottoms are only proxies, not anatomical
foot anchors. The audit never edits source pixels and never approves identity,
handedness, silhouette, or motion.

For a regular native storyboard grid, the
`scripts/es4_hero_canvas_sheet_recipe.py` helper can convert one or several
original images plus manually measured anchors into the packer's recipe.
The ordered anchor input has one `{ "sheet": 0, "cell": 0, "anchor": [x, y] }`
object per complete drawing; sheet and row-major cell indexes are zero-based,
and coordinates are relative to the unscaled source cell. Point `--baseline`
at this hero's byte-bound original Battle manifest. Reject wrong source grids,
duplicate cells, clipped crops, and action-specific decoded costs before
encoding. The helper does not choose a pose, retouch art, or move an anchor.


When the planted sole is difficult to locate on the original storyboard,
make a separate 1:1 coordinate sheet:
```sh
python scripts/es4_hero_canvas_anchor_guide.py source.png anchor-guide.png --columns 3 --rows 2
```
For a second sheet or an existing set of measurements, use `--sheet-index`
and `--marks` with the same ordered anchor JSON. The guide labels raw pixels;
it never picks or changes a foot anchor. Do not pass the guide itself to the
recipe or packer.

Use `scripts/es4_hero_canvas_scale_preview.py` to render the candidate
recipe against a committed canonical manifest on a shared 1× CSS ground
line. Each preview uses the placement and scale it will use in Battle.
Only the comparison board is resized; the native source images are never
written. Inspect real anatomy, equipment and 1× scale rather than judging
whether every cloak or weapon fills an identical bounding box.

For a recorded size and ground comparison, run
`node scripts/es4-hero-canvas-landmarks.mjs candidate-manifest.json original-idle-manifest.json landmarks.json`.
Bind the landmark file to the exact chosen manifests with `candidateSha256`
and `referenceSha256`, plus the candidate's `heroId`, `pose`, and numeric
`direction`. Mark at least three distinct upright original `reference` cels
and every `candidate` cel in order. Each entry uses zero-based `index`,
`crown`, `foot`, and `contacts` in native pixels relative to that frame's
packed crop, with explicit `upright` and `airborne` booleans. Mark actual
anatomical support, not the bottom of a cloak or weapon. The comparison
uses the original median body length and allows 1.5 CSS pixels of reviewed
ground variation and 6.5% relative body-length variation in comparable
upright poses; genuine run/dash airborne cels are evaluated separately.
This records a measured art comparison only. It neither chooses landmarks
nor replaces ordinary playback or physical-device acceptance.

### Six South idle candidates in the Battle Scene

Start `make dev` and open its plain URL (no query string). Select any of the
six heroes, start an expedition, move south and let go. Once all four pages
decode, the existing actor pass draws that hero's eight intact south-idle
frames with measured feet anchors and one uniform source-to-Battle scale.
Other facings, actions, and failed loads keep their existing drawing path.
These staged frames are visible in the ordinary DEV Battle Scene.
`VITE_HERO_DIRECTIONAL_ANIMATIONS=0` retains the old rendering as an explicit
developer rollback. The production bundle does not fetch these pending
manifests. The historical `/?es4HeroRigQa=1` mode is separate and does not
render or serve as a visual source for these new frames.

The review manifests live under `docs/art-review/es4-hero-canvas`. Page
dimensions and decoded memory are bounded before load; hero switching and
leaving Battle release the selected pages. The reversible source packer
`scripts/es4_hero_canvas_pack.py` prefers lossless cwebp and uses Pillow's exact
lossless WebP encoder if cwebp is unavailable. Both encoders must decode back
to the exact staged RGBA bytes, including transparent RGB. The packer records page/crop hashes, measured anchors,
and the canonical portrait hash. Matte pixels outside the approved visible
crop are not packed. Each file is `QA_PENDING`; no release-catalog or
canonical-portrait change is included.

For a plain-URL smoke check use
`PREVIEW_URL=http://127.0.0.1:5173/ node scripts/es4-hero-canvas-review-browser.mjs`.
It observes actual intact south-idle crops reached through keyboard or
portrait touch input in a live ordinary Battle, without URL switches or
enemy intervention. Also run `ES4_CANVAS_ISOLATE_IDLE=1` to record all eight
exact crops in order and capture original/candidate pairs; that optional
DEV fixture only suppresses enemy interruptions while measuring the idle
loop. Neither capture mode uses the skeleton renderer as an art reference.
Inspect both at 1×. Browser evidence is provisional and does not replace
physical phone checks or approve any artwork.

Initial South idle review inventory: six heroes, eight drawings each. The
art remains provisional even after all desktop and portrait playback cases
pass. Compare the new grounded Knight/Ranger silhouettes against the real
legacy renderer (not just their portraits); for the staff users, separately
verify that original magic/readability cues are retained as game-owned
overlays rather than painted twice. Do not count any South idle clip as
released until those visual comparisons pass.

Spirit Summoner's original pale-blue familiar is part of the ordinary south
idle silhouette. The candidate uses one separate, pixel-exact trimmed cosmetic
layer behind the new body. Its decoded bytes count toward the same clip
budget; the whole clip falls back if that layer fails to load. The legacy
fallback already includes the original familiar, so the new layer is never
painted on top of it. It does not spawn or change a gameplay companion.

Wizard's south-idle candidate also preserves the original blue staff crystal
and faint violet free-hand fringe using two small art-only overlays with
per-frame sockets. The fringe is not the charged orb; targeted preparation
and release still use the real Battle path. Reduced-flashing mode skips the
accent overlays, and they are not drawn on top of ordinary fallback art.


Crimson Paladin South run uses ten independently drawn cels in the plain
DEV Battle Scene while moving south. The loop keeps original shield/sword
handedness and one scale from the wired S run reference. The two airborne
poses retain measured ground-plane clearance; the last right-leading
transition has a smaller measured gap than the left-leading one. Do not move
the semantic ground point just to exaggerate flight. Reproduce the ten-cell
check with `scripts/es4-paladin-canvas-run-browser.mjs`; art is still
`QA_PENDING`, including the side-by-side review of the cape and gait.

Knight, Ranger and Wizard also have ten separately authored South run
candidate drawings from ordinary Battle assets/captures. Run
`ES4_CANVAS_RUN_HERO=<hero-id> node scripts/es4-hero-canvas-run-browser.mjs`
against plain Vite or `make dev` to verify the exact frame table; it never
starts the old rig preview. The holdover Ranger preparation while a real
target is in range remains the original behavior until the new bow-draw
art is ready. Neutral idle can use the last deliberate travel heading
without affecting player input, automatic aiming or the actual release.

For the art queue, run `node scripts/es4-hero-canvas-inventory.mjs`.
It enumerates all 384 exact slots and distinguishes missing, short, invalid,
and full-length source candidates. This is a manifest inventory, not a
pixel audit, registration check, player-visible playback count, or approval.

For repeatable progress reports, the browser scripts emit
`progress-evidence.json` beside their screenshots. Run
`node scripts/es4-hero-canvas-progress.mjs "$(git rev-parse HEAD)" <evidence.json> …`
from the same clean revision. It counts each hero, direction and action once,
requires both viewport profiles to match the same manifest and all authored
crops, and excludes old revisions and skeleton tests. Its outputs separate
full crop coverage, ordinary Battle playback, continuous ordinary playback,
and formal acceptance. Partial sightings do not increase the playable count.

For an exact-revision capture, start a loopback Vite server from the same
checkout as the test runner. The runner checks the served Git revision,
cleanliness, and byte hashes of the authored manifest and pages before and
after capture. The project test command includes the Canvas ledger tests.

Raw playback and ordinary uninterrupted cycles are recorded separately. Set
`ES4_CANVAS_REQUIRE_ALL_CELS=1` for an ordinary idle crop-coverage capture
that can count toward progress without requiring an uninterrupted cycle. Use
`ES4_CANVAS_REQUIRE_ORDINARY_LOOP=1` with the idle/run producer for the stricter
whole-cycle check; it does not add a gameplay query or fixture. Ranger's
ordinary Quick recovery (away from the opening mob) is repeatable with
`scripts/es4-ranger-canvas-recovery-browser.mjs` and trusted keyboard/touch.
A partial observation is not made into a full loop by sorting crops.

Formal acceptance additionally needs paired reviewer records, separate from
any Chromium capture. For each actual desktop/portrait device, record the
same revision, `manifestSHA256`, hero, direction, action, and profile in a
`kind: "canvas-clip-review"` record, with `route: "ordinary"`,
`deviceClass: "physical"`, `device`, `reviewer`, `reviewedAt`,
`deviceEvidenceRef` and `visualEvidenceRef`. The reviewer must explicitly
confirm `identityMatches`, `scaleAndAnchorsMatch`,
`motionAndActionContinuity` and `noDuplicateBodyOrEffects`.
Pass these records to the progress CLI alongside the capture records; they
do not alter the game, the release catalog, or create an approval on their own.
Use plain LAN `make phone` if a physical portrait check is appropriate;
touch emulation is not physical evidence.

Spirit Summoner also has an independent ten-cel South run. The reference is
the ordinary wired South run, not a skeleton preview; the new frames keep
the right-hand staff, and do not bake the old luminous movement trail or a
second gameplay familiar into the body. At the fixed 0.205 source-to-CSS
scale the measured anatomical crown-to-boot envelope is about 114–123 CSS
pixels (the ordinary run reference is about 115–126). Transparent seams are
stock source margins, not scaling or body cropping. Both ordinary Chromium
profiles observed all ten exact cels in Battle. An uninterrupted run cycle
and real device/visual acceptance remain pending.

Knight's South hurt clip is four separately painted, full-character frames.
It uses the existing short recoil clock only after real damage, not the
longer invulnerability timer. The authored feet stay on the same ground
anchor and its anatomical crown-to-sole envelope measures about 128–132
CSS pixels, below the ordinary 134-pixel actor bounds. No collision, damage,
or invulnerability values change. An isolated early-load lane is limited to
4.5 MiB of decoded recoil art; one locomotion clip remains capped at 12 MiB.
Leaving Battle or enabling reduced motion clears both lanes.

To repeat the normal-hit check, point
`node scripts/es4-hero-canvas-hurt-browser.mjs` at the loopback game using
`PREVIEW_URL`. It steers with normal keys or touch, requires real HP loss,
then checks all four exact crops and the fixed ground anchor. Desktop and
portrait Chromium both observed the uninterrupted four-cel sequence.
Unlike a loop, it must start at cel 0 and finish at cel 3 without wrapping.
Physical device and identity/scale reviews are still separate.

Crimson Paladin's Southeast hurt is registered separately from South: a
different approach never borrows these recoil cels. It matches the ordinary
Southeast sword/guard handedness and the same planted front boot. The
ordinary silhouette measures 86.13 × 125.63 CSS pixels; across the four new
cels the envelope is about 85–87 × 125–127. The halo tip sits slightly lower
than in the ordinary idle reference and remains for visual review. Both
ordinary Chromium profiles captured all four authored cels after a real hit
in contiguous order. Reproduce with `ES4_CANVAS_HURT_HERO=crimson-paladin`
and `ES4_CANVAS_HURT_DIRECTION=se` on the same real-hit script.

Crimson Paladin's East Q is twelve intact native body cels: guard, oath rise,
hold, shield press, and controlled recovery. Match the original blonde/red
ribbon, halo, sword and guard hands; normalize to one 0.231 source-to-Battle
scale and the planted boot, not the moving weapon/cape edge. The source
alpha keeps the ability's actual barrier separate from the body. The Q
candidate uses the existing 0.56-second visual clock, does not change cast
cost, cooldown or VFX, and never switches into an already-started cast if
the page set has not decoded. The ordinary East-ready pose primes the
candidate in the same 12 MiB lane as locomotion; the Q pack itself decodes
to about 9.61 MiB. The separate 4.5 MiB hurt lane is unchanged.

`scripts/es4-hero-canvas-paladin-q-browser.mjs` checks the unchanged plain
Battle route, trusted Q or portrait action button, actual HP cost and
cooldown, single body draw, exact crops and planted anchor. Both Chromium
layouts observed cels 0 through 11, in sequence, during the genuine cast.
Physical testing and separate identity/scale review are still required.

Spirit Summoner's Southeast recoil retains the large split blue-silver robe,
visible front boot, silver hair and original staff hand in four independent
native cels. The new body envelope is about 102–103 CSS pixels wide at one
fixed scale; the ordinary reference with its visual familiar is about 105.
One small pale-blue passive cosmetic stays behind the body, anchored to the
ordinary reference at the same elevation. It adds no summon or gameplay
effect and must decode as part of the same short clip; it cannot draw over
the old fallback. The complete hurt set is under the existing 4.5 MiB cap.
Use `ES4_CANVAS_HURT_HERO=spirit-summoner` and
`ES4_CANVAS_HURT_DIRECTION=se` with the real-hit browser script to check it
after real damage in ordinary Battle. The checker also verifies exactly one
passive layer per authored body paint.

Wizard's South hit reaction uses four intact native cels based on the
ordinary hooded wizard, with the same staff hand and separately painted
gameplay effects. Measured hood-to-sole height is about 138–140 CSS pixels,
compared with about 139–141 on the ordinary South idle bodies. The slightly
flared cloth changes the outline without changing the common ground
anchor, the combat camera, or any gameplay timing. Its lossless pack uses
a two-pixel transparent gutter instead of the default three to stay within
the existing 4.5 MiB hurt limit without clipping or resizing the native
body pixels. Use `ES4_CANVAS_HURT_HERO=wizard` with the ordinary real-hit
browser script.

Shadowblade's Southeast hurt keeps the ordinary dark hood and half-turn,
charcoal cape and both narrow violet daggers in their original hands.
Four native, separately painted recoil drawings use the original planted
foot level and a single 0.227 source-to-CSS scale. The visible width is
about 104 CSS pixels versus about 107 in the ordinary Southeast reference;
the cape width varies without enlarging the actor. The actual damage
trigger, invulnerability, combat camera and other effects are untouched.
The normal real-hit browser script captured all four cels in contiguous
order in both Chromium layouts with the original anchor. Reproduce with
`ES4_CANVAS_HURT_HERO=shadowblade ES4_CANVAS_HURT_DIRECTION=se`.

Ranger's South hurt cels keep the original layered green hood, stance depth
and left-hand bow. The four native crops use one 0.24 scale and one planted
front-boot anchor. The farther foot stays at the original projected depth.
The pose carries an empty bow, never draws or releases a second arrow and
does not change the real basic attack's firing origin. Its source pack opts
into an 8/255 outer alpha floor to discard an almost transparent fringe at
one cell boundary; interior native pixels are unchanged and artwork above
that floor still must stay away from every source edge. Run the ordinary
hurt script with `ES4_CANVAS_HURT_HERO=ranger` to exercise the true-hit pose.

Crimson Paladin's South hit now has its own four intact cels as well as the
already published Southeast set. South preserves her ordinary small halo,
red cloak, opposite sword/shield hands, and planted boot line at one 0.224
scale. The renderer primes the current authored facing during ordinary
movement; changing facing releases the previous short reaction set and
cannot substitute it for a different direction. It never retains two
hurt sets, changes invulnerability or moves the actor. Both normal
Chromium layouts observed all four crops after real damage for each
direction. The existing East Q remains independent in the long-motion lane.

Shadowblade and Spirit Summoner also have four native South hurt bodies.
They match the ordinary front-facing props and planted foot levels without
rotating a Southeast frame or painting a blade trail into the body.
Summoner's original passive South familiar is a lossless smaller derivative
of the same ordinary Idle artwork at the same projected size and position.
The hurt pose requires and paints that companion once; if it cannot load,
the entire pose falls back to the original so it cannot drop or double the
companion. Both heroes reuse the one short hurt lane, never retain two
facings' decoded art, and leave real damage and abilities untouched.

Knight's South dash now has six intact cels with an authored weight shift,
lift, contact and recovery. It uses one 0.236 scale, the same as the
ordinary South run, with a ground anchor also retained during flight. Paint
is keyed to real directional velocity, not stale normal-body facing; the
original fallback remains for a motionless, off-axis or not-yet-ready dash.
A candidate cannot cut in halfway. The existing dash duration, speed,
invulnerability and effect layers remain untouched. The selected Knight
may prewarm one South dash pack (7.02 MiB decoded, capped at 7.5 MiB) during
ordinary South travel. The three review-owned lanes then have a 24 MiB
combined ceiling; leaving the renderer clears them.

On the no-query Battle page, `scripts/es4-hero-canvas-dash-browser.mjs`
observed the six exact authored crops in order after trusted keyboard and
touch inputs and real South acceleration. This documents both Chromium
layouts, not a physical device acceptance.

Crimson Paladin also has an independent six-cel South dash, with her
ordinary halo, sword and shield still in their original hands. Its
compact launch, foot contact and recovery share a 0.23 scale and one
ground line, including the airborne frame. The same bounded directional
dash lane is reused by each registered hero, never by both at once.
The regular East Q and two directional hit reactions remain separate.
Use `ES4_CANVAS_DASH_HERO=crimson-paladin` with the ordinary Dash checker.

Shadowblade's South dash keeps the exact original hood, asymmetrical cloak
and low paired violet blades. Six individual native drawings follow the
actual South movement at one 0.224 scale. The existing engine still owns
movement, invulnerability, audio, and intentional afterimages; no trail
or extra character is baked into the new cels. Both ordinary Chromium
layouts captured all six in sequence after a trusted dash while moving
South. Use `ES4_CANVAS_DASH_HERO=shadowblade` with the same normal checker.

Wizard's South dash uses six independent body cels, the original hood,
staff hand and quiet jewel, and one 0.24 scale for crouch, travel and
settle. An airborne boot follows the authored ground anchor, not an
art-crop resize. The game continues to own the original velocity,
duration and gameplay effects. Both ordinary Chromium layouts observed
all six exact crops continuously after a real South dash. Use
`ES4_CANVAS_DASH_HERO=wizard` with the ordinary Dash checker.

Ranger and Spirit Summoner each have their own six-cel South dash. Ranger
carries the original left-hand empty bow; the two planted recovery drawings
reuse native art already authored for the ordinary South body. This does
not change basic-attack draw, release or its projectile origin. Summoner
starts from the matching grounded South body and retains the same ordinary
passive familiar as one separate behind-body layer, with no effect baked into
her staff or cloth. Both use one exact ground anchor per native crop and the
shared selected-hero Dash lane; the ordinary engine still owns speed, camera,
terrain and all gameplay. Run the normal Dash checker with
`ES4_CANVAS_DASH_HERO=ranger` or `ES4_CANVAS_DASH_HERO=spirit-summoner`.

Knight's planted South basic attack has four native preparation/hold cels
followed by eight contact and recovery cels. Each whole-body crop uses the
canonical Knight and one 0.245 ground-anchored scale. The candidate stays in
the existing main decode lane and appears only for a live South target and
an uninterrupted sequence. Moving, retargeting, or a late decode preserves
the ordinary fallback. The real engine still owns both attacks and the sword
ribbon; the first contact cel does not precede the actual strike. Run
`scripts/es4-hero-canvas-knight-basic-browser.mjs` against plain `make dev` to
verify the connected preparation, actual ribbon, and recovery in both
layouts. This is not a physical-device or release-approval result.

Other native basic packs use `scripts/es4-hero-canvas-basic-browser.mjs`
with `ES4_CANVAS_BASIC_HERO` and `ES4_CANVAS_BASIC_DIRECTION`. It binds the
exact authored source and checks a visible preparation-to-contact-to-recovery
sequence against the ordinary strike clock. The Knight also requires a real,
same-contact sword ribbon. Selecting a role or heading with no authored
source never produces proof. Preserve the existing narrower Knight South
entry as a known regression check.

Knight's Southeast hurt is independent of the South clip. Four complete
drawings keep the original steel armor, blue cape, sword hand, and leading
boot contact at 0.24 scale. Natural knee compression is authored into the
third drawing, not simulated by scaling the actor. The selected direction
uses the existing bounded hurt lane and real impact clock. Both ordinary
Chromium layouts observed all four crops after a landed hit. Run the normal
hurt checker with `ES4_CANVAS_HURT_HERO=knight ES4_CANVAS_HURT_DIRECTION=se`.

Shadowblade's separate ten-frame South run replaces the shorter fallback
only for true South travel. The existing ground line and single fitted
0.223384679 scale retain the original hood, violet blades, cloth, and body
size. The sequence has distinct heel strikes, absorption, support, toe-off
and airborne foot exchanges; the tucked blade at contact is part of the
same native full-body drawing. `ES4_CANVAS_RUN_HERO=shadowblade` with
`ES4_CANVAS_REQUIRE_ORDINARY_LOOP=1` checks the whole loop from real ordinary
Battle inputs in desktop and portrait. Physical and manual art release
checks remain separate.

Ranger and Wizard now have four independently authored Southeast hurt cels,
with an empty original left-hand bow for Ranger and the original right-hand
staff for Wizard. Each set uses a single marked leading-boot contact and fits
the same 4.5 MiB selected reaction lane. A real impact either opens on the
first decoded candidate cel or uses the ordinary fallback for that full
impact. Finishing a decode after the impact clock advances never changes
bodies mid-reaction. Run the ordinary hurt checker with either hero and
`ES4_CANVAS_HURT_DIRECTION=se`; retain the normal South regression as well.

Knight's Southeast dash uses six native whole-body drawings with the original
steel armor, blue cape, and sword grip. Both airborne frames clear the same
anatomical floor rather than being rescaled or lifted by the renderer. The
bounded dash lane now prewarms the exact travel heading and never jumps into
a different body's sheet during a live dash. The ordinary checker accepts
`ES4_CANVAS_DASH_HERO=knight ES4_CANVAS_DASH_DIRECTION=se` and still checks
the South clip by default. Both angle and acceleration are measured from
actual desktop or portrait play.

Wizard also has an independent six-cel Southeast dash. The same right-hand
staff, muted violet cloak, and body size carry from anticipation through
low glide and recovery. The lightly bent landing and original lead-foot
contact are drawn into the native cels rather than added as a render
transform. This uses the same measured directional cache and velocity
contract as Knight: run the ordinary dash checker with
`ES4_CANVAS_DASH_HERO=wizard ES4_CANVAS_DASH_DIRECTION=se`.

Ranger's six independent Southeast dash drawings keep the original empty
left-hand bow and quiver. The paired low-glide cels clear the measured
ground, and the final two cels settle over the same lead shoe instead
of scaling or sliding the character. The ordinary velocity checker
accepts `ES4_CANVAS_DASH_HERO=ranger ES4_CANVAS_DASH_DIRECTION=se`.

Shadowblade and Crimson Paladin use their own six native Southeast dash cels.
Shadowblade keeps the original matte violet hood and paired blades; the lead
shoe meets the physical ground only after both low airborne phases. Paladin
carries the same red-and-gold shield, lowered sword and normal worn halo
through the diagonal move. Both retain the real ground scale and use the
same exact, bounded travel-heading readiness check before drawing a body.

Spirit Summoner completes the six-hero Southeast dash set. Her six native
body drawings carry the original staff and sapphire collar through true
low flight and planted recovery. Southeast keeps exactly one original
directional passive familiar as a byte-matching separate layer behind
the body, never painted into the sprite or added on top of the ordinary
fallback. South retains its existing familiar. Both fit the same bounded
dash lane and use real Battle movement as their heading source.

Knight's East dash uses six separate whole-body profile drawings, with its
ordinary ash-blond profile, dusty navy cape, and original sword hand. Low
flight and landing keep the original scale and a measured floor. Real
East acceleration, not a held SE facing, selects the East body. Run the
ordinary checker with `ES4_CANVAS_DASH_HERO=knight ES4_CANVAS_DASH_DIRECTION=e`.

Knight's East Q uses twelve newly drawn planted profile cels for the live
protective ground pulse: bracing, compression, and a controlled release
through the same original body and sword hand. The body follows the true
activation clock and its East facing without changing who gets hit,
invulnerability, impact timing, or the existing VFX. Verify a real
ordinary Q/cooldown with `ES4_CANVAS_Q_HERO=knight` using the East Q browser
checker. The same checker defaults to the existing Paladin case.

Wizard's East dash uses six separate side-on whole-character drawings.
Her full-length right-hand staff and original narrow, dark violet layers
carry through the low aerial step to a stable planted recovery. Select
`ES4_CANVAS_DASH_HERO=wizard ES4_CANVAS_DASH_DIRECTION=e` to check actual
horizontal travel through the ordinary entry point.

Ranger and Crimson Paladin each have a separate six-cel East dash in the
ordinary Battle renderer. Ranger holds her bow without entering an attack
or carrying a nocked arrow. Paladin retains the shield on the left and her
sword in her right hand as her armored gait compresses and recovers. Both
use the normal horizontal dash clock and the original ground plane. Verify
with `ES4_CANVAS_DASH_DIRECTION=e` and the corresponding `ES4_CANVAS_DASH_HERO`.

Shadowblade and Spirit Summoner each use six separate native East dash cels
instead of using the four-frame running loop. Shadowblade's two carried
daggers stay in their hands during the low glide. Spirit Summoner retains
her full staff and the wind-back cloth from her ordinary East motion. Her
original East body has no overlaid familiar; the separate South and
Southeast familiars remain tied to their own directions. The ordinary dash
checker accepts `ES4_CANVAS_DASH_DIRECTION=e` for all six heroes.

Wizard's East Q uses twelve planted profile drawings for the existing Void
Collapse: free-hand rise, outward gesture, and recovery, with the right-hand
staff and original apparent body size maintained. The body follows the real
Q phase; the original damage, targeting, and game-owned visuals are unchanged.
Run the ordinary East Q checker with `ES4_CANVAS_Q_HERO=wizard` to check the
actual ability cooldown and distinguish Q from her ordinary basic cast.

Knight and Wizard use six independently authored Southwest dash cels. The
three-quarter view is drawn for this heading rather than mirroring Southeast,
so each hero keeps the original hand on the sword or staff. Their short air
beat and landing use the actual southwest travel. The dash checker accepts
all compass inputs and reads only an exact authored manifest for the chosen
hero and heading; `ES4_CANVAS_DASH_DIRECTION=sw` verifies this pair.

Knight and Ranger each have four new full-body East hit reactions, with
one planted reference and their own original equipment. Ranger never adds a
nocked arrow to recoil. Only a real loss of health starts the existing
recoil clock; a late decode never replaces a body halfway through a hit.
Use `ES4_CANVAS_HURT_DIRECTION=e` with each hero in the ordinary hit checker.

All six heroes have independently drawn Southwest dash sequences. Ranger,
Shadowblade, Spirit Summoner and Crimson Paladin retain their own original
equipment and appear at the calibrated Battle size through push-off, low
airborne movement and planted recovery. Spirit Summoner's East dash retains
the same anatomical staff hand as her canonical front view, without changing
the East footprint or adding another companion. Verify actual southwest or
eastward travel with the ordinary dash checker.

The six West dashes are sprite sheets drawn from the West view, not flipped
East sequences. Each uses six native cels and a single calibrated Battle
scale; the movement begins planted, has a short low airborne beat, and
returns to the existing ground plane. Use `ES4_CANVAS_DASH_DIRECTION=w` to
check actual West travel on desktop and portrait touch controls.

Knight and Wizard have six individually drawn rear three-quarter Northwest
dash cels. Their sword and staff remain in the canonical right hand when
seen from behind. The measured floor and low-air clearance keep the actor
aligned with its ordinary world position; the browser check uses
`ES4_CANVAS_DASH_DIRECTION=nw` and real diagonal travel.

Ranger and Crimson Paladin also have separate six-cel Northwest dashes. In
the rear view Ranger still carries her bow in the left hand, and Paladin
keeps her shield on the left and her sword in the right. Both recover on
the ordinary planted ground plane at their original Battle size.

Wizard, Shadowblade, Spirit Summoner and Crimson Paladin complete the East
recoil set. The four cels are whole bodies with the canonical equipment grip
and measured feet, played only when actual health loss starts recoil. The
Summoner's East profile does not duplicate the separate South or Southeast
companion art. Check each hero with `ES4_CANVAS_HURT_DIRECTION=e`.

Shadowblade's East run uses ten intact original side-view drawings with both
daggers in the actor frame. The canonical East strip and the East batches 24
and 26 provide the cels; they are losslessly cropped, not redrawn or flipped.
Ground points are measured per cel at the original Battle scale. For
Shadowblade's matching twin daggers, the verified West run reflects this
exact source around the same ground anchor at draw time. No mirrored files
are stored. West is a reflected playback slot, not an independently authored
source. This allowlist is run-only; West dash, attacks and Q do not borrow it.
Use `ES4_CANVAS_RUN_HERO=shadowblade ES4_CANVAS_RUN_DIRECTION=e` (or `w`)
with the ordinary run checker. The source coordinates, anchors, and source
hashes are recorded next to the East manifest for reproducibility.

Dash registration is exact per hero and true travel octant. North and
Northeast can be registered independently when authored packs exist,
without changing the current 34 dash slots or borrowing another
direction's body. Only Spirit Summoner's South and Southeast dash and
recoil can attach their existing separate companion layer. Idle and run
also select registered exact facings from the last or current real travel.
Shadowblade's verified East-to-West run is the only shared reflection;
an independent West source can take precedence. Recoil uses the real
impact clock and never treats movement or invulnerability as another hit.

A terminal sequence is eligible only after a genuine victory or zero-HP
defeat, at the actor's last displayed compass heading. The game still
settles the run, freezes combat, and starts the correct result audio
immediately. The ordinary result dialog may wait for its registered intact
Battle sequence, driven by the existing frame loop at 0.8 s for death and
1.2 s for victory. Missing registrations are immediate; reduced motion,
a hidden tab, incompatible art, a missed draw, or decode taking 180 ms
stops the presentation and reveals the result. While a real
hero is at low health, the renderer can preload an exact registered defeat
clip in unused Canvas texture capacity. Real run, dash and recoil art take
priority, and the decoded memory cap is unchanged. No terminal clip is registered yet, so the current result flow
is unchanged.
