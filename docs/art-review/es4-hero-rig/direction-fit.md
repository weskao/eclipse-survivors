# Eight-direction hero fit (DEV Battle)

Direction changes should reveal a profile of the same hero, not a different
body size. Compare the regular Battle reference and all eight review facings at
the same actor origin. Use the opaque crown-to-boot extent and the pelvis/sole
center; do not fit to a bowstring, sword tip, VFX or an airborne cape. Normal
foreshortening and movement remain visible.

| Hero | Calibration and preservation |
| --- | --- |
| Knight | Keep crown-to-sole stature at 126.6–128.1 CSS px. Fit heads individually to about 22.1–23.4 CSS px wide and 33.4–34.0 CSS px high. Bring the broad north shoulder silhouette down to 67.3 px (south is 64.9 px). Keep the authored pose perspective and planted markers. |
| Ranger | Keep 133.5–135.3 CSS px stature; align upper-body center and foot plane. Restore the cut NW cape edge, and match the original olive/ash tones on the N cape and hair. |
| Wizard | Keep 140.7–141.3 CSS px stature without moving the ground anchor. |
| Shadowblade | Match articulated body size to the original E/W run and illustrated side body. The neutral silhouette is 105.2–106.5 CSS px. Each original run track has a median around 105 px; keep the original crouch and tuck keys. |
| Spirit Summoner | Keep 132.5–133.7 CSS px crown-to-boot stature. Fit oversized rear hood/hair as one surface and keep the same painted face, pose geometry, and staff grip. The waist dress trails separately from the arm swing. |
| Crimson Paladin | Tighten height to 125.7–128.2 CSS px and align the NW facing to ~127 px, leaving its gold crown, shield, cape and planted-foot anchor intact. |

An adjacent turn may keep drawing the previous, same-character locomotion for
up to 85 ms while its exact atlas decodes. Attacks, cast, prep, hit, dash, and
non-adjacent turns do not borrow an old direction or weapon pose. A slow or
failed decode falls back normally; no additional atlas is preloaded.

The six native rigs are checked against their decoded art, not the transparent
image margins: the eight crown-to-sole measurements per hero must stay within
2.8 CSS px. The Shadowblade strip has a separate size/ground check that
preserves tuck and crouch poses. Run both with
`python scripts/test_es4_hero_direction_fit.py`.

Run the real keyboard/joystick ring with the Vite DEV server and
`ES4_HERO_RIG_TURNS=1 node scripts/es4-hero-rig-browser-qa.mjs`. It holds
one movement gesture through all eight headings and back to the start,
observes the real movement, verifies a settled owner for each direction,
checks that the touch HUD stays on screen, and verifies the device-appropriate
cast prompt. This is separate from the live hit, dash and Q cases in the same
Battle runner. Browser viewport emulation is not physical-device sign-off.

## Running and weapon use

These changes are limited to the DEV Battle review route. Plain Battle art,
gameplay timing, physics, damage and target selection are not changed.
Individual weapons keep the same grip and silhouette across all directions;
natural rear occlusion and projected wrist rotation remain.

| Hero | Running carry | Weapon action |
| --- | --- | --- |
| Shadowblade | Keep original E/W run including the reflected W profile. Other six angles use the fitted articulated gait and attached daggers. | Twin-dagger contact, secondary follow-through, and the three-beat special rather than an idle hand slide. |
| Ranger | Canted longbow attached to the same hand. | Draw hand pulls the cord and follows through; Starfall's displayed arrows leave the painted bow. |
| Knight | Sword carried diagonally with tip above the support plane. | Directional sword sweep led by the hilt through preparation, contact and recovery. |
| Crimson Paladin | Diagonal sword and braced shield; back cape reveals footfalls without shortening the resting cape. | Raise the left shield, then swing the right sword through the release. |
| Wizard | Same forward-canted staff with projected north/south steps. | Visible staff thrust and recovery on a bolt, larger staff sweep during Q. |
| Spirit Summoner | Same forward-canted staff; crown and shaft share the grip. | Lift to guide the basic wisp, longer ritual lift during Q. |

The review reserves lower-body stride when preparing an attack while still
moving. Basic projectile artwork eases from the hand/staff marker to the
unmodified gameplay tracer; Starfall's visual-only launch is latched per cast.
Reduced-motion and reduced-effect settings retain their existing ownership.

For browser QA, use the continuous-turn runner from above and the exact-matrix
filters in `scripts/es4-hero-rig-browser-qa.mjs` with the running Vite DEV server.
Use actual in-Battle inputs on desktop and viewport-emulated touch; verify
visible weapon ownership, not only that an image file decoded.

## Forward, rear and diagonal gait

