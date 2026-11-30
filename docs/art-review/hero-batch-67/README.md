# ES4 Hero Batch 67 — rejected generation review

Target: `feature/es4-adventurer-hall-skill-ecosystem`

Reference commit: `dfff39057c0b4ba7a94945fec4e02b3ea4a545e8`.

Original Spirit Summoner portrait: `src/assets/es2/production/heroes/spirit-summoner-portrait@3x.webp` (Git blob `a13cba0811ba3f969e29aaa0049f93b5162e0cbb`). Battle reference: `spirit-summoner/candidates/run-e-2026-11-26-batch-25/run-e-4frames@3x.webp` (blob `55a0122b0719a341433be6b8265869dc271c93c6`). Direct image conditioning was not verified.

Eight outputs were generated, none accepted. Seven original PNG files are retained for offline review. The first output had an extra foot and its filename was overwritten. No resized or runtime frames are supplied. Do not import rejected PNGs or convert them to WebP for the game. `import.sh` verifies the package and commits only this README and review.json to docs/art-review/hero-batch-67, then pushes only ES4. It requires a clean ES4 worktree. No existing art is modified.

## Rejection log

- `rejected/01-paladin-no-halo.png`: 非本輪指定英雄，且缺原版光環及紅髮帶。
- `rejected/02-summoner-teal.png`: 白花冠、青綠色服裝與法杖造型偏離原版。
- `rejected/03-paladin-laurel.png`: 非本輪指定英雄，髮飾、鎧甲及盾徽不同。
- `rejected/04-summoner-white-flower.png`: 白花冠、鞋及法杖偏離原版。
- `rejected/05-shadowblade-hood-down.png`: 非本輪指定英雄，兜帽未戴上，新增臉部疤痕。
- `rejected/06-summoner-purple.png`: 紫白服裝、白花冠及鞋偏離原版。
- `rejected/07-paladin-missing-halo.png`: 非本輪指定英雄，光環缺失及裝備偏差。

## Remaining

- [ ] Spirit Summoner SW: opposite-foot contact and passing poses, using original identity.
- [ ] Confirm identity and consistent equipment across all existing candidates.
- [ ] Verify anchors, animation continuity, runtime integration and CI.
