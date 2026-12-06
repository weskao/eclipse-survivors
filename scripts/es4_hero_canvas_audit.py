#!/usr/bin/env python3
"""Inspect an authored Canvas hero sprite sheet without editing it or approving it."""

import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image

CORE_ALPHA = 128


def audit_sheet(art, *, columns, rows, frame_count, display_size, gutter,
                gutter_alpha_max=5):
    if columns < 1 or rows < 1 or not 1 <= frame_count <= columns * rows:
        raise ValueError("invalid grid or frame count")
    if art.width % columns or art.height % rows:
        raise ValueError("the grid must divide the source into whole-pixel cells")
    if any(value <= 0 for value in display_size):
        raise ValueError("display dimensions must be positive")
    width, height = art.width // columns, art.height // rows
    if not 1 <= gutter * 2 < min(width, height) or not 0 <= gutter_alpha_max <= 16:
        raise ValueError("invalid gutter width or low-alpha threshold")
    if "A" not in art.getbands() and "transparency" not in art.info:
        raise ValueError("the source has no transparency channel")

    art = art.convert("RGBA")
    core_threshold = [255 if value >= CORE_ALPHA else 0 for value in range(256)]
    visible_threshold = [255 if value > gutter_alpha_max else 0 for value in range(256)]
    sheet_blockers, frames, unique = [], [], {}
    gutter_rects = [(0, 0, width, gutter), (0, height - gutter, width, height),
                    (0, gutter, gutter, height - gutter),
                    (width - gutter, gutter, width, height - gutter)]
    for index in range(columns * rows):
        x, y = index % columns * width, index // columns * height
        cell = art.crop((x, y, x + width, y + height))
        alpha = cell.getchannel("A")
        core = alpha.point(core_threshold).getbbox()
        visible = alpha.point(visible_threshold)
        bounds = visible.getbbox()
        if index >= frame_count:
            if bounds:
                sheet_blockers.append(f"unused cell {index} contains art")
            continue

        blockers = []
        if not core:
            blockers.append("empty")
        elif (core[2] - core[0] < display_size[0] * 3 or
              core[3] - core[1] < display_size[1] * 3):
            blockers.append("density")
        gutter_peak = max(alpha.crop(rect).getextrema()[1] for rect in gutter_rects)
        edge_peak = max(alpha.crop(rect).getextrema()[1] for rect in
                        [(0, 0, width, 1), (0, height - 1, width, height),
                         (0, 0, 1, height), (width - 1, 0, width, height)])
        if gutter_peak > gutter_alpha_max:
            blockers.append("gutter")
        # Fully invisible RGB often contains different noise between cells.
        # Compare the visible crop and ignore its position and invisible RGB;
        # translating a single unchanged still is not a new drawing.
        painted_hash = None
        if bounds:
            clean = Image.composite(cell, Image.new("RGBA", cell.size), visible).crop(bounds)
            normalized = f"{clean.width}x{clean.height}:".encode() + clean.tobytes()
            painted_hash = hashlib.sha256(normalized).hexdigest()
            if painted_hash in unique:
                blockers.append("duplicate")
            else:
                unique[painted_hash] = index
        frames.append({
            "index": index,
            "sourceRect": [x, y, width, height],
            "coreBounds": list(core) if core else None,
            "visibleBounds": list(bounds) if bounds else None,
            "coreBottomProxy": core[3] if core else None,
            "gutterPeakAlpha": gutter_peak,
            "edgePeakAlpha": edge_peak,
            "paintedSHA256": painted_hash,
            "firstMatchingFrame": unique.get(painted_hash) if "duplicate" in blockers else None,
            "blockers": blockers,
        })
    return {
        "status": "QA_PENDING",
        "imageSize": list(art.size),
        "cellSize": [width, height],
        "plannedDisplaySize": list(display_size),
        "gutterPixels": gutter,
        "gutterAlphaMax": gutter_alpha_max,
        "coreAlphaMin": CORE_ALPHA,
        "sheetBlockers": sheet_blockers,
        "passesPixelChecks": not sheet_blockers and all(not frame["blockers"] for frame in frames),
        "frames": frames,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path)
    parser.add_argument("--columns", type=int, required=True)
    parser.add_argument("--rows", type=int, required=True)
    parser.add_argument("--frames", type=int, required=True)
    parser.add_argument("--display-width", type=int, required=True)
    parser.add_argument("--display-height", type=int, required=True)
    parser.add_argument("--gutter", type=int, default=8)
    parser.add_argument("--gutter-alpha-max", type=int, default=5)
    args = parser.parse_args()
    try:
        with Image.open(args.path) as art:
            result = audit_sheet(
                art, columns=args.columns, rows=args.rows, frame_count=args.frames,
                display_size=(args.display_width, args.display_height),
                gutter=args.gutter, gutter_alpha_max=args.gutter_alpha_max,
            )
        result["sourceSHA256"] = hashlib.sha256(args.path.read_bytes()).hexdigest()
    except (OSError, ValueError) as error:
        parser.exit(2, f"Canvas art audit: {error}\n")
    print(json.dumps(result, indent=2))
    return 0 if result["passesPixelChecks"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
