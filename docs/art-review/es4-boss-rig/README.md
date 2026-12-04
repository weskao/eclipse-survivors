# ES4 Battle skeletal review

Run `make dev-rig` to start the development server and open
`/?es4HeroRigQa=1` automatically (use `PORT=5174` to request another port).
You can still open that URL manually after `make dev`. Enter Battle: the URL
switches on the six playable hero rigs, the four
bosses' 12 phase rigs, and the DEV skin for the five ordinary and ten faction
enemy types. This applies to normal encounters, without staging a boss or
touching the panel; the saved accessibility preference is not changed.

Owner-confirmed visual acceptance (2026-12-04): the same automatic DEV entry
also loads all ten Batch 02 authored faction death atlases. A decoded four-cell
atlas owns the fallen actor draw instead of the procedural skeletal death;
missing or malformed assets retain the original same-character fallback.
The standalone `es3FactionDeathQa=1` review and explicit manual comparison
remain available. The ordinary production route and release gate are unchanged.
The legacy five native enemy candidate tests remain separate from both faction
batches, which retain their own integrity and provenance checks.
Ordinary and faction enemies reuse their original textures and authored
frames. Their new shared skin samples travel, attack, recoil, and defeat, with
separate grounded, heavy, hovering, winged, and gel poses rather than new
hand-authored texture sets for each enemy.

The **Boss rig QA** panel is an optional shortcut to stage a specific phase.
For an explicit legacy comparison only, append `&es4BossRigManualQa=1` to
restore the previous panel behavior. Reduced Motion, assets that are not
ready, and unavailable GPU support still use the appropriate fallback. Boss
phase transitions choose their renderer on entry so a late decode cannot swap
the art mid-transition. Neither query changes production builds, gameplay,
or the ordinary camera.

The browser smoke `scripts/es4-battle-rig-auto-browser-qa.mjs` reads receipts
only after a real draw. It verifies a normal battle with the panel closed, all
15 ordinary/faction enemy types, same-actor phase progression for each boss,
and no-query, manual comparison and Reduced Motion isolation.

## Legacy comparison routing baseline


| Boss | P1 | P2, opt-in and working GPU | P3 |
| --- | --- | --- | --- |
| Abyss Monarch | Classic | Pixi prototype | Classic |
| Frost Sovereign | Classic | Pixi prototype | Classic |
| Infernal Titan | Classic | Pixi prototype | Classic |
| Eclipse Seraph | Classic | Pixi prototype | Classic |

The same-boss classic atlas handles missing textures, unavailable GPU, Reduced
Motion, and phase transformation and death. The opt-in prototype uses the actual
encounter attack ID and normalized motion state. All 25 defined attacks have
different provisional shoulder/elbow profiles with bounded angles. They do not
change warnings, release timing, collision, damage, or the game's simulation
clock. The presence of a profile is not proof that its corresponding animation
or phase has been accepted in battle.

The DEV receipt measures a nominal P2 rig scale of 285.6 CSS px. On that basis
nine of 43 selected P2 part textures fail even the preliminary unrotated
height check (Abyss torso, rear cloak, and both robe strips; Frost torso,
rear cloak, and staff; Seraph torso and rear robe). Titan passes this
dimension-only screen, not native-art or joint approval. The current nominal
torso, cloak, and staff heights require source heights of about 592, 703,
and 660 pixels respectively. Final acceptance uses per-part alpha bounds
and the maximum actual live display envelope, not this preliminary calculation.

## Seraph P1/P3: separate battle candidate preview

The exact query still leaves ordinary fights unchanged. The explicit QA staging
action selects one Seraph candidate for that one test encounter. Each candidate
requires all 12 phase-specific layers and valid manifest metadata and decoded
sizes. It never substitutes a different phase or paints a partial assembly.
The production build does not include these preview textures.

Raw 1× desktop gameplay captures cover movement, windup, release and recovery
for both candidates. Tuning corrected a floating P1 elbow and a visible P3
wing-root seam from the initial pass. The checked clips retain phase identity
and use the real battle timing. Reduced Motion, missing required images and
switching back to normal staging preserve the classic atlas. These captures
are not final visual approval: attack effects cover some arm details, the HP bar
can cover the halo, and narrow portrait framing can crop a wing at the viewport edge.
Transform and death currently use the original presentation path.

Rechecked those four poses per phase at desktop and 390 × 844 with the
new phase-specific Batch 73 rear robes. In the captured poses the back layer
stays behind the torso and follows the actor without an obvious new seam.
The same-boss classic fallback still took over when the new required robe
failed to load. This DEV finding is limited to the inspected poses and does
not cover every skill, physical display or phase transition.

