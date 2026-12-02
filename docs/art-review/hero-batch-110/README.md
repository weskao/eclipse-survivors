# Hero Batch 110 — Knight N / Crimson Paladin NW equipment

QA_PENDING, review only. Reference HEAD c7bb053425096d5af3be3b107e8518b885720928. Knight source `src/assets/knight.webp`; Paladin source Batch 45 NW a01. Nine Knight north-facing parts and five Paladin equipment candidates, original pixel crops from two generated sheets, isolated alpha and 12 px padding. No resizing, no mirroring. Paladin shield emblem differs from the original sun motif; grip and shield-arm assemblies are alternatives, not additional layers. Knight source depicts a three-quarter rear view, not a verified exact N pose. Sword for Knight, split knees/boots, exact anatomical sides, pivot/occlusion calibration, target 3× display density and Battle integration remain pending.

## Import

Save ZIP as `~/Downloads/es4-heroes-batch-110-knight-paladin-review.zip` and run from repo root:

```bash
git switch feature/es4-adventurer-hall-skill-ecosystem && git fetch origin && /bin/bash -c "$(/usr/bin/unzip -p "$HOME/Downloads/es4-heroes-batch-110-knight-paladin-review.zip" import.sh)"
```

Requires Python 3 + Pillow, git, and local `towebp` on PATH. Converts one image at a time in isolated temporary directory using bare `towebp` (no filename argument). Checks source blob IDs and image hashes, dimensions, and exact decoded alpha. Imports WebP only, with README/manifest, to `docs/art-review/hero-batch-110/`; commits only this directory and pushes the designated branch. Does not modify runtime registry, main or develop. Refuses overwrite. Source sheets remain in ZIP.
