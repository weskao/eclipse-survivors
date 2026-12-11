#!/usr/bin/env python3
"""Pack intact native source drawings into bounded DEV Canvas review pages."""

import argparse
import hashlib
import json
import math
from pathlib import Path
from shutil import which
import subprocess
import tempfile

from PIL import Image

GUTTER = 3
ALPHA_FLOOR = 5
PAGE_LIMIT = 1280
DECODED_LIMIT = 12 * 1024 ** 2
DASH_DECODED_LIMIT = 15 * 1024 ** 2 // 2
HURT_DECODED_LIMIT = 9 * 1024 ** 2 // 2
HEROES = {"knight", "ranger", "wizard", "shadowblade", "spirit-summoner", "crimson-paladin"}
FRAME_COUNTS = {"idle": 8, "run": 10, "basic": 12, "q": 12, "dash": 6,
                "hurt": 4, "death": 8, "victory": 8}
MAX_GROUND_GAP_CSS = 36


def alpha_threshold(floor):
    require(type(floor) is int and ALPHA_FLOOR <= floor <= 8,
            "outer alpha floor must be an integer from 5 to 8")
    return [255 if value > floor else 0 for value in range(256)]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def decoded_limit_for(pose):
    return {"dash": DASH_DECODED_LIMIT, "hurt": HURT_DECODED_LIMIT}.get(pose, DECODED_LIMIT)


def layout_indices(layout, count):
    if layout is None:
        return [(list(range(i, min(i + 2, count))), 'horizontal')
                for i in range(0, count, 2)]
    require(isinstance(layout, list) and len(layout) == (count + 1) // 2,
            "explicit layout must keep the default page count")
    chosen = []
    for page in layout:
        require(isinstance(page, dict) and set(page) == {'frames', 'axis'} and
                page['axis'] in ('horizontal', 'vertical') and isinstance(page['frames'], list) and
                1 <= len(page['frames']) <= 2 and
                all(type(i) is int and 0 <= i < count for i in page['frames']),
                "explicit layout needs ordered unrotated frames and an axis per page")
        chosen.append((page['frames'], page['axis']))
    require(sorted(i for indices, _ in chosen for i in indices) == list(range(count)),
            "explicit layout must use each frame exactly once")
    return chosen


def arrange_compact_grid(clips, gutter, decoded_limit, columns):
    """Place consecutive full-size cels into two-row request batches."""
    sheets, decoded = [], 0
    for i in range(0, len(clips), columns * 2):
        group = clips[i:i + columns * 2]
        rows = [group[j:j + columns] for j in range(0, len(group), columns)]
        heights = [max(tile.height for tile, _, _ in row) for row in rows]
        width = max(gutter + sum(tile.width + gutter for tile, _, _ in row) for row in rows)
        height = gutter + sum(h + gutter for h in heights)
        require(max(width, height) <= PAGE_LIMIT, "review page exceeds texture dimensions")
        decoded += width * height * 4
        require(decoded <= decoded_limit, f"review clips exceed {decoded_limit / 1024 ** 2:g} MiB decoded RGBA")
        canvas = Image.new("RGBA", (width, height))
        frames, y = [], gutter
        for row, h in zip(rows, heights):
            x = gutter
            for tile, anchor, provenance in row:
                canvas.paste(tile, (x, y))
                frames.append({"page": len(sheets), "rect": [x, y, tile.width, tile.height],
                               "anchor": anchor, "provenance": provenance})
                x += tile.width + gutter
            y += h + gutter
        sheets.append((canvas, frames))
    return sheets, decoded