## Abyss P1/P3: separate battle candidate preview

Both candidate recipes use distinct phase artwork and calibrated upper-arm
and forearm hinge anchors. P1 has no extra floating crescents; the P3
ornaments use separately pinned P3 sources behind the arms. Desktop and
390 × 844 real battle renders cover movement, windup, release and recovery;
classic restaging, reduced motion and a failing required P3 crescent were
checked. A narrow portrait can crop the P3 right crescent at the viewport edge.

The DEV recipes now pin Batch 75 for both rear cloaks and the P3 torso.
Desktop and portrait movement, windup, release and recovery were re-captured.
The updated mantle follows the body without an obvious new seam in these
samples; aborting the required new torso still paints the original atlas.

Batch 78 replaces the earlier plated P3 crescents with separate slender
magic ribbons matching the canonical phase silhouette. Both are native
original crops with exact decoded alpha. The DEV loader requires the pair,
never reflects or substitutes one of them.
These are QA_PENDING; transform and death remain classic. Do not infer approval for all geometry or animation
from the successful capture matrix.

## Titan P1/P3: separate battle candidate preview

Titan uses phase-specific shoulder/elbow and hip/knee anchors and the new
Batch 74 waist. Only the torso contains the core; a separate halo is a P3
art layer. Real desktop and portrait combat was sampled for movement, windup,
release and recovery, including reduced-motion and failed-waist fallbacks.
The checked stance and motion keep feet below the drape. A portrait can crop
the right fist during full extension, and P3 effects can obscure lower seams.
This is DEV QA_PENDING, not full visual, transition or production approval.

## Frost P1/P3: separate battle candidate preview

The Phase 1 hand and staff share a calibrated socket. The shaft can counter-
rotate locally to avoid implausible world tilt without translating away from
the gauntlet. Phase 3's canonical hands are empty; it has pinned ice-wing and
halo layers, no staff and no extra detached crystal. Batch 77 supplies the
same pale face across the hood/crown phases and separate authored boots for
both feet. The recipe fails closed if any required head, boot or other layer
cannot load.

Desktop and 390 × 844 real game renders covered movement, windup, release
and recovery in both phases. Sampled P1 grip and P3 ice-wing joints remained
connected; P3 extends near the portrait edge and HP/effects can obscure some
details. The ice wing span remains shorter than the canonical illustration.
Keep QA_PENDING until full animation, density and look acceptance.

## Unobstructed DEV face/halo review

An actually painted candidate positions its local HP bar above the live
Pixi artwork bounds rather than the classic sheet's head-height heuristic.
If there is no safe vertical room, the local bar stays out of the actor and
the standard boss HUD still shows health. All four P3 candidate bodies painted
with an overhead bar at 1× desktop CSS coordinates. Failed or unsupported rigs
and the release player presentation retain their original health anchors.

## Real phase-change fallback

All four bosses were transformed on the same living encounter through
P1 → P2 → P3 by staging the actual controller HP thresholds. The original
same-boss phase atlas painted each transformation without automatically
carrying old test-only layers into the next phase. Authored skeletal
transformation and death animation remain open.

## Experimental incoming P3 motion and real defeat QA

A separate DEV transform flag is available alongside Boss Rig QA. Only an
explicitly staged P1 actor can opt in. The same encounter pre-warms its P3
candidate while it lives in P1/P2. P2 entry remains the classic transition.
At the very first P3 frame, the renderer commits to the ready P3 candidate or
to the classic atlas; a late decode cannot pop into this encounter. If
reduced motion is on, the existing classic presentation stays in control.

The P3 candidate uses a short connected joint motion over the existing
controller transition. Titan coils at the knees, Frost and Seraph open their
own wings, and Abyss lifts its own orbits. Shoulder and elbow curves return
to neutral at the end. All four real P1 → P2 → P3 captures exercised the
incoming body in desktop and 390px portrait; some wide parts still get
cropped in portrait. The disabled and required-texture-blocked cases stayed
classic. These are `QA_PENDING` and not a production or full motion approval.

The P1→P2 preview has its own DEV switch, `es4BossEntryRigQa=1`,
in addition to `es4HeroRigQa=1` and explicit staging of the exact P1 actor.
It warms that boss's existing P2 prototype while P1 is visible. If it is not
ready on the first P2 transformation frame, that encounter retains its own
classic P2 art. The active preview uses small, connected movements in the
incoming P2 body, including the staff grip, wing roots and floating ornaments.
This does not certify P2 texture density or final seam quality, and does not
change the persisted P2 preference in a normal game.

