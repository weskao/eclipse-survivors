---
paths:
  - "src/game/render/**"
  - "src/assets/es2/production/heroes/**"
  - "scripts/*hero*canvas*"
  - "docs/art-review/hero-canvas-migration.md"
---

# Whole-frame hero animation in Battle Scene

## One actor, one complete drawing
- For all six heroes, implement new motion as full, consecutive authored drawings painted by the real Battle Scene's existing Canvas 2D actor pass. Draw exactly one body image crop per world frame. Do not add articulated body parts, skeletal animation, deformable portrait slices, or overlapping full-body silhouettes for transitions. A held portrait or repeated translated still is not an animation clip.
- Use existing pose, facing and action phase from gameplay. Match the timing of actual controls and owned effects rather than creating a second animation, input, or combat loop. Weapon and clothing are part of each new full-character drawing; game-owned released projectiles and VFX stay independent. A held arrow or charge must never remain in release/recovery artwork once the real projectile exists. Preserve collision, movement, targeting, and attack timing. If a hero attacks faster than the default artwork cadence, fit only the drawn preparation and recovery into the effective basic cooldown. The first release cel must still align with the actual attack/projectile tick, and an incomplete decode or interrupted animation must keep the normal fallback.
- A pending, missing, malformed or failed sheet must not swap the hero, facing, or weapon. Hold the same-character directional frame when present, otherwise use its same canonical fallback. Keep classic legacy art only until equivalent whole-frame replacements are verified. Reduced-motion mode should select a readable intact pose, not rapid frames or extra motion. Old skeletal review results do not count toward this feature.
- On a one-shot action, choose the complete candidate or the complete ordinary fallback at the first real action tick. Never swap to decoded page crops halfway through an impact, cast, or dash. Use the existing gameplay/recoil clock and keep the cache bounded to the selected exact hero and direction.
- Capture visual Q facing when the real Q activation succeeds and keep that octant through the authored body sequence. Ordinary auto-attacks may still retarget; do not write back to their aim. Verify the actual Q/cooldown, not merely the `cast` pose of a regular spell.

## Match the real Battle reference
- Check and reuse compatible existing drawings before creating art. Match the original Battle Scene hero's face, anatomy, armor, weapon and handedness, silhouette, and apparent on-screen size. The classic baseline actor slots are Knight 108×134, Ranger 111×144, Wizard 117×147 CSS pixels; those are draw slots, not measurements of opaque art. Compare each hero with its own original reference at 1×; don't force different heroes to the same height.
- Trace the grip to its shoulder rather than judging handedness by screen position. If an older side-facing source conflicts with the hero's canonical front-facing equipment, use the canonical grip when redrawing that direction.
- Each sequence uses one calibrated Battle scale; position each crop with its measured anatomical anchor. Keep planted soles on the original ground plane. Preserve authored movement such as natural knee bend, airborne dash or a fall, not arbitrary per-frame rescaling or a height jump on a direction change. Cloak, staff, sword, ambient glow, or stray alpha pixels are not proxies for crown-to-boot height or foot contact.
- Terminal death and victory keep the original Battle ground throughout; no below-silhouette clearance for these crops. Measure the actual support point as the character settles. All eight directions are required for both actions.
- Check across the whole native archive for copied or reflected complete sequences. A legitimately shared transition cel is not a reused full motion; a copied sequence cannot earn another native slot by reordering the cels or changing its filename.
- Preflight split source sheets together. Moving or mirroring the same visible drawing into a second sheet does not add a cel to the same animation. Still inspect near-copies, timing, and equipment by eye.
- Leave `cosmetics` out of body-only action manifests; an empty array still declares an overlay. Summoner South/SE dash and hurt use their own existing familiar layers, not a shared overlay for every facing.
- Follow the native-source and safe-facing rules in [character-art-3x.md](character-art-3x.md) and [character-directions-atlas.md](character-directions-atlas.md). Use authentic native detail, lossless transparent staging and safe gutters. Verify source hashes and decoded crops using the preflight mentioned in the [Canvas migration](../../docs/art-review/hero-canvas-migration.md). Passing preflight never approves a clip's identity, timing or visuals.

## Verify through the player's entry point
- QA and delivery use the plain `make dev` Battle Scene, without query arguments. Use the ordinary Battle sprite as the visual reference; never draw from or count the output of `/?es4HeroRigQa=1`. Cover idle, run, basic and its needed prep/release/recovery, Q, dash, hurt, death, and victory for each hero and all eight screen directions. Ranger's bow draw/release and staff heroes' casts use their own readable whole-frame actions.
- One of the 384 slots is complete only when the authored sequence, timing, source, 1× size, ground contact and equipment pass, and actual desktop and portrait Battle playback are both verified for that hero, action and facing. Track placeholders and short provisional clips separately. Record physical-device and manual release gates separately from automated emulation; don't imply final release from a build or smoke test.

### Horizontal movement
- Left/right reversals must reuse both ready full-body directions when the decode budget permits. A brief idle or real action must not discard the horizontal gait cache or display another hero's art.
- Keep the gait driven by actual travel and the hero's original proportions and ground anchor. Check contact, weight transfer, stop/start and repeated reversals at real speed; a complete cel count alone does not establish a natural stride.
- A pending basic attack may not replace a horizontal Canvas run with a differently posed legacy body. The actual release and other confirmed actions still keep their own facing and timing.
- If a moving horizontal basic has no ready whole-body action, retain the actual travel stride rather than switching to a planted legacy actor. Preserve the real projectile, attack clock, and any available native basic. Never apply this fallback to Q, hurt, dash, or terminal poses.
