# ES4 Hero Skeletal Animation — Batch 98: joint review

Target branch: `feature/es4-adventurer-hall-skill-ecosystem` ONLY.

This is **QA_PENDING**, not production skeletal animation. It preserves the actual visible RGBA pixels from the previously verified Batch 97 reference frames. Three groups: Crimson Paladin N (10), Shadowblade S (12), Spirit Summoner S (11), total 33 PNGs; seven existing visible parts were subdivided at provisional screen-space joint coordinates. No resizing, mirroring, or invented occluded pixels. Reference frame provenance is recorded in manifest.template.json. Spirit Summoner's historical south source is not independently confirmed as the current runtime atlas. Native 3× acceptance remains unverified per part and final maximum display envelope. Original reference PNGs are included for verification, not committed. New generated torso candidates were rejected for identity/format mismatches and are NOT included.

## Import

Download this ZIP as `~/Downloads/es4-heroes-batch-98-joint-review.zip`. From a clean project working tree:

```bash
git switch feature/es4-adventurer-hall-skill-ecosystem
export GIT_PAGER=cat PAGER=cat GH_PAGER=cat
/bin/bash -c "$(/usr/bin/unzip -p "$HOME/Downloads/es4-heroes-batch-98-joint-review.zip" import.sh)"
```

Requires Python 3 + Pillow, Node, Git, unzip, shasum and the existing macOS `towebp` command. Bash isolates shell variables from zsh. The importer checks ZIP and SHA-256, runs tests, pulls fast-forward only, validates source Git blob identities, converts copies in isolated staging via `towebp -q 100 -c`, checks dimensions and exact decoded alpha, verifies original PNG visible RGBA reconstruction, writes SHA-256 WebP manifests and commits/pushes only `docs/art-review/hero-batch-98`. It refuses an existing destination; no forced push, no main/develop, no deletion of unrelated files. Downloaded ZIP retained, temporary PNGs removed on exit. Conversion in this environment was simulated with Pillow, not Polytool. `towebp` must be executable in a noninteractive Bash environment.

## Review

Start existing Vite dev server (e.g. `make dev-unlocked`) and visit `/docs/art-review/hero-batch-98/preview.html`. Original rest position, joint-only diagnostic, play/pause, phase slider, joint markers, larger review size. Uses existing PixiJS. Parent transforms are solved in source pixel space; a weapon follows its forearm. Reduced motion freezes diagnostic; loop stops in hidden tab or on exit. Not a production gait or gameplay binding. Unit tests use Node; browser/device verification remains outstanding. No extra dependencies.

## Next gates

- Shadowblade: independently paint male hooded rogue torso with exact cross straps, waist diamond and violet armor; hidden elbows and legs. Keep original hood and violet blades.
- Paladin: independently paint red/gold back torso, left arm under shield, hip/leg overlaps; left shield right sword.
- Summoner: match the currently drawn exact south runtime asset; separate body, sleeves, legs and VFX from robe/hair before motion.
- Approve anatomical sockets, rest silhouette, overlap under rotation, 3× density, all exact facings, and a true gait. Only then add a hero body pass to the shared PixiJS bridge with same-character Canvas fallback. No production rig enabled in this package.
