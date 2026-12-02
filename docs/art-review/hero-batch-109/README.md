# ES4 Hero Batch 109 — Crimson Paladin NW

Status: **QA_PENDING**. Nine native-resolution transparent PNG skeletal candidates, targeting 3× display density (actual runtime scale not validated). Based on the original Batch 45 NW reference; female light-blonde braided hair, red ribbon, spiked gold halo, silver-gold plate and crimson cape. Source sheet is included for provenance. No interpolation. The crops remove alpha <= 8 and detached tiny artifacts and add 12 px transparent padding. Arm/leg A/B do not establish anatomical side or rig pivot. Gold engravings and armor geometry differ from the original; inspect before production integration. Shield, complete sword, isolated knee joints, rig anchors and runtime animation remain pending. The second generated image was an incorrect promotional layout and is excluded.

## Import
From the repository, switch to `feature/es4-adventurer-hall-skill-ecosystem`, fetch origin, then run:

```bash
/bin/bash -c "$(/usr/bin/unzip -p "$HOME/Downloads/es4-heroes-batch-109-paladin-nw-review-fixed.zip" import.sh)"
```

Requires Git, existing Python with Pillow and the user's `towebp` command (no positional arguments; scans the current working directory and writes sibling WebP). Each conversion runs in an isolated temporary staging directory containing only one PNG, and removes the staging PNG if the converter retains it. `B109_ZIP` overrides the ZIP location, `PYTHON` overrides the Python executable. The script verifies pinned and current reference blobs, archive CRC, hashes, dimensions, alpha and padding; converts in a temporary directory; only commits `docs/art-review/hero-batch-109/`, then pushes the current feature branch. No runtime asset replacement or PNG commit. Keep the ZIP locally because the original PNGs are not committed. No overwrite if the review directory already exists. If Git push fails, the local commit remains; resolve the remote divergence before pushing normally. Never force push.
