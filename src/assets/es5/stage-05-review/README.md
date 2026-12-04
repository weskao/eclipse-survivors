# Stage 05 evolved faction battle review

Three native 1536×1024 source sheets were authored against the exact existing Battle Scene bodies. Six unscaled integer crops were assembled in the canonical horizontal order and encoded with Polytool `towebp -c -q 92`. Source and WebP SHA-256, frame rectangles, silhouette bounds, and stable world anchors are recorded in `manifest.json`. Visible alpha is inside every cell; no body detail was interpolated or upscaled. Source PNGs remain outside the runtime tree. The final two strips are byte-for-byte restorations of retained assets; their original source crop coordinates are not asserted.

| Candidate | Canonical base | Native WebP | Battle draw |
| --- | --- | --- | --- |
| Void Walker | Phantom | 2736×456 | 152×152 |
| Molten Bomber | Fire Imp | 2556×426 | 142×142 |
| Frost Weaver | Frost Wraith | 2988×498 | 166×166 |
| Ragebreaker | Berserker | 3096×516 | 172×172 |
| Astral Artillery | Crystal Sentinel | 3564×594 | 198×198 |

Run `pnpm dev:es5`, select 進化魔物試玩 (Evolved enemies), and press Start in the existing lobby. This launcher disables the cloud emulator. This uses real D2 faction encounters, combat timing, warnings, contact damage, and rendering. The preview starts only after all ten evolved atlases have decoded and passed their dimension checks. A missing, failed, or wrongly-sized atlas stays on the menu rather than misrepresenting that variant; ordinary actors always retain canonical art. The compile-time production build excludes the route and all review WebPs.

These are **QA_PENDING**. All five identities still require normal-speed motion, pressure, mobile/physical-device and final art acceptance. This does not promote them to production or change balance, spawn selection, rewards, or progression outside the isolated review.
