# ES4 Shadowblade — North run layered redraw

Six candidate parts for the original north-facing Shadowblade: broader hooded back/torso, independent ragged purple cape, two arms with violet daggers, and two armored legs. Reference: the runtime-registered N run batch 5 and its original source. No Boss changes.

The generation had a white matte rather than genuine transparency. The six parts were cropped and foreground-extracted without resampling; inspect the silhouette and dagger glow at actual game size. The raw source and archived Git-blob-matched north reference are included in the ZIP for review. The pivot UV values are estimates, not calibrated rig data. The cape includes its own collar/shoulder trim; avoid duplicate shoulder geometry when assembling. Arms include daggers and hands; further separation at elbows/knees/weapon grips is needed for full skeletal movement. This is not a completed run cycle or a verified native 3x rig. Keep `QA_PENDING` until assembled, calibrated, and visually accepted. The runtime remains unchanged.

## Import (from repository root)

Requires macOS `towebp` on PATH, Python 3 + Pillow, Git, and unzip. Run `bash import.sh /absolute/path/to/zip` (or stream it with the command supplied in the chat). The script verifies source Git blobs, source hashes, dimensions, and alpha, and uses the local `towebp` defaults in isolated directories. It installs WebP and metadata only in `docs/art-review/shadowblade-north-layer-redraw/`. No automatic commit or push, no production assets overwritten. Review the result and use the project's `$commit-and-push` workflow when accepted.