The independent DEV hurt fixture (`es4BossHurtQa=1` plus main rig QA)
uses one ordinary nonlethal hit on an explicitly staged P1, P2 or P3 actor
while idle or moving. For the fast chained Titan P2, it uses a real poise break
after attack release. The test collects actual painted hurt and recovery frames
on the same actor and phase; it does not substitute poses, force artwork or
cross an HP threshold. Reduced motion retains the classic phase atlas.
All four P3 bosses were checked on desktop and 390 px portrait. This checks
hit-path continuity, not final motion or texture acceptance.

A separate DEV death fixture drives the ordinary combat hit path on the exact
staged actor. It does not synthesize a pose or bypass defeat effects and
cleanup. With the defeat preview off, the checked Abyss P3 scenario still paints its
own classic phase atlas, then expires. A third, separate DEV flag allows the
four candidate P3 bodies to animate on defeat only if that exact actor's rig
painted immediately before the hit. The first-frame choice stays stable;
unloaded rigs and unrelated deaths use the original presentation. Reduced
motion omits the fallen body, and cannot cause a late skeletal pop-in if
changed during the same defeat.

The existing corpse lifetime and fade remain authoritative. Connected arm,
wing, knee and accessory adjustments ease into that timing with no duplicate
body. An independent early-defeat DEV switch (`es4BossEarlyDefeatRigQa=1`) covers
P1/P2, with the same actual-hit gate and a smaller amplitude suitable for
their joint layout. A recent actual paint of the exact phase rig is required,
including for the opt-in P2 prototype; neither an older phase nor an unrelated
engagement can provide it. Each switch is isolated to its own phases. Normal
player settings keep their original paths. This is not release acceptance.

### Review the three P2 material variants in game

On the usual single-query DEV Battle route, `/?es4HeroRigQa=1`, open Boss rig QA,
pick P2 for Abyss Monarch, Eclipse Seraph, or Frost Sovereign, and select
**Preview higher-resolution rig**. The panel reports whether the high-resolution
body actually painted, or shows the ordinary phase image if the material group
is missing. Use **Classic / current settings** to reset the same boss and compare.
Infernal Titan's P2 remains the existing baseline/current-settings path. The
extra material query is optional and retained for automated capture only.

### Abyss Monarch P2 material preview

The exact staged Abyss P2 actor compares the higher-resolution Batch 71 back
cloak, Batch 72 torso and the two separate Batch 79 side robe tails. All four
are an atomic DEV group with a separate cache. A missing piece retains the
same-phase classic atlas, not a partial assembly. Arms, ornaments, battle
geometry, ordinary P2 settings, transformations and defeat are unchanged.

Each robe is redrawn independently from its exact in-battle Batch 44 reference;
no reflection or duplicate central drape. The 12 px border is compensated at
the root; both hems retain their old opaque height, with independent upper
attachment points for the gold trim. The new alpha heights are 1758 and
1803 source px (about 12.0× and 12.3× the old visible CSS height at this
nominal review size). The native transparent PNGs are the source crops;
the game uses WebP with identical decoded alpha. This is preliminary density,
not approval of the entire rig.

### Eclipse Seraph P2 material preview

The same exact-actor material switch now covers Eclipse Seraph's Batch 71
rear robe and Batch 72 torso, in their own cache. The pair is atomic and also
requires the original segmented wing set and the matching single halo/head
pair. Opaque edges are fit independently for each source, including the old
torso's unequal 20 px top and 13 px bottom margins. No texture is upscaled or
stretched. At 285.6 CSS px the new robe and torso give nominal isotropic source
densities of 4.59× and 6.67×. Their narrower silhouettes are intentional to
the source art, not a width stretch; the shoulder and wing sockets are unchanged.

Desktop and portrait comparisons sample actual move and matched
`void-fan` charge, release and recovery frames. The right wing's narrow-screen
edge clearance remains open; these checks do not approve the complete rig.
The ordinary settings, battle geometry, transformation and defeat paths remain
unchanged.

### Frost Sovereign P2 material preview

The exact staged P2 variant now loads the Batch 71 cloak and Batch 72 torso
and staff together. The hand socket uses the original screen-left middle claw
and the staff anchor sits in solid pixels at the center of the new shaft. The
staff is placed behind the gauntlet in its existing elbow container; movement
and rotation share the same hand anchor. No gameplay positions are changed.
The new cloak and torso preserve the original visible vertical span, and the
staff preserves it in its local scale. All three retain proportional native
source pixels (5.12×, 7.56×, and 7.50× nominal at the P2 review size).

