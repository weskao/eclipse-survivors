# ES4 Boss Rig — Batch 50 — Frost Sovereign P3 ice wings

**QA_PENDING; runtimeApplied=false; native3x=UNVERIFIED.** Two original-resolution generated ice wing candidates based on the existing Frost Sovereign P3 dark silver-blue crystal armor, giant translucent ice wings and dark mounts. Each is separately cropped to 853 × 902 RGBA with 12px transparent margin, no interpolation or programmatic mirroring. Main connected alpha >128 region retained plus a 3px fringe. Some low-alpha pixels and tiny disconnected components were removed. The source has no alpha >128 edge contact but tip completeness and canonical silhouette still require visual QA. Roots are integrated in each whole wing; separate roots, shoulder/back overlap and final anatomy/pivots remain outstanding. One other generated sheet was rejected because it contained a poster layout. No P2/P3 runtime art is replaced.

## Import

Download to `~/Downloads/es4-boss-rig-batch-50-frost-wings.zip` and run from a clean Eclipse Survivors working tree on `feature/es4-adventurer-hall-skill-ecosystem`:

```bash
export GIT_PAGER=cat PAGER=cat GH_PAGER=cat
/bin/bash -c "$(/usr/bin/unzip -p "$HOME/Downloads/es4-boss-rig-batch-50-frost-wings.zip" import.sh)"
```

Requires Python 3 + Pillow, Node, Git, unzip, shasum, and executable local `towebp`. Checks ZIP hashes, tests and exact canonical Git blob identities. Verifies the previous nine tracked Batch 49 PNGs against their original manifest; converts copies of all 11 PNGs in temporary directories with `towebp -q 100 -c`. Checks actual WebP format, original dimensions and exact alpha bytes before replacing the nine known old PNGs. No other PNGs are deleted. Existing destination conflicts stop the import. Then commits and pushes only the two review directories, no force push. Originals are retained in ZIPs/Git history. Use `ES4_BATCH50_ZIP` to override the download path.

## Review

Start the existing Vite dev server (`make dev-unlocked` if available). Visit `/docs/art-review/boss-batch-50/preview.html`. Compare the original P3 reference against isolated paired wings, with provisional roots, phase slider and bounded animation; reduced motion and hidden tabs stop the loop. This is an isolated PixiJS review, not a production rig or shoulder/mesh binding. No new dependencies. Run `python3 docs/art-review/boss-batch-50/audit.py`, `python3 docs/art-review/boss-batch-50/test_prepare.py`, and `node --test docs/art-review/boss-batch-50/joint.test.mjs`.
