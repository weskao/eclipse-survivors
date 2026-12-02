# ES4 Hero Skeletal Animation — Batch 100: Crimson Paladin N knee overlap review

Target branch: `feature/es4-adventurer-hall-skill-ecosystem` only.

**QA_PENDING.** One new generated back-facing leg armor candidate (1024×1536 RGBA), compared to the Batch 98 original north-facing Paladin reference. Two overlapping native-pixel crops: upper leg 349×728, lower leg 349×796, shared 60px overlap and provisional source knee socket (510,725). No resampling/mirroring. Minor low-alpha fringe outside crop is discarded; core alpha ≥8 is retained. The original visible pixels, shield, sword and body remain unchanged. Armor seams, proportions, color and anatomical joints are not approved. The two crops are not independent authored parts and must not be treated as complete native 3× rig or production art. Shadowblade image generation yielded a display board and was rejected. Existing Batch 99 Shadowblade candidate remains accessible.

## Import

```bash
git switch feature/es4-adventurer-hall-skill-ecosystem
export GIT_PAGER=cat PAGER=cat GH_PAGER=cat
/bin/bash -c "$(/usr/bin/unzip -p "$HOME/Downloads/es4-heroes-batch-100-leg-review.zip" import.sh)"
```

Requires existing `towebp` executable, Python3 + Pillow, Node, Git, unzip and shasum. Checks branch, remote, clean tree, ZIP, checksums, tests, fast-forward pull, original reference Git blob, the 10 existing Paladin Batch 98 WebP hashes and Batch 99 underlay. Uses `towebp -q 100 -c` in isolated temporary directory; validates WebP dimensions and exact decoded alpha, writes hashes, commits only two WebP files, manifest and review files. No unrelated deletions, no force push. Original ZIP stays in Downloads, temporary PNGs are removed on exit. Existing destination is not overwritten.

## Review

Run `make dev-unlocked` and open `/docs/art-review/hero-batch-100/preview.html`. Choose Crimson Paladin / N, joint mode, check Paladin leg candidate, and scrub phase or play. Both crops share knee position and scale, each follows the corresponding existing proximal/distal rotation. Underlays appear behind original visible parts; rest/reduced-motion/other heroes and directions remain original. Shadowblade Batch 99 torso underlay can also be reviewed. No runtime render path changes or new dependency. These are diagnostic poses, not authored gait. Remaining work: anatomical pivot and occlusion approval, separate hidden arms/hips/legs/cloth, exact facing sources, full-body rig integration and real-browser/performance acceptance. Local tests cover joint geometry and conversion with Pillow; actual macOS converter and PixiJS rendering remain unverified.
