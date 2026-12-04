# Plague Carrier & Shield Guardian living poses

Developer review art, not a production replacement or art approval. Each atlas has seven independently illustrated, right-facing poses. Index order is move A, move B, windup, attack, recover, phase, hit. The bottom-right cell stays empty. Do not sample death from either sheet. No new collision shapes, damage timings, or telegraph graphics.

| ID | logical cell | grid / native atlas | drawn cell | alpha-128 baseline (exclusive) | density |
|---|---:|---|---:|---:|---:|
| plague-carrier | 640 | 4×2 / 2560×1280 | 176 | 568 | 3.64× |
| shield-guardian | 672 | 4×2 / 2688×1344 | 198 | 569 | 3.39× |

The original living six-pose master, original body strip and unmodified Battle reference hashes are in each JSON. New ImageGen source pairs were authored at 1774×887; each figure owns one 887×887 half. All transfers into the atlas are uniform reductions, never enlargements. Art is grounded to each species' existing rendered footline; torso registration constrains distracting stage-to-stage lateral movement. Preserve the existing renderer's authored-facing convention (not distinct left-facing art).

The Plague Carrier retains its cowl, green eyes, toothed mouth, strapped sack, green hip vial and clawed hands. The Shield Guardian has the same blue closed-helm eyes, blue tabard, diamond-inlaid shield at screen right and mace at screen left. The lunge follows the carrier's claw reach and the guardian's shield lead. The extra hit frame is an actual recoil illustration, not a duplicated action pose. Rendering the status or poison zone and shield release effect remains separate from the body.

[Nominal 1× comparison: six historical frames and seven new poses](../../../../../../../docs/art-review/es4-enemy-rig/faction-living-plague-shield/one-x-review.webp). Encoded with Polytool's isolated `towebp -c -q 94`. SHA-256, native source crops, alpha-128 bounds, dimensions, right-facing owner, registration, margins, and per-pose alpha hashes are in each JSON. Chromium and WebKit decoded each WebP and their Canvas cropped alpha hashes matched the seven staging crops, including antialiased edges. No claim of lossless RGB or artistic release acceptance.
