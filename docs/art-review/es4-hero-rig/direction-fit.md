# Eight-direction hero fit (DEV Battle)

Direction changes should reveal a profile of the same hero, not a different
body size. Compare the regular Battle reference and all eight review facings at
the same actor origin. Use the opaque crown-to-boot extent and the pelvis/sole
center; do not fit to a bowstring, sword tip, VFX or an airborne cape. Normal
foreshortening and movement remain visible.

| Hero | Calibration and preservation |
| --- | --- |
| Knight | Keep crown-to-sole stature at 130.5–131.4 CSS px while retaining lateral perspective. |
| Ranger | Keep 133.5–135.3 CSS px stature; align upper-body center and foot plane. Restore the cut NW cape edge, and match the original olive/ash tones on the N cape and hair. |
| Wizard | Keep 140.7–141.3 CSS px stature without moving the ground anchor. |
| Shadowblade | Match articulated body size to the original E/W run and illustrated side body. The neutral silhouette is 105.2–106.5 CSS px. Each original run track has a median around 105 px; keep the original crouch and tuck keys. |
| Spirit Summoner | Keep 132.5–133.7 CSS px crown-to-boot stature. Keep the same painted robe, summon motion and fall contact. |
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
| Shadowblade | Registered original seven clips (including a true reflected W run), matched to the native silhouette height; held daggers travel with the hands. | Twin-dagger contact, secondary follow-through, and the three-beat special rather than an idle hand slide. |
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
