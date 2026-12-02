# ES4 Boss Batch 48 — phase reference and asset audit

Target branch: `feature/es4-adventurer-hall-skill-ecosystem` only. Four bosses, phases 1 and 3. No runtime activation or new independent hand-painted rig parts. Eight 756x756 RGBA reference PNGs are exact crops of archived high-resolution candidate atlases. The candidate atlas and current low-resolution runtime atlas Git blob IDs are verified against the branch before import. Candidate art is not approved as a replacement for runtime art. Two Frost P3 wing samples are rectangular visible-pixel crops, intentionally clipped and incomplete; not rotatable parts. Their final 3x density, sockets and hidden surfaces are unverified. The references remain in the ZIP, not committed. The two review samples are converted with your local `towebp -q 100 -c` and stored as WebP only under `docs/art-review/boss-batch-48` with manifest and audit scripts; no production asset overwrite. The ZIP retains original PNGs.

## Correction: legacy Batch 47 alpha validation

The original audit required a maximum alpha of 255. Nine of the 60 original PNGs have a maximum alpha of 253 or 254, despite being valid transparent cutouts. The corrected legacy audit requires at least one fully transparent pixel and at least one visible pixel, while retaining file length, manifest SHA-256, decoded dimensions, WebP format, alpha channel and exact directory membership checks. It still rejects fully transparent or non-transparent-background files. Newly converted Batch 48 samples continue to require exact source alpha equality. No artwork or prior manifest is changed.

## Import from a clean project directory

```bash
git switch feature/es4-adventurer-hall-skill-ecosystem
export GIT_PAGER=cat PAGER=cat GH_PAGER=cat
/bin/bash -c "$(/usr/bin/unzip -p "$HOME/Downloads/es4-boss-rig-batch-48-phase-review-fixed.zip" import.sh)"
```

Requires Git, Python 3 with Pillow, unzip, shasum, and a noninteractive executable `towebp`. Verifies all 60 Batch 47 WebPs locally (decoded dimensions, alpha, byte lengths and SHA-256); any discrepancy aborts before conversion or commit. Fast-forward pull only; no force push. `ES4_BATCH48_ZIP` optionally points at a different download location. Run `python3 docs/art-review/boss-batch-48/audit.py` from the repo root to repeat the audit.

## Next art gates

- Abyss Monarch: separate phase-specific crowns/halos, shoulder/robe overlaps and P3 purple orbit VFX; don't assume P2 floating ornaments belong to other phases.
- Frost Sovereign: P3 ice wings (roots and outer sections, not clipped review samples), hidden shoulder connection, phase-specific hand sockets; P1 staff grip; P3 staff presence must match actual battle art.
- Infernal Titan: P1/P3 arm and knee overlap, integrated core versus separate VFX, P3 lava rings separate from limbs; ground contact and rock feet.
- Eclipse Seraph: P1 gold halo and wing/robe overlaps, P3 dark eclipse ring, layered gold/purple feathers and VFX; do not duplicate attached halo.
- Confirm canonical identity, actual maximum displayed size × 3, pivots, draw order and complete sets before extending the P2-only registry. Keep fallback and the existing opt-in switch.
