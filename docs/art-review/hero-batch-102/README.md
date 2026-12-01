# ES4 Hero Batch 102 — arm joint candidates

Three advanced heroes only. Six generated whole arms from the preceding round, split without resizing into twelve visible upper-arm/forearm-hand candidate parts. A/B labels are NOT verified left/right assignments. Historical comparisons are included in reference/; current eight-direction atlas blob hashes are checked before importing. Spirit Summoner historical pose is not asserted to be the active runtime frame. New shoulder ornaments and clothing differ from original art; do not use as approved replacement art. Split seam has no independent underpaint/overlap, elbow coordinates are provisional. `native3x:false` means not certified against actual runtime display envelope, not that the source was upscaled. Generated original PNGs remain in the downloaded ZIP only.

## Import

Run in repository with clean worktree, on feature/es4-adventurer-hall-skill-ecosystem. Requires git, Python 3 + Pillow, node, bare `towebp`. The script verifies the zip, all hashes, source references and the source partition, invokes local converter, verifies exact alpha and size, copies only WebP and metadata/review source, commits and pushes only the authorized branch. It will not overwrite an existing Batch 102 folder.

```bash
export GIT_PAGER=cat PAGER=cat GH_PAGER=cat
/bin/bash -c "$(/usr/bin/unzip -p "$HOME/Downloads/es4-heroes-batch-102-arm-joint-review.zip" import.sh)"
```

Preview with Vite at `/docs/art-review/hero-batch-102/preview.html`. No extra runtime ticker; event-driven rendering and cleanup on pagehide. This is a diagnostic, not a production rig. Existing game assets, hitboxes, directions and weapon rendering are unchanged. Further authoring needed: verify side and facing, independently paint occluded elbow/back of arm, grip, shoulder connection, actual size and running/attack tests.