Shadowblade’s east and west keep the existing painted run sequence. All eight facings retain their reviewed character textures. The other six
angles use the same articulated artwork for running and combat, including
Shadowblade, instead of switching to separately painted run-only characters.
The ground contact marker on each boot is sampled from actual traveled
distance: a planted sole moves opposite the actor at the actor's speed, then
the leg folds and the sole clears the ground during the swing. The thigh and
shin are fitted as a connected pair with bounded depth projection. Support
the weight shift at the hips rather than stretching the whole silhouette.

Heads counterbalance the torso; free arms counter-swing while the arm holding
a shield, bow or staff uses a smaller swing. Equipment is still attached to
its authored hand joint. Cloth gets a delayed spring-like cycle with the
same projection on adjoining painted panels; limb-mounted lining inherits
the re-fitted leg. Sword, staff and bow sockets, cast timing, collision,
speed and the production render path are unchanged.

`hero-run-projection.test.ts` checks six directions per hero, planted contact,
joined limbs, stride wrap, and exclusion of the accepted side profiles.
The browser gait matrix observes the actual decoded native renderer and real
movement inputs on the Battle route.

### Live turn continuity

Switching octants during a held run keeps full locomotion weight on the first
frame of the new atlas. Starting and stopping still ease into and out of the
stride. Shadowblade's non-side sprint leans into the diagonal travel, lowers
the torso in front/rear views, and keeps both daggers in their painted grips.
The hem trails behind the shoulder without changing head size or boot contact.
The original east/west frames are unchanged. Check the running body at actual
Battle scale in addition to atlas and pose tests.
The two staff carriers cant the complete staff around the grip while moving.
Crown and shaft remain joined; casting still uses the authored aim.

### Character proportions, moving fabric and dagger carry

The Knight keeps the same painted head and collar; fitting only the head crop
respects the original armor and standing contact. Running capes are pinned at
the clasp and use a delayed traveling wave toward the hem, with one articulated
cloth profile for each of the five cape-wearing heroes. Wind follows continuous
steering rather than instantly reversing when the new facing atlas is shown.
Spirit Summoner has a waist-mounted dress and train, not a shoulder cape; its
existing skirt, seams and leg-mounted hems retain their own movement.
Shadowblade’s side frames remain the original run sequence, already painted
with cloth follow-through. The other six use opposite-leg elbow drives, depth
projection on the front and back, and separate wrist roll around each existing
grip. Rear angles keep the painted far-arm occlusion; the run never changes
attack ownership, travel distance, or weapon slots.

#### Follow-up paint and silhouette review

* Ranger SW/W/NW keep the cape pinned at the clasp, but the outer panel sits
  lower and closer to the body, both while still and in the wind. The other
  facings and other heroes do not inherit this correction.
* Wizard's empty palm relaxes and swings near the hip during idle/run instead
  of holding a casting pose. Each action has deliberate preparation, release
  and recovery as appropriate; spell timing and the staff grip are unchanged.
* Spirit Summoner's S/SE/SW face paint looks along the respective facing.
  E/W remain the original profiles, and rear views retain the original hair
  and crown with no visible face.

### Current-revision Battle coverage

Summarize the normal exact-direction journals (not the original-vs-native
comparison journals) to count a slot only once it passes on both desktop and
portrait Chromium at the same clean commit:

```sh
node scripts/es4-hero-rig-progress.mjs artifacts/es4-hero-rig-browser/review/*-cases.jsonl
```

The report separates passing device cases from the 480 paired hero/direction/
state slots. It rejects stale or dirty journals and exact results contradicted
by a failure. This is a development coverage metric, not a substitute for
visual identity and scale comparison, other browser profiles, physical devices,
or production allowlist approval.

### Production-format atlas staging

Before device sign-off, inventory and stage candidates outside the checkout:

```sh
python3 scripts/es4-hero-rig-production-candidate.py
python3 scripts/es4-hero-rig-production-candidate.py \
  --manifest docs/art-review/es4-hero-rig/spirit-summoner/se/manifest.json \
  --candidate-dir /tmp/es4-summoner-se-candidate --allow-two-pages
python3 scripts/test_es4_hero_rig_production_candidate.py
```

Only exact decoded RGBA tiles are relocated or deduplicated. The body scale,
crop dimensions, pivots, anchors, angles, paint order and provenance remain
unchanged. A facing may need two pages; neither can exceed 1024×1024. The
renderer reserves both pages before decoding against the existing 12 MiB
aggregate cache limit. It draws the original body until both pages are ready,
and evicts or rejects the pair together. Staging stays `QA_PENDING` and does
not write a production import. A separate review of the actual Battle scale,
motion and physical-device behavior is required before adding any approved
entry to the default-off catalog.
