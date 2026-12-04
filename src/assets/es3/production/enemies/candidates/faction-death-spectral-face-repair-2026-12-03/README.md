# Spectral death face repairs (DEV review only)

Read `one-x-comparison.webp` at its native size (no zoom). Rows alternate original Batch 02 and repaired poses, with each of the four animation slots in playback order. The neutral backing is for comparison; this sheet is not a screenshot of gameplay. The supplied Battle Scene capture and individual current living assets were lighting and identity references for the generated work.

| Species | Nominal Battle cell | Changed slots | Retained slots |
| --- | ---: | --- | --- |
| Phantom | 152 px | Fatal recoil + bowed collapse: cyan-blue mask planes beneath the violet hood; two distinct poses | Breakdown and wispy dissolve, exact decoded RGBA |
| Frost Wraith | 166 px | Fatal recoil + bowed collapse: faceted blue ice face, full hood and ice pauldrons without top-edge crop | Breakdown and ice-mist dissolve, exact decoded RGBA |

Each independently authored first-row pair was generated as a transparent 1774×887 PNG (887×887/cell); no cell was enlarged or interpolated to invent native detail. The visible alpha was trimmed, uniformly reduced, and placed into the existing 627×627 grid. Registration uses the middle and bottom of the original alpha ≥128 silhouette, the hover equivalent of the planted foot. The four repaired bottom positions differ by 0–4 atlas pixels from the originals. Only the repaired cells were encoded with Polytool; the final lossless container preserves them and both original final frames.

`manifest.json` records source and candidate hashes and per-slot registration. Run `python verify_pixels.py` with Pillow from this directory for the decoded asset regression. This evidence is not production or device sign-off. Inspect transitions and face readability against the biome in the actual renderer before promoting.