def arrange(clips, gutter=GUTTER, *, decoded_limit=DECODED_LIMIT, layout=None, compact_grid=False, compact_columns=2):
    """Pack tight native tiles without rotation or interpolation."""
    require(type(gutter) is int and gutter in (2, GUTTER), "page gutter must be 2 or 3 pixels")
    require(type(compact_grid) is bool and (not compact_grid or layout is None),
            "compact grid must be boolean and cannot be combined with explicit page layout")
    require(type(compact_columns) is int and (compact_columns == 2 or compact_grid and compact_columns == 3),
            "compact columns must be two, or three in the compact grid")
    if compact_grid:
        return arrange_compact_grid(clips, gutter, decoded_limit, compact_columns)
    decoded = 0
    sheets = []
    for indices, axis in layout_indices(layout, len(clips)):
        tiles = [clips[i] for i in indices]
        wide = axis == 'horizontal'
        widths = [image.width for image, _, _ in tiles]
        heights = [image.height for image, _, _ in tiles]
        width = sum(widths) + gutter * (len(tiles) + 1) if wide else max(widths) + gutter * 2
        height = max(heights) + gutter * 2 if wide else sum(heights) + gutter * (len(tiles) + 1)
        require(max(width, height) <= PAGE_LIMIT, "review page exceeds texture dimensions")
        decoded += width * height * 4
        require(decoded <= decoded_limit, f"review clips exceed {decoded_limit / 1024 ** 2:g} MiB decoded RGBA")
        canvas = Image.new("RGBA", (width, height))
        x, y = gutter, gutter
        frames = []
        for image, anchor, provenance in tiles:
            canvas.paste(image, (x, y))
            frames.append({"page": len(sheets), "rect": [x, y, image.width, image.height],
                           "anchor": anchor, "provenance": provenance})
            if wide:
                x += image.width + gutter
            else:
                y += image.height + gutter
        sheets.append((canvas, frames))
    return sheets, decoded


def crop_and_anchor(cell, original_anchor, scale, pose, alpha_floor=ALPHA_FLOOR):
    bbox = cell.getchannel("A").point(alpha_threshold(alpha_floor)).getbbox()
    require(bbox is not None, "frame has no painted canvas")
    l, t, r, b = bbox
    w, h = cell.size
    require(min(l, t, w - r, h - b) >= 2, "painted content touches source margin")
    ax, ay = original_anchor
    require(all(isinstance(v, (int, float)) and math.isfinite(v) for v in (ax, ay)),
            "anatomical anchor must be finite")
    require(l <= ax <= r and t <= ay <= h, "anatomical anchor must lie in the original cell")
    # The semantic ground point for a genuinely airborne cel is below the
    # painted silhouette. Keep it, instead of snapping the boots down.
    gap = (ay - b) * scale
    require(gap <= (MAX_GROUND_GAP_CSS if pose in {"run", "dash"} else 0),
            "anatomical anchor exceeds the supported ground clearance")
    return bbox, [round(ax - l, 4), round(ay - t, 4)]


def encode_exact_webp(image, destination, encoder, png):
    if encoder is not None:
        image.save(png)
        subprocess.run([encoder, "-quiet", "-lossless", "-exact", "-m", "6",
                        str(png), "-o", str(destination)], check=True)
    else:
        # A clean workstation may only have Pillow's WebP codec. The exact
        # output check below is mandatory; fallback never relaxes RGBA fidelity.
        image.save(destination, format="WEBP", lossless=True, exact=True, method=6)
    with Image.open(destination) as check:
        require(check.convert("RGBA").tobytes() == image.tobytes(),
                "decoded page differs from authored RGBA staging")


