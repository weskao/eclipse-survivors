# ES4 Hero Batch 97 — visible-part rig review (QA_PENDING)

This is a pixel-preserving extraction, NOT a complete skeletal rig or freshly authored native-3x art. 26 transparent PNG cuts across Crimson Paladin N (9), Shadowblade S (9), Spirit Summoner S (8). Exact archived repository reference blobs are listed in `manifest.template.json`. Summoner is a historical south source, not verified as the current active atlas. No scaling, mirroring or hidden anatomy generation; source pixels are retained. The partition cuts include some mixed cloth, effects and incomplete body fragments, so none are approved articulated parts. PNG reassembly is exact for alpha and all visible RGB values. WebP uses the user's lossy color encoder; only alpha, dimensions, encoding and new file hashes are validated after conversion. Pivot estimates are provisional. Every part needs underpaint/occlusion review and anatomical joint/scale approval. No independent eight-direction cycle or runtime attachment is certified.

## Import (macOS / Bash)

From a clean Eclipse Survivors checkout on `feature/es4-adventurer-hall-skill-ecosystem`, with Python 3, Pillow, Node and Polytool `towebp` installed:

```bash
export GIT_PAGER=cat PAGER=cat GH_PAGER=cat
/bin/bash -c "$(/usr/bin/unzip -p "$HOME/Downloads/es4-heroes-batch-97-rig-review.zip" import.sh)"
```

Only `docs/art-review/hero-batch-97/` is added, after the original reference Git blobs and PNG/ZIP checksums are validated. Staging copies are converted with `towebp -q 100 -c`, verified and cleaned up; only WebP, metadata and review code are committed/pushed. No production assets overwritten, no unrelated PNG deleted, no force push, PR, main/develop edits. If import stops on a changed reference or an existing destination, do not overwrite it; inspect first. Keep the downloaded original ZIP.

## PixiJS review page

Start the project's existing Vite dev server, then visit `/docs/art-review/hero-batch-97/preview.html`. Select a hero, toggle exploded parts, and inspect at 147px or 294px. The preview uses existing PixiJS v8, explicit sprite pivots, no new package, no independent animation loop. Rest-pose review only, not actual in-battle verification. Node placement tests and Python image integrity tests ship in the ZIP. PixiJS browser execution and real macOS towebp are not verified here.

## Next acceptance gate

Author true separated torso, shoulders, upper/lower arms, hands, thighs, shins, feet, clothing and weapon layers with clean alpha and underpaint. Keep canonical identity; avoid automatic reflections for asymmetric weapons. Verify anatomical anchors, occlusion order, full assembled silhouette, alternating stance and swing, foot contacts and maximum displayed 3x density. Only complete and explicitly approved sets may enter a lazy, single-owner hero body pass; existing directional atlas remains the fallback on missing assets, decode failures or reduced motion. Preserve all six heroes' combat logic and VFX ownership. Do not confuse Q VFX choreography with body rigging.