Desktop/portrait review compares the same `glacial-ring` motion and movement.
Missing staff or reduced motion falls back to the same-phase classic image.
The preview does not replace P2 transition/death routes or the ordinary
opt-in prototype, and is not approval of the complete rig.

## High-resolution P2 transition and defeat

For an explicitly staged P1 candidate, the entry and material review gates
together warm the pinned P2 recipe, not its earlier prototype cache entry.
The first actual P2 frame chooses the matching high-resolution rig or its
own classic phase art. That choice is retained into ordinary attacks; late
textures cannot cause a renderer swap after an atlas transition. The early
defeat gate reuses the exact variant most recently painted for that actor.
Missing a torso falls back to the matching atlas for entry, live body and
defeat, even if the persisted skeletal preference is on.

On desktop and 390 CSS px portrait, the real P1→P2 reveal, normal live body,
and P2 defeat were exercised on the same actor for Abyss, Frost, and Seraph.
The fixture crosses the existing phase threshold and then uses the standard
hit, cleanup and fade paths. A separate nonlethal hit uses the same pinned
recipe before impact, during recoil and after recovery in both viewports. This is evidence of renderer continuity, not
approval of every pose or a production activation.

## Portrait framing comparison

The DEV panel's **Wide inspection view** shows more of the live Battle Scene
without restaging or moving either actor. The zoom is fixed for the viewport:
it does not pump or track limbs across poses. The normal camera stays the
default; collision, damage, telegraphs, phase thresholds and timing do not
change. Closing the panel leaves the view in place so neither the controls
nor the inspection overlay occludes the sprite.

The paired original/center/wide browser captures use the same encounter,
attack and normalized motion. They record a conservative quad envelope,
including transparent pixels; these are not exact silhouette margins. At
320 CSS px the original Seraph P2 preview crops visible wings, and merely
centering it transfers some loss to the other side. The fixed wide view
kept the complete quad in the sampled Seraph `void-fan` windup, release and
recovery (about 21 px minimum horizontal clearance). This is a DEV
inspection aid, not a change to normal combat or approval of all motions.

## Decoded native-density check

An offline-in-browser probe decodes the same pinned sprite sources used by
each DEV preview and measures the actual Pixi transforms without inspection
zoom. It samples all eight pose types, both movement directions, and every
attack assigned to each boss's phase. The two texture axes are measured
independently; rotating a narrow panel does not manufacture extra resolution
requirements from its screen-aligned bounding box. All 143 distinct active
attachments across the 12 phase recipes passed the 3× minimum in this probe.
The tightest was Abyss P3's halo (about 3.08×). This verifies source density at
the intended 1× rig scale, not edge joins, appearance, or physical-device
performance.

## Joint continuity

The decoded-alpha probe found that Titan P2's generic right-hand pivot sat
outside the original cuff, and that seven other review recipes had shoulder
pivots outside opaque contact with the chest. The DEV-specific corrections
anchor those eight recipes to the actual armor; they do not change production, resize textures, or change the game's motions or hits.
The three replacement P2 kits remain distinct from their original P2 materials.

The Titan P2 hip pivots also now join the upper legs at opaque contacts.
All 12 review recipes passed the contact check on both shoulders and elbows,
plus Titan hips and knees, segmented wing folds, and the Frost staff grip
where present. The probe
samples 300–375 poses per recipe at the unzoomed scale. It measures overlap,
not hidden seams, the feel of a transition, or physical-device performance.
Use the uninterrupted real-canvas captures alongside the probe, including the
whole windup, release, recovery, and handoff to the next pose.

## DEV Battle acceptance evidence

- All four bosses and 12 phases are available from the single-query review
  panel. The actual encounter ran all 32 phase/attack combinations in both
  desktop and 390 px portrait Chromium, with 192 live windup, release, and
  recovery samples. No inspected portrait shot in wide mode clipped the
  measured texture quads.
- 24 uninterrupted live canvas captures cover one complete cast and
  recovery handoff in each phase at each layout. The rig remained the body
  renderer across those handoffs. The restrained wide framing is a DEV
  inspection option, not a production camera change.
- Both phase changes were re-checked on the same live actor for all four
  bosses, in both layouts, with the three higher-resolution P2 variants
  and the existing Titan recipe. Hurt, defeat, and same-boss atlas
  fallback were verified separately using actual encounters and hits.

