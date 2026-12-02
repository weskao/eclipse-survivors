# Hero Batch 107 — Spirit Summoner NE review

Six new native-pixel transparent PNG components for the rear three-quarter northeast run pose. Canonical reference is the existing NE run source; NW reference is pinned to avoid accidentally mirroring the staff hand. The original generated sheet and all PNGs stay in this ZIP. Only verified WebP files and metadata are installed.

Art: realistic silver-white hair, blue-and-gold brocade and ivory fabric. The gold fox ornament is not identical to the original white fox mask. The torso has a short-hair underlay. Keep original staff and legs; do not approve anatomical A/B side or native 3x envelope before fitting the actual rig. These are QA_PENDING, not production assets. No runtime changes.

## Import from the repository root (macOS)

```bash
git switch feature/es4-adventurer-hall-skill-ecosystem && \
export GIT_PAGER=cat PAGER=cat GH_PAGER=cat && \
/bin/bash -c "$(/usr/bin/unzip -p "$HOME/Downloads/es4-heroes-batch-107-summoner-ne-review.zip" import.sh)"
```

Requires Python 3 + Pillow, Git, unzip, and local `towebp` on PATH. The script checks the branch and canonical Git blobs, verifies ZIP hashes, runs asset validation tests, converts isolated PNGs with bare `towebp`, and verifies output dimensions and exact alpha. It installs only `docs/art-review/hero-batch-107`, stages only that directory, commits only that path (even if other changes are staged), and pushes to the specified branch. No force push. If the push is rejected, retain the local commit and resolve branch divergence normally; do not force push. If import has already committed successfully, retry only `git push origin feature/es4-adventurer-hall-skill-ecosystem`. Existing destination directories are not overwritten.
