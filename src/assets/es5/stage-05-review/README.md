# Stage 05 evolved faction battle review

Three native 1536×1024 source sheets were authored against the exact existing Battle Scene bodies. Six unscaled integer crops were assembled in the canonical horizontal order and encoded with Polytool `towebp -c -q 92`. Source and WebP SHA-256, frame rectangles, silhouette bounds, and stable world anchors are recorded in `manifest.json`. Visible alpha is inside every cell; no body detail was interpolated or upscaled. Source PNGs remain outside the runtime tree.

| Candidate | Canonical base | Native WebP | Battle draw |
| --- | --- | --- | --- |
| Void Walker | Phantom | 2736×456 | 152×152 |
| Molten Bomber | Fire Imp | 2556×426 | 142×142 |
| Frost Weaver | Frost Wraith | 2988×498 | 166×166 |

Run the existing `make dev-unlocked` and open `/?es5Variants=1` with Hall enabled and no cloud emulator. Then Start normally in the existing lobby. This uses real D2 faction encounters, combat timing, warnings, contact damage, and rendering. The query does not unlock any content. A missing, failed, or wrongly-sized evolved atlas falls back to its original counterpart; ordinary actors always retain canonical art. The compile-time production build excludes the route and all review WebPs.

These are **QA_PENDING**. Ragebreaker and Astral Artillery still use the canonical fallback. All five identities still require normal-speed motion, pressure, mobile/physical-device and final art acceptance. This does not promote them to production or change balance, spawn selection, rewards, or progression outside the isolated review.