The contact and density probes and live scene checks cover development
review. They do not measure physical-device performance or enable the
review rigs for ordinary play.

## Continuous Battle motion review

The staged rigs now follow actual pursuit distance rather than a fixed walk
timer. Titan and the Frost phases with separate boots alternate planted and
lifting feet; cloaked and winged silhouettes use less sway and a distinct glide.
Movement eases in and out while the encounter is recovering, instead of waiting
for the presentation state to switch to `move`. The release stays on the actual
attack frame, and neutral recovery no longer starts a second generic cast.
Normal hits and the longer poise break use a short recoil, then ease back into
the next motion without altering health, collision, or encounter timing.

Run `scripts/es4-boss-rig-battle-motion-browser-qa.mjs` against the DEV server
with Playwright. It records a real windup, release, moving recovery, nonlethal
hit and settle in one clip per phase. Set `BOSS_RIG_QA_VIEWPORT=portrait` for
390 × 844. To check the articulated sockets with the same movement sampler,
run `scripts/es4-boss-rig-contact-browser-qa.mjs` with
`BOSS_RIG_BATTLE_MOTION=1`. These are DEV review settings; they do not
change the production body renderer or enable the QA rigs in normal gameplay.

## Candidate art and next gate

- Batch 69 Frost P3 has four WebP attachments with matching SHA-256, decoded
  dimensions and alpha bounds. These are candidates, not runtime textures.
- Batch 70 reauthors all eight Seraph P1/P3 upper and lower arm attachments
  using the exact battle-phase identity and Batch 50 attachment geometry.
  Opposite-side duplicates were rejected and regenerated with distinct outward
  shoulder points and correctly oriented exposed thumbs. The eight WebPs retain
  their native cropped alpha bounds, with no resize and a 12 px transparent
  guard. Their original PNG provenance, decoded dimensions and hashes are in
  each phase manifest. All eight are `QA_PENDING`: high source resolution is
  not a substitute for calibrated fit and natural motion.
- Batch 71 provides original-resolution P2 rear-cloth candidates for Abyss
  Monarch, Frost Sovereign and Eclipse Seraph. Their actual alpha heights
  (1077, 1117 and 1003 px) exceed the preliminary 703 px height floor.
  Abyss, Seraph and Frost have separate DEV material previews. Keep the independent robe/wing
  layers and re-check the assembled silhouette, overlap and flex before
  choosing whether to use them.
- Batch 72 provides four matching higher-resolution P2 review parts: torsos
  for Abyss, Frost, and Seraph, and Frost's complete staff. Each passes the
  appropriate nominal source-height screen. Their production route is not
  changed; Abyss, Seraph and Frost are wired in separate DEV material previews; the Frost shaft has a calibrated claw socket.
- Batch 73 supplies two matching Seraph rear cloth layers for P1/P3
  (1011/1072 px of source alpha height). The silhouette aspect differs from
  the softer Batch 47 predecessors by under 3%, with no interpolation or
  replacement of phase-specific material.
- Batch 74 adds two phase-specific Titan waist candidates. P1 avoids a
  second molten core at the hip. P3 deliberately includes a taller molten
  front drape instead of the short original candidate waist. They still
  need in-game hip, knee and foot clearance checks before wiring.
- Batch 75 reauthors Abyss P1/P3 back cloaks and P3 torso, and Batch 76
  reauthors two Frost P1/P3 back cloaks against the actual phase art.
  These pass preliminary original-alpha height and exact decoded-alpha
  checks. Both batches are pinned only in the explicit P1/P3 DEV previews,
  not in the production or ordinary opt-in prototypes.
- Batch 77 adds two faced hoods and four independent greaves for Frost P1/P3.
  Material, handedness, source alpha, dimensions and SHA-256 are recorded per
  phase. The two DEV recipes pin these exact sources, not the faceless studies.
- Existing P1/P3 art is spread across independently authored batches. Identical
  part names do not imply compatible seams, scale or handedness. For example,
  the older Seraph P1/P3 arms have only 108–184 × 212–225 authored alpha pixels.
- Before adding a phase to the rig registry, review one complete same-phase
  assembly and each articulated joint. Record the original alpha region, pivot,
  overlap and maximum runtime width and height for each attachment. Require
  the alpha region in both axes to cover at least three times the measured
  1× display dimensions. Do not install an unmeasured phase as a runtime rig.
- Confirm distinctive in-game skill motion, transformation, death, depth order
  and fallback at desktop and mobile sizes. Technical browser screenshots do
  not substitute for visual acceptance or physical-device performance testing.
