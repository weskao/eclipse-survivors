#!/usr/bin/env python3
"""Audit 1024px hero-rig readiness and stage exact-pixel, QA_PENDING repacks.

Default: inventory the six review heroes and print a JSON feasibility report.
Single clip: --manifest path/to/manifest.json
Optional: --candidate-dir /tmp/new-dir (one clip, outside this repository).
Pass --allow-two-pages to stage an exact pair if there is no single-page fit.

This migrates already encoded art; it generates no new art. Existing conforming
WebPs are copied byte-for-byte, and repacks are lossless and checked by decoding.
The source art, manifests, registry and approval are never changed. A failed
packing heuristic is distinguished from a mathematical area impossibility.
"""
from __future__ import annotations

import argparse
from copy import deepcopy
from dataclasses import dataclass
import hashlib
from importlib.util import module_from_spec, spec_from_file_location
from io import BytesIO
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

from PIL import Image

SPEC = spec_from_file_location("review_packer", Path(__file__).with_name("es4-hero-rig-pack.py"))
assert SPEC is not None and SPEC.loader is not None
PACKER = module_from_spec(SPEC)
SPEC.loader.exec_module(PACKER)
ROOT = Path(__file__).resolve().parents[1]
REVIEW = ROOT / "docs/art-review/es4-hero-rig"
HEROES = ("knight", "ranger", "wizard", "shadowblade", "spirit-summoner", "crimson-paladin")
LIMIT = 1024  # Same per-texture cap as hero-skeleton.ts production prepare().
GUTTER = PACKER.GUTTER
Rect = tuple[int, int, int, int]


@dataclass
class Plan:
    manifest: dict
    source_bytes: bytes
    atlas: Image.Image
    # One decoded crop per distinct exact RGBA tile; each bone keeps paint order.
    tiles: dict[int, Image.Image]
    bone_to_tile: dict[int, int]
    status: str
    padded_area: int
    bare_area: int
    layout: tuple[tuple[int, int], dict[int, Rect]] | None

    def report(self):
        split = split_layouts(self.tiles) if self.status in ("area-blocked", "layout-unresolved") else None
        return {
            "hero": self.manifest["hero"],
            "facing": PACKER.FACING[self.manifest["direction"]].upper(),
            "sourceAtlas": list(self.atlas.size),
            "status": self.status,
            "limit": LIMIT,
            "gutter": GUTTER,
            "distinctTiles": len(self.tiles),
            "bareRectangleArea": self.bare_area,
            "paddedRectangleArea": self.padded_area,
            "candidateAtlas": list(self.layout[0]) if self.layout else
                list(self.atlas.size) if self.status == "reuse" else None,
            "proposedTwoPageAtlases": [list(page[0]) for page in split] if split else None,
            "proposedTwoPageDecodedBytes": sum(w*h*4 for (w,h), _ in split) if split else None,
        }


def digest(data):
    return hashlib.sha256(data).hexdigest()


def demand(condition, message):
    if not condition:
        raise ValueError(message)


def bounds(rect):
    x, y, w, h = rect
    return x, y, x + w, y + h


def crop_gutter_is_clear(alpha, rect):
    x, y, right, bottom = bounds(rect)
    regions = ((x-GUTTER, y-GUTTER, right+GUTTER, y),
               (x-GUTTER, bottom, right+GUTTER, bottom+GUTTER),
               (x-GUTTER, y, x, bottom),
               (right, y, right+GUTTER, bottom))
    return not any(alpha.crop(region).getbbox() for region in regions)


def best_layout(tiles):
    layouts = (PACKER.layout(tiles, LIMIT, strategy) for strategy in ("longest", "height", "balance"))
    return min((v for v in layouts if v is not None),
               key=lambda v: (v[0][0] * v[0][1], max(v[0]), v[0]), default=None)


def split_layouts(tiles):
    """Feasibility only: the production renderer cannot consume pages yet."""
    if len(tiles) < 2:
        return None
    def tile_area(index):
        tile = tiles[index]
        return (tile.width + 2*GUTTER) * (tile.height + 2*GUTTER)
    groups = [{}, {}]
    areas = [0, 0]
    for index in sorted(tiles, key=lambda i: (-tile_area(i), i)):
        group = areas.index(min(areas))
        groups[group][index] = tiles[index]
        areas[group] += tile_area(index)
    pages = [best_layout(group) for group in groups]
    return pages if all(pages) else None


