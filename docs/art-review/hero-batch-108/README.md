# ES4 Hero Batch 108 — Crimson Paladin NE rear-quarter candidates

Six new native-pixel PNG candidates, extracted from the provided ImageGen source sheet. No upscaling or horizontal reflection. The original heroine has copper-red braided hair, silver-gold plate armor, a crimson embroidered cloak, a golden halo, left-hand shield and right-hand sword. Inspect the actual registered batch-14 NE/NW run atlases and earlier batch-10/11 rear-quarter references (pinned in manifest). The registered NE sprite has a more front-facing view than these new parts. Do not substitute the current rig or sprite using this batch; use the new artwork as occlusion-reference candidates only. NW attempts were rejected for wrong character identity. Armor ornament, gauntlets, second leg, separate equipment, anatomical side, joint overlap and native 3x display envelope are still pending. Every part is QA_PENDING and native3x=false until measured and approved.

## Import
From the repository root on `feature/es4-adventurer-hall-skill-ecosystem`:

```bash
script="$(/usr/bin/unzip -p "$HOME/Downloads/es4-heroes-batch-108-paladin-ne-review.zip" import.sh)" && /bin/bash -c "$script"
```

Uses the owner's bare `towebp` command, validates source hashes, WebP alpha and dimensions, and commits/pushes only `docs/art-review/hero-batch-108/`. Requires Python 3 + Pillow. Raw PNG files stay in ZIP, not Git. Existing batch directories and production art remain untouched. If push fails after commit, inspect the local commit and retry `git push origin feature/es4-adventurer-hall-skill-ecosystem`. Do not force push. The destination must not already exist; do not delete previous assets to retry without inspecting them.
