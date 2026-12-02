# ES4 Hero Skeletal Animation — Batch 99: Shadowblade S torso underlay review

Target: `feature/es4-adventurer-hall-skill-ecosystem` only. This batch extends the existing Batch 98 PixiJS review, not Battle Scene production rendering. **QA_PENDING**. The original hooded male Shadowblade S frame from Batch 98 is included for verification; the new isolated torso is a realistic dark-purple leather/metal underlayer candidate, not an approved identity match. Its scarf folds, belts and waist panels differ. No new Paladin or Summoner part passed the generation gate. Do not use this texture as an approved replacement or full skeletal rig.

- Original generated PNG: 1254×1254; candidate crop: 713×1175; no resize or mirroring. All alpha >=8 retained; only low-alpha exterior specks outside crop excluded. Candidate texture is displayed as a provisional aspect-fit behind original parts, opt-in in joint diagnostic only. Rest, reduced motion and other characters remain original. Display placement is provisional, not a certified anatomical joint or native 3× runtime envelope.
- Uses original Batch 98 assets, rig solver and PixiJS, no dependency additions or duplicate hero parts.

## Import

```bash
git switch feature/es4-adventurer-hall-skill-ecosystem
export GIT_PAGER=cat PAGER=cat GH_PAGER=cat
/bin/bash -c "$(/usr/bin/unzip -p "$HOME/Downloads/es4-heroes-batch-99-torso-review.zip" import.sh)"
```

Requires existing `towebp`, Python 3/Pillow, Node, Git, unzip and shasum. The script checks ZIP, hashes, tests, target branch, clean tree, exact reference blob, and Batch 98 provenance before converting with `towebp -q 100 -c` in temporary staging. Validates PNG crop and exact WebP alpha, commits only `docs/art-review/hero-batch-99`, pushes without force. Keeps downloaded ZIP, removes staging PNGs; no unrelated PNG removal. Existing destination not overwritten. Real macOS conversion not performed in the build environment.

## Review

Run `make dev-unlocked` and visit `/docs/art-review/hero-batch-99/preview.html`. Choose Shadowblade S, set joint mode, toggle the torso candidate. Switch back to rest to see original. Compare at 147px and larger. The candidate is disabled in rest and reduced motion; all other heroes retain the previous preview. Candidate load failure retains original preview. This is a diagnostic for missing shoulder/hip overlap, not a gait or production rig. Browser acceptance remains pending.

## Remaining

Author/approve anatomical overlap at shoulder, waist, knee and wrist; separate concealed parts and validate grip, original silhouette and 3× display envelope. Then extend exact-facing rig registry and shared PixiJS bridge with sole-render-owner tests and Canvas fallback. Keep existing sprite animation until gates pass. Do not mark all hero rig tasks complete.