def audit(path):
    manifest = json.loads(path.read_text(encoding="utf-8"))
    demand(manifest.get("approval") == "QA_PENDING" and manifest.get("native3x") is True,
           "input must be a native 3x QA_PENDING review clip")
    demand(manifest.get("hero") in HEROES and type(manifest.get("direction")) is int and
           0 <= manifest["direction"] < len(PACKER.FACING), "invalid hero or facing")
    demand(manifest.get("asset") == "hero-rig-atlas.webp", "unexpected input asset path")
    demand(manifest["provenance"]["gutter"] == GUTTER, "unexpected declared gutter")
    source = (path.parent / manifest["asset"]).read_bytes()
    integrity = manifest["integrity"]
    demand(integrity["webpBytes"] == len(source) and integrity["webpSha256"] == digest(source),
           "input WebP size or SHA-256 mismatch")
    with Image.open(BytesIO(source)) as decoded:
        demand(decoded.format == "WEBP" and decoded.n_frames == 1 and decoded.mode == "RGBA" and
               list(decoded.size) == manifest["atlas"], "input WebP mode or dimensions mismatch")
        atlas = decoded.copy()
    alpha = atlas.getchannel("A")
    demand(integrity["decodedAlphaSha256"] == digest(alpha.tobytes()), "input alpha SHA-256 mismatch")

    tiles, bone_to_tile, tile_index = {}, {}, {}
    for index, bone in enumerate(manifest["bones"]):
        if "rect" not in bone:
            continue
        rect = bone["rect"]
        demand(len(rect) == 4 and all(type(n) is int for n in rect), "invalid source crop coordinates")
        x, y, w, h = rect
        demand(w > 0 and h > 0 and x >= GUTTER and y >= GUTTER and
               x+w+GUTTER <= atlas.width and y+h+GUTTER <= atlas.height,
               "source crop or gutter outside the atlas")
        demand(crop_gutter_is_clear(alpha, rect), "source gutter has visible neighboring pixels")
        tile = atlas.crop(bounds(rect))
        demand(tile.getchannel("A").getbbox(), "source painted crop is fully transparent")
        key = (tile.size, tile.tobytes())
        if key not in tile_index:
            tile_index[key] = len(tiles)
            tiles[tile_index[key]] = tile
        bone_to_tile[index] = tile_index[key]
    demand(bool(tiles), "manifest contains no painted tiles")
    padded_area = sum((i.width + 2*GUTTER) * (i.height + 2*GUTTER) for i in tiles.values())
    bare_area = sum(i.width * i.height for i in tiles.values())
    layout = None
    if max(atlas.size) <= LIMIT:
        status = "reuse"
    elif padded_area > LIMIT**2:
        status = "area-blocked"
    else:
        layout = best_layout(tiles)
        status = "repack" if layout else "layout-unresolved"
    return Plan(manifest, source, atlas, tiles, bone_to_tile, status, padded_area, bare_area, layout)


def encode_page(plan, size, positions):
    relocated = Image.new("RGBA", size)
    for index, rect in positions.items():
        relocated.paste(plan.tiles[index], rect[:2])
    buffer = BytesIO()
    # Exact lossless WebP migrates decoded review pixels, not the raw source artwork.
    metadata = {key: plan.atlas.info[key] for key in ("icc_profile", "exif", "xmp") if plan.atlas.info.get(key)}
    relocated.save(buffer, format="WEBP", lossless=True, exact=True, method=6, **metadata)
    data = buffer.getvalue()
    rgba = relocated.tobytes()
    with Image.open(BytesIO(data)) as checked:
        demand(checked.mode == "RGBA" and checked.size == size and checked.tobytes() == rgba,
               "lossless WebP does not match all staged RGBA pixels")
        demand(all(checked.info.get(k) == v for k, v in metadata.items()), "WebP lost source metadata")
        alpha = checked.getchannel("A")
        for tile_index, rect in positions.items():
            demand(checked.crop(bounds(rect)).tobytes() == plan.tiles[tile_index].tobytes(),
                   "decoded tile changed during packing")
            demand(crop_gutter_is_clear(alpha, rect), "candidate gutter contains visible pixels")
    return data, {
        "conversion": "Lossless exact WebP migration of existing WebP",
        "rgbaMode": "RGBA",
        "alphaBounds": list(alpha.getbbox()),
        "decodedAlphaSha256": digest(alpha.tobytes()),
        "decodedRgbaSha256": digest(rgba),
        "decodedAtlasBytes": len(rgba),
        "webpSha256": digest(data),
        "webpBytes": len(data),
    }