def pack(spec, output, encoder=None):
    require(spec["heroId"] in HEROES, "hero is not in the current review scope")
    pose = spec.get("pose", "idle")
    direction = spec.get("direction", 2)
    require(pose in FRAME_COUNTS and type(direction) is int and 0 <= direction < 8,
            "expected a supported action and an exact facing octant")
    require(len(spec["frames"]) == FRAME_COUNTS[pose],
            f"{pose} requires {FRAME_COUNTS[pose]} complete drawings")
    scale = spec["scale"]
    require(isinstance(scale, (int, float)) and math.isfinite(scale) and 0 < scale <= 1 / 3,
            "use one validated native 3× source scale for all frames")
    require(not output.exists(), "output folder already exists; do not overwrite previous evidence")
    # Only trim extremely faint source margins. Interior crops are unchanged,
    # and stronger art must still stay at least two source pixels from an edge.
    alpha_floor = spec.get("outerAlphaFloor", ALPHA_FLOOR)
    opacity_threshold = alpha_threshold(alpha_floor)
    sources = []
    for source in spec["sources"]:
        path = Path(source["file"])
        actual = sha(path.read_bytes())
        require(actual == source["sha256"], f"source checksum mismatch in {path.name}")
        with Image.open(path) as raw:
            require("A" in raw.getbands(), f"source lacks alpha in {path.name}")
            sources.append((path.name, actual, raw.convert("RGBA")))
    clips, hashes = [], set()
    for frame in spec["frames"]:
        source = frame["source"]
        require(isinstance(source, int) and 0 <= source < len(sources), "bad source index")
        filename, digest, sheet = sources[source]
        x, y, w, h = frame["rect"]
        require(all(isinstance(value, int) for value in (x, y, w, h)) and
                x >= 0 and y >= 0 and w > 0 and h > 0 and x + w <= sheet.width and y + h <= sheet.height,
                "frame lies outside its original source")
        cell = sheet.crop((x, y, x + w, y + h))
        bbox, anchor = crop_and_anchor(cell, frame["anchor"], scale, pose, alpha_floor)
        l, t, r, b = bbox
        image = cell.crop(bbox)
        normalized = Image.composite(image, Image.new("RGBA", image.size),
                                     image.getchannel("A").point(opacity_threshold))
        painted = sha(f"{image.width}x{image.height}:".encode() + normalized.tobytes())
        require(painted not in hashes, "same visible drawing occurs twice in the animation")
        hashes.add(painted)
        provenance = {"sourceFile": filename, "sourceSHA256": digest, "sourceCell": [x, y, w, h],
                      "sourceCrop": [x+l, y+t, r-l, b-t], "paintedSHA256": painted}
        clips.append((image, anchor, provenance))

    gutter = spec.get("pageGutter", GUTTER)
    layout = spec.get('pageLayout')
    sheets, decoded = arrange(clips, gutter, decoded_limit=decoded_limit_for(pose),
                              layout=layout, compact_grid=spec.get("compactGrid", False),
                              compact_columns=spec.get("compactColumns", 2))
    output.parent.mkdir(parents=True, exist_ok=True)
    # Stage and verify the entire candidate before replacing no previous files.
    selected_encoder = which("cwebp") if encoder is None else encoder
    with tempfile.TemporaryDirectory(prefix="canvas-hero-", dir=output.parent) as temp:
        stage = Path(temp) / "candidate"
        stage.mkdir()
        pages, frames = [], []
        for index, (image, authored) in enumerate(sheets):
            png = Path(temp) / "page.png"
            asset = f"page-{index}.webp"
            webp = stage / asset
            encode_exact_webp(image, webp, selected_encoder, png)
            pages.append({"file": asset, "width": image.width, "height": image.height,
                          "sha256": sha(webp.read_bytes())})
            frames.extend(authored)
        if layout is not None:
            indices = [i for group, _ in layout_indices(layout, len(clips)) for i in group]
            frames = [frame for _, frame in sorted(zip(indices, frames))]
        manifest = {"version": 1, "status": "QA_PENDING", "heroId": spec["heroId"],
                    "pose": pose, "direction": direction, "scale": scale,
                    "canonicalBattleArtSHA256": spec["referenceSha256"],
                    "decodedRGBABytes": decoded, "pageGutter": gutter, "outerAlphaFloor": alpha_floor,
                    "pages": pages, "frames": frames}
        (stage / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
        stage.rename(output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("spec", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--cwebp", help="explicit encoder path; default prefers cwebp then exact Pillow")
    args = parser.parse_args()
    try:
        pack(json.loads(args.spec.read_text()), args.output, args.cwebp)
    except (OSError, KeyError, TypeError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Canvas pack rejected: {error}\n")


if __name__ == "__main__":
    main()
