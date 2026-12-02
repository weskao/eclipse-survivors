# ES4 Hero Batch 105 — Spirit Summoner N layered review

Nine newly generated RGBA PNG candidates, cropped without resampling. The canonical north run source and NW reference were visually inspected on GitHub. The north female silhouette, silver hair, floral crown, gold-trimmed blue/white robes, fox waist ornament and blue crystal staff guided the drawing. The torso contains part of a head; overlap must be fitted. The staff shape differs from the original and A/B limbs do not establish handedness. This is not an approved rig. NW generation was rejected, and NE reference decoding failed. No existing runtime files are replaced.

Original sheet included for provenance. Alpha <= 2 cleanup and transparent padding are recorded. Native pixels are retained, but native3x remains false until calibrated at actual maximum display. All pivots are deliberately null pending assembly.

## Import
From the repository root, switch to `feature/es4-adventurer-hall-skill-ecosystem`, then run:

```bash
/bin/bash -c "$(/usr/bin/unzip -p "$HOME/Downloads/es4-heroes-batch-105-summoner-north-review.zip" import.sh)"
```

Requires Python 3 + Pillow and the local bare `towebp` command. The script checks the ZIP, source Git blobs, hashes, dimensions and decoded alpha before installation. It writes only WebP and metadata to `docs/art-review/hero-batch-105/`. Original PNGs remain in the downloaded archive, not the repo. No automatic commit or push. Review then use `$commit-and-push` in Codex. No Boss changes or production activation.