def materialize(plan, output, *, allow_two_pages=False):
    demand(not output.exists(), "output directory already exists")
    demand(not output.resolve().is_relative_to(ROOT), "candidate must be staged outside the repository")
    result = deepcopy(plan.manifest)
    if plan.status == "reuse":
        outputs = {result["asset"]: plan.source_bytes}
    else:
        pages = [plan.layout] if plan.layout else split_layouts(plan.tiles) if allow_two_pages else None
        demand(pages, "no proven single-atlas output for this clip; pair output explicitly requires --allow-two-pages and a proven pair")
        outputs = {}
        additions = []
        locations = {}
        old_integrity = result["integrity"]
        for page, (size, positions) in enumerate(pages):
            asset = result["asset"] if not page else "hero-rig-atlas-p2.webp"
            data, integrity = encode_page(plan, size, positions)
            outputs[asset] = data
            if page:
                additions.append({"atlas": list(size), "asset": asset, "integrity": integrity})
            else:
                result["atlas"] = list(size)
                result["integrity"] = integrity
            for tile, rect in positions.items():
                demand(tile not in locations, "tile staged in multiple texture pages")
                locations[tile] = page, rect
        demand(set(locations) == set(plan.tiles), "candidate does not contain every source tile")
        if additions:
            result["additionalAtlases"] = additions
        for bone_index, tile in plan.bone_to_tile.items():
            page, rect = locations[tile]
            result["bones"][bone_index]["rect"] = list(rect)
            if additions:
                result["bones"][bone_index]["atlasPage"] = page
        result["provenance"]["atlasRepack"] = {
            "method": "Relocate exact decoded RGBA crops; deduplicate only identical tile bytes; no resampling",
            "sourceAtlas": list(plan.atlas.size),
            "sourceIntegrity": old_integrity,
            "priorAtlasLayout": result["provenance"].get("atlasLayout"),
            "approval": "QA_PENDING",
            "sourceEvidenceOnly": "Existing visual evidence refers to the input review atlas; rerun Battle QA.",
        }
        result["provenance"]["atlasLayout"] = f"production-size candidate ({len(pages)} texture page(s))"
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".hero-atlas-candidate-", dir=output.parent) as temporary:
        staged = Path(temporary) / "candidate"
        staged.mkdir()
        for asset, data in outputs.items():
            (staged / asset).write_bytes(data)
        (staged / "manifest.json").write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n",
                                              encoding="utf-8")
        staged.rename(output)
    return result


def inventory():
    paths = sorted(path for hero in HEROES for path in (REVIEW / hero).rglob("manifest.json")
                   if (path.parent / "hero-rig-atlas.webp").is_file())
    cases = [audit(path).report() for path in paths]
    identities = {(r["hero"], r["facing"]) for r in cases}
    expected = {(hero, facing.upper()) for hero in HEROES for facing in PACKER.FACING}
    demand(len(cases) == len(expected) and identities == expected, "inventory missing or duplicates a hero/facing")
    counts = {state: sum(r["status"] == state for r in cases)
              for state in ("reuse", "repack", "area-blocked", "layout-unresolved")}
    split_bytes = [r["proposedTwoPageDecodedBytes"] for r in cases if r["proposedTwoPageAtlases"]]
    return {"scope": "atlas packaging only; not production or visual approval",
            "counts": counts, "twoPageFeasibilityOnly": len(split_bytes),
            "largestTwoPageFacingDecodedBytes": max(split_bytes, default=None), "facings": cases}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path)
    parser.add_argument("--candidate-dir", type=Path)
    parser.add_argument("--allow-two-pages", action="store_true")
    args = parser.parse_args()
    if args.candidate_dir and not args.manifest:
        parser.error("--candidate-dir requires one --manifest")
    if args.allow_two_pages and not args.candidate_dir:
        parser.error("--allow-two-pages requires --candidate-dir")
    try:
        if args.manifest:
            plan = audit(args.manifest)
            output = plan.report()
            if args.candidate_dir:
                candidate = materialize(plan, args.candidate_dir, allow_two_pages=args.allow_two_pages)
                output["stagedAtlasPages"] = [candidate["atlas"], *(p["atlas"] for p in candidate.get("additionalAtlases", []))]
                output["stagedApproval"] = candidate["approval"]
        else:
            output = inventory()
        print(json.dumps(output, indent=2, ensure_ascii=False))
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f"Hero rig atlas: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
