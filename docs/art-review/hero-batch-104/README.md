# ES4 Hero Batch 104 — Shadowblade diagonal back-view candidates

Two generated rear-three-quarter sets (NE and NW), six pieces each: hood+torso, cape, two armed arms and two legs. Based on the inspected active north-east/north-west run atlases and owner's north-view screenshot. Keep broad male shoulders, dark violet hood, back straps, shoulder cape and purple twin daggers. A/B are candidate identifiers, not anatomical sides. Independent hoods from the source sheet were rejected because the torso already includes the hood. The second generated sheet was rejected for its background. Component extraction removes the central divider and isolated alpha specks; no resizing or mirroring performed by extraction. Image generation itself may have produced mirrored-looking pieces; independent directional authorship and handedness are not approved.

The original visible artwork and current N run rig are unchanged. The 12 parts are **QA_PENDING** with `native3x: false` until individual display envelopes, pivots, layering, overlap, directional correctness and animated assembly are verified at actual game scale. Arms still include daggers and legs are not articulated. No runtime registration is performed. Use current Hero Skeleton architecture to fit and test these candidates; do not enable in production before full approval.

## Import
From the Eclipse Survivors repository on `feature/es4-adventurer-hall-skill-ecosystem`, with Python 3 + Pillow and local `towebp`:

```bash
export GIT_PAGER=cat PAGER=cat GH_PAGER=cat
/bin/bash -c "$(/usr/bin/unzip -p "$HOME/Downloads/es4-heroes-batch-104-shadowblade-diagonal-review.zip" import.sh)"
```

The script verifies reference Git blobs, ZIP checksums, source PNG hashes, runs image unit tests, invokes bare `towebp` in isolated directories, checks exact decoded alpha and sizes, and copies verified WebP assets and manifest into `docs/art-review/hero-batch-104/`. It refuses to overwrite an existing destination. No automatic commit or push. PNGs stay only in the downloaded ZIP; temporary extraction is removed. Review changes before committing.
