#!/usr/bin/env python3
"""Pack the original Canvas Shadowblade run into a DEV-only registered sheet.

Only the four already-painted frames per source are used. No costume,
weapon, limbs or VFX are borrowed from another character or action.
"""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from statistics import median
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src/assets/es2/production/heroes/shadowblade/candidates"
OUT = ROOT / "docs/art-review/es4-hero-rig/shadowblade/run-stage"
# E, SE, S, SW, W (same twin-dagger side silhouette, reflected), NW, N, NE.
SOURCES = {
    0: "east-2026-11-23/run-east-4frames@3x.webp",
    1: "se-2026-11-24-batch-3/run-se-4frames@3x.webp",
    2: "south-2026-11-24-batch-2/run-south-4frames@3x.webp",
    3: "sw-2026-11-24-batch-3/run-sw-4frames@3x.webp",
    5: "nw-2026-11-24-batch-4/run-nw-4frames@3x.webp",
    6: "n-2026-11-24-batch-5/run-n-4frames@3x.webp",
    7: "ne-2026-11-24-batch-4/run-ne-4frames@3x.webp",
}
# Pixel observation of the center of the belt/pelvis on the four source
# poses: a robust central value removes source-cell framing without snapping
# the torso sideways on every step. Near/far boot contact stays in the art.
PIVOTS = {
    0: 325, 1: 389, 2: 387, 3: 363, 5: 385, 6: 374, 7: 393,
}
GUTTER = 4
TARGET = 105 * 3

def box(image, threshold):
    return image.getchannel("A").point(lambda value: 255 if value >= threshold else 0).getbbox()

def prepare(direction, name):
    source = (SRC / name).read_bytes()
    sheet = Image.open(BytesIO(source)).convert("RGBA")
    cell = sheet.width // 2
    assert sheet.height == sheet.width and cell in (704, 768)
    frames = [sheet.crop((i % 2 * cell, i // 2 * cell, (i % 2 + 1) * cell, (i // 2 + 1) * cell))
              for i in range(4)]
    painted = [box(frame, 112) for frame in frames]
    scale = TARGET / median(bottom - top for _, top, _, bottom in painted)
    natural_floor = median(b[3] for b in painted)
    result = []
    for frame, (_, _, _, sole) in zip(frames, painted):
        l, t, r, b = frame.getbbox()
        assert l > 0 and t > 0 and r < cell and b < cell
        cut = frame.crop((l, t, r, b)).resize(
            (round((r - l) * scale), round((b - t) * scale)), Image.Resampling.LANCZOS)
        # The two airborne/raised rear keys retain a small lift. In-ground
        # padding is discarded; never extend the actual apparent model scale.
        floor = 4 - round(min(4, max(0, (natural_floor - sole) * scale / 3)))
        result.append((cut, [round((PIVOTS[direction] - l) * scale), round((sole - t) * scale)], floor))
    return result, {"path": str((SRC / name).relative_to(ROOT)), "sha256": sha256(source).hexdigest()}

def main():
    rows = {d: prepare(d, name) for d, name in SOURCES.items()}
    width = max(sum(im.width + GUTTER for im, _, _ in frames) for frames, _ in rows.values()) + GUTTER
    height = sum(max(im.height for im, _, _ in frames) + GUTTER for frames, _ in rows.values()) + GUTTER
    atlas = Image.new("RGBA", (width, height))
    tracks, sources, y = {}, {}, GUTTER
    for direction, (frames, source) in rows.items():
        rects, x = [], GUTTER
        for im, anchor, floor in frames:
            atlas.paste(im, (x, y))
            rects.append({"rect": [x, y, im.width, im.height], "anchor": anchor, "floor": floor})
            x += im.width + GUTTER
        tracks[direction] = rects
        sources[direction] = source
        y += max(im.height for im, _, _ in frames) + GUTTER
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / "shadowblade-run-stage.webp"
    atlas.save(path, "WEBP", quality=92, alpha_quality=100, method=6)
    (OUT / "stride.json").write_text(json.dumps({
        "atlas": list(atlas.size), "sha256": sha256(path.read_bytes()).hexdigest(),
        "targetStatureCssPixels": TARGET // 3, "sources": sources, "tracks": tracks,
    }, indent=2) + "\n")

if __name__ == "__main__":
    main()
