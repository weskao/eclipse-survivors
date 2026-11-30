# ES4 Hero Batch 71 — rejected generation review

Target: `feature/es4-adventurer-hall-skill-ecosystem` only.

Verified Batch 70 at commit `22a19085918978c7c2d5b347d7017057cbe9b9ac`. Before drawing, the canonical Crimson Paladin portrait, 16-frame battle atlas, existing north four-frame atlas, Batch 61/62 north candidates and their manifests, and both character-art rules were inspected. The north atlas shows copper-red braided hair, red/gold cape, left shield, right sword, and no prominent visible rear halo. Do not mirror the asymmetric equipment. The old atlas has four frames; the newer independent north candidates number three, all pending QA. Neither count establishes a complete run cycle.

Seven generation results; six distinct files are available. All rejected. The sole north-facing result had a different stylized armor design and added halo reaching the canvas boundary. Its filename was subsequently overwritten by a different hero; no original bytes available for it. Other results depicted wrong heroes or directions and/or stylized proportions. See review.json for provenance and individual reasons. No accepted 3× images, no runtime activation, no source-image conditioning verification. Do not convert or import rejected PNGs into game assets.

## Optional review-only import
Save ZIP in ~/Downloads and execute:
```bash
eval "$(unzip -p "$HOME/Downloads/es4-heroes-batch-71-review-only.zip" import.sh)"
```
The script commits only this README and review.json to docs/art-review/hero-batch-71, then pushes to ES4. PNGs are retained locally in the ZIP and never enter the repository. No towebp call is needed for rejected art.

## Next gate
Use the actual existing north-facing frame as image-edit input, not a textual reconstruction. Preserve source pixels and visual identity wherever possible, author genuinely distinct step phases, check 1× visual scale/anchors and only then normalize accepted transparent art to 768×768 without upscaling. The current reference retrieval allowed visual inspection but direct conditioning could not be verified. Do not count rejected or similar frames as progress toward the 10-frame cycle.
