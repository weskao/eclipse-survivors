# ES4 Boss rig — Batch 51: Frost Sovereign P3 segmented wings

Six PNG candidates: four disjoint original-pixel partitions of Batch 50's wings and two newly generated independent shoulder connectors. Reference PNGs are included in the archive only. No resizing or programmatic mirroring. The cut line is provisional; missing overlap artwork may produce seams during rotation. New connectors are not calibrated or approved as overlays. Native 3x relative to actual battle size and canonical identity remain pending. No Battle Scene activation.

Run from a clean checkout of `feature/es4-adventurer-hall-skill-ecosystem`:

```bash
export GIT_PAGER=cat PAGER=cat GH_PAGER=cat
/bin/bash -c "$(/usr/bin/unzip -p "$HOME/Downloads/es4-boss-rig-batch-51-frost-wing-joints.zip" import.sh)"
```

Requires Python 3 + Pillow, Node and local `towebp`. Verifies canonical Git blobs and Batch 50 WebP SHA-256, tests the source-pixel partition, converts staging copies with `towebp -q 100 -c`, verifies exact alpha and dimensions before installing. Only this review directory is committed. No PNGs are added to the repository. No force push, no main/develop changes. After import, `make dev-unlocked`, visit `/docs/art-review/boss-batch-51/preview.html`. Diagnostic only.
