# Eclipse Survivors — Hero Batch 53 (QA_PENDING / review only)

Branch: `feature/es3-combat-juice-power-pacing-rewards`.

Five independent Shadowblade original PNGs (1254×1254 RGBA), plus five normalized 768×768 RGBA review PNGs. No upscaling or mirroring; uniform downsampling to 690×690 with 39px transparent padding. Source PNG checksums and reference Git blobs are in manifest-template.json. Images were recovered from the preceding generation turn; precise generation-ID mapping is unverified.

## Visual status
The original battle atlas and portrait were inspected at commit `1482a3c51e0389d411dfe9c57f1ecb3ff557d872`. These images resemble the purple-hooded rogue but add a face covering, show exposed upper arms and differ in blade details. They predominantly show the rear/right side, not verified southeast facing. Do not replace runtime art, count as consecutive run frames, or mark APPROVED. The existing SE batch 3 already has four candidate poses; still incomplete and awaiting native detail/identity/continuity review. New correct SE poses are still needed.

## Import on macOS
Save ZIP in Downloads and run:

```sh
eval "$(unzip -p \
  "$HOME/Downloads/es3-heroes-batch-53-review-import.zip" \
  import.sh)"
```

The script checks branch and clean worktree, pulls fast-forward only, extracts to isolated temp storage, verifies SHA256SUMS, uses local `towebp -q 100 -c` on the PNG directory, decodes converted files with Pillow or macOS sips, creates manifest with WebP hashes, commits only `docs/art-review/hero-batch-53/`, pushes and verifies remote HEAD. No production paths are changed. Requires python3, unzip, shasum, git, towebp and Pillow or sips. On failure it stops; inspect Git status before retrying. Never force push. Source PNGs are not committed. Actual Polytool and remote push are owner-side only.
