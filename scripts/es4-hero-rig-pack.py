#!/usr/bin/env python3
"""Pack authored RGBA joints into one ES4 QA_PENDING review atlas.

Requires Pillow and the project's Polytool towebp (with cwebp on PATH).

Example: python scripts/es4-hero-rig-pack.py spec.json --output-dir docs/art-review/es4-hero-rig/knight/ne
Spec keys: hero, direction (E/SE/S/SW/W/NW/N/NE or 0..7), canonicalSource
(exact repo-relative Battle WebP), reference (native pixel canvas [w,h]), display
(existing game envelope [w,h]), anchor ([x,y]), optional poses and sourceNote,
and bones in back-to-front paint order. Each bone has name, role, parent (bone
name, index, null or -1), pivot ([x,y]), optional side/motion, and optionally an
image (RGBA PNG relative to the spec), crop ([left,top,right,bottom] in that
image; defaults to the full image), and origin ([x,y] of the untrimmed crop
in the reference canvas). Optional drawSize is the untrimmed crop's intended
[width,height] in reference units, distinct from source pixels. Omit these
image fields for transform-only sockets. An optional atlasLayout object maps
each painted bone's name to [x,y], the top-left of its trimmed pixels (not the
gutter). Omit atlasLayout to use automatic placement.
An optional angles object on a bone maps a declared clip pose to 2–16
[phase, local radians] keys, ordered from phase 0 to 1 with rotations in
[-pi/2, pi/2]. Idle, run and victory loops must end at their starting angle.
Windup and hold are one-shot cooldown windows; join the end of windup to
the start of hold. Missing tracks keep the renderer's procedural motion.
Input sources must be genuinely authored at their native dimensions. This
tool proves its own no-resampling and measured density, not upstream authorship
or artistic approval. No runtime art is enabled outside the review route.
"""

from __future__ import annotations

import argparse
import hashlib
from io import BytesIO
import json
import math
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ATLAS_SIZE = 1152
MAX_RGBA_BYTES = 5 * 1024 * 1024
GUTTER = 4
FACING = ("e", "se", "s", "sw", "w", "nw", "n", "ne")
ROLES = {"torso", "head", "cloth", "weapon-arm", "forearm", "weapon", "thigh", "shin", "foot"}
POSES = {"idle", "run", "attack", "cast", "dash", "hurt", "death", "victory", "special", "windup", "hold"}
LOOPING_POSES = {"idle", "run", "victory"}
DISPLAY = {
    "knight": [108, 134],
    "ranger": [111, 144],
    "wizard": [117, 147],
    "shadowblade": [125.28, 140.7],
    "spirit-summoner": [135.72, 147],
    "crimson-paladin": [125.28, 140.7],
}
ALPHA_FLOOR = [0] * 32 + [255] * 224


def demand(valid, message):
    if not valid:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def integer(value):
    return type(value) is int


def number(value):
    return type(value) in (int, float) and math.isfinite(value)


def pair(value, label, validator=number):
    demand(isinstance(value, list) and len(value) == 2 and all(map(validator, value)),
           f"{label}: expected two valid coordinates")
    return value


def canonical_source(hero):
    if hero in ("knight", "ranger", "wizard"):
        return f"src/assets/{hero}.webp"
    return f"src/assets/es2/production/heroes/{hero}/idle-ready@3x.webp"


def check_angles(tracks, poses, name):
    demand(isinstance(tracks, dict), f"{name}: angles must map declared poses to keyframes")
    for pose, keys in tracks.items():
        label = f"{name}.angles.{pose}"
        demand(pose in poses, f"{label}: pose is not declared by the clip")
        demand(isinstance(keys, list) and 2 <= len(keys) <= 16, f"{label}: expected 2–16 keyframes")
        previous = -1
        for key in keys:
            phase, radians = pair(key, label)
            demand(0 <= phase <= 1 and phase > previous, f"{label}: phases must increase strictly within 0–1")
            demand(abs(radians) <= math.pi / 2, f"{label}: radians must be within ±pi/2")
            previous = phase
        demand(keys[0][0] == 0 and keys[-1][0] == 1, f"{label}: first and last phases must be 0 and 1")
        if pose in LOOPING_POSES:
            demand(keys[0][1] == keys[-1][1], f"{label}: looping track must end at its starting angle")


def prepare(spec, directory, repo):
    demand(isinstance(spec, dict), "spec must be a JSON object")
    demand(set(spec) <= {"hero", "direction", "canonicalSource", "reference", "display",
                         "anchor", "poses", "sourceNote", "bones", "approval", "atlasLayout"},
           "unexpected top-level fields; native density cannot be overridden")
    demand(spec.get("approval", "QA_PENDING") == "QA_PENDING", "packer only writes QA_PENDING art")
    hero = spec.get("hero")
    demand(isinstance(hero, str) and hero in DISPLAY, "unknown hero ID")
    direction = spec.get("direction")
    if isinstance(direction, str) and direction.lower() in FACING:
        direction = FACING.index(direction.lower())
    demand(integer(direction) and 0 <= direction < len(FACING), "unknown direction")
    canonical = spec.get("canonicalSource")
    demand(canonical == canonical_source(hero), "canonicalSource must be the selected hero's exact Battle WebP")
    canonical_data = (repo / canonical).read_bytes()
    with Image.open(BytesIO(canonical_data)) as source:
        demand(source.format == "WEBP", "canonicalSource is not a WebP")
        source_size = list(source.size)

    display = pair(spec.get("display"), "display")
    demand(display == DISPLAY[hero], f"display must match the {hero} Battle calibration {DISPLAY[hero]}")
    reference = pair(spec.get("reference"), "reference", lambda v: integer(v) and 0 < v <= 4096)
    minimum = [math.ceil(v * 3) for v in display]
    demand(all(v >= m for v, m in zip(reference, minimum)), f"reference canvas is smaller than native 3× {minimum}")
    anchor = pair(spec.get("anchor"), "anchor")
    demand(all(0 <= v <= extent for v, extent in zip(anchor, reference)), "anchor is outside the reference")
    poses = spec.get("poses", ["idle"])
    demand(isinstance(poses, list) and bool(poses) and all(isinstance(p, str) and p in POSES for p in poses)
           and len(set(poses)) == len(poses), "poses must be non-empty and contain unique runtime pose names")
    note = spec.get("sourceNote", "")
    demand(isinstance(note, str), "sourceNote must be text")
    inputs = spec.get("bones")
    demand(isinstance(inputs, list) and 1 <= len(inputs) <= 32 and all(isinstance(b, dict) for b in inputs),
           "bones must contain 1–32 bone objects")
    names = [bone.get("name") for bone in inputs]
    demand(all(isinstance(name, str) and name.strip() for name in names) and len(set(names)) == len(names),
           "bone names must be unique nonempty strings")
    lookup = {name: i for i, name in enumerate(names)}
    sources = {}
    bones = []
    fragments = {}
    occupied = []
    for idx, item in enumerate(inputs):
        name = names[idx]
        demand(set(item) <= {"name", "parent", "role", "pivot", "origin", "image", "crop", "drawSize", "side", "motion", "angles"},
               f"{name}: unexpected bone fields")
        demand("parent" in item, f"{name}: parent is required (use null for the root)")
        parent = item["parent"]
        if isinstance(parent, str):
            parent = lookup.get(parent)
            demand(parent is not None, f"{name}: unknown parent bone")
        elif parent is None:
            parent = -1
        demand(integer(parent) and -1 <= parent < len(inputs) and parent != idx, f"{name}: invalid parent bone")
        role = item.get("role")
        demand(isinstance(role, str) and role in ROLES, f"{name}: unsupported role")
        pivot = pair(item.get("pivot"), f"{name}: pivot")
        demand(all(0 <= v <= extent for v, extent in zip(pivot, reference)), f"{name}: pivot outside reference")
        bone = dict(name=name, parent=parent, role=role, pivot=pivot)
        if "side" in item:
            demand(integer(item["side"]) and item["side"] in (0, 1), f"{name}: side must be 0 or 1")
            bone["side"] = item["side"]
        if "motion" in item:
            demand(number(item["motion"]) and 0 <= item["motion"] <= 1, f"{name}: motion must be 0–1")
            bone["motion"] = item["motion"]
        if "angles" in item:
            check_angles(item["angles"], poses, name)
            bone["angles"] = item["angles"]
        if "image" in item:
            demand(isinstance(item["image"], str) and item["image"], f"{name}: image must be a PNG path")
            origin = pair(item.get("origin"), f"{name}: origin")
            source_path = (directory / item["image"]).resolve()
            if source_path not in sources:
                data = source_path.read_bytes()
                with Image.open(BytesIO(data)) as png:
                    demand(png.mode == "RGBA" and png.format == "PNG" and png.n_frames == 1,
                           f"{name}: source must be a single-frame RGBA PNG")
                    sources[source_path] = (png.copy(), digest(data))
            image, checksum = sources[source_path]
            crop = item.get("crop", [0, 0, image.width, image.height])
            demand(isinstance(crop, list) and len(crop) == 4 and all(map(integer, crop)),
                   f"{name}: crop must be four integer bounds")
            left, top, right, bottom = crop
            demand(0 <= left < right <= image.width and 0 <= top < bottom <= image.height,
                   f"{name}: crop is outside the native PNG")
            crop_size = [right - left, bottom - top]
            draw_size = pair(item.get("drawSize", crop_size), f"{name}: drawSize", lambda v: number(v) and v > 0)
            scales = [d / s for d, s in zip(draw_size, crop_size)]
            # Source pixels are real; drawSize never resamples staging art, but constrains final display density.
            demand(all(src + 1e-9 >= 3 * draw * game / ref
                       for src, draw, game, ref in zip(crop_size, draw_size, display, reference)),
                   f"{name}: drawSize exceeds native 3× density for this crop")
            fragment = image.crop(tuple(crop))
            alpha = fragment.getchannel("A")
            bounds = alpha.getbbox()
            strong = alpha.point(ALPHA_FLOOR).getbbox()
            demand(bounds is not None and strong is not None, f"{name}: empty or nearly invisible crop")
            x0, y0, x1, y1 = bounds
            draw_x, draw_y = [origin[i] + bounds[i] * scales[i] for i in range(2)]
            demand(draw_x >= -1e-9 and draw_y >= -1e-9 and origin[0] + x1 * scales[0] <= reference[0] + 1e-9
                   and origin[1] + y1 * scales[1] <= reference[1] + 1e-9,
                   f"{name}: visible art extends outside the reference")
            frect = tuple(origin[i % 2] + v * scales[i % 2] for i, v in enumerate(strong))
            # Effects or long weapons cannot make undersized body artwork qualify as 3×.
            if role != "weapon":
                occupied.append(frect)
            fragment = fragment.crop(bounds)
            fragments[idx] = fragment
            bone.update(origin=[draw_x, draw_y], sourceCrop=[left + x0, top + y0, left + x1, top + y1],
                        authoredPixels=list(fragment.size), sourcePngSha256=checksum,
                        sourcePngDimensions=list(image.size))
            if "drawSize" in item:
                bone["drawSize"] = [s * d for s, d in zip(fragment.size, scales)]
        else:
            demand(not {"origin", "crop", "drawSize"}.intersection(item), f"{name}: joint without image cannot have image geometry")
        bones.append(bone)

    seen = set()
    for index in range(len(bones)):
        chain = set()
        parent = index
        while parent != -1 and parent not in seen:
            demand(parent not in chain, f"{names[index]}: parent cycle")
            chain.add(parent)
            parent = bones[parent]["parent"]
        seen |= chain
    roots = [bone for bone in bones if bone["parent"] == -1]
    demand(len(roots) == 1 and roots[0]["role"] == "torso", "rig must have one torso root")
    demand(bool(occupied), "rig has no visible non-weapon parts")
    body_bounds = [min(r[i] for r in occupied) if i < 2 else max(r[i] for r in occupied) for i in range(4)]
    body_size = [body_bounds[i + 2] - body_bounds[i] for i in range(2)]
    demand(all(v + 1e-9 >= m for v, m in zip(body_size, minimum)),
           f"visible body is {body_size}; needs native 3× {minimum} excluding weapons and transparency")
    manifest = dict(hero=hero, direction=direction, approval="QA_PENDING", native3x=True, display=display,
                    reference=reference, anchor=anchor, poses=poses, asset="hero-rig-atlas.webp",
                    bones=bones, provenance=dict(canonicalWebp=canonical, canonicalSha256=digest(canonical_data),
                    sourceDimensions=source_size, packer="es4-hero-rig-pack-v1", sourceNote=note,
                    authoredBodyBounds=body_bounds, minimumNative3xReference=minimum, gutter=GUTTER,
                    artReview="Native-size RGBA crops, no resampling. Upstream authorship, in-game identity, joint motion and production approval not certified."))
    return manifest, fragments


def layout(fragments, limit, strategy="longest"):
    """Deterministic MaxRects layout with a 4px transparent gutter on each side."""
    free = [(0, 0, limit, limit)]
    positions = {}
    def sort_key(index):
        width, height = fragments[index].size
        longest, area = max(width, height), width * height
        if strategy == "height":
            return -height, -width, index
        if strategy == "balance":
            # Place wide horizontal pieces earlier; they otherwise strand tall gaps.
            return 5 * height - 3 * width, -longest, -area, index
        return -longest, -area, index

    order = sorted(fragments, key=sort_key)
    def score(dw, dh):
        sides = min(dw, dh), max(dw, dh)
        return sides[::-1] if strategy == "height" else sides
    for index in order:
        width, height = fragments[index].size
        w, h = width + 2 * GUTTER, height + 2 * GUTTER
        candidates = [
            (*score(fw - w, fh - h), y, x)
            for x, y, fw, fh in free if fw >= w and fh >= h
        ]
        if not candidates:
            return None
        _, _, y, x = min(candidates)
        positions[index] = [x + GUTTER, y + GUTTER, width, height]
        updated = []
        for fx, fy, fw, fh in free:
            fr, fb = fx + fw, fy + fh
            if x >= fr or x + w <= fx or y >= fb or y + h <= fy:
                updated.append((fx, fy, fw, fh))
                continue
            if x > fx:
                updated.append((fx, fy, x - fx, fh))
            if x + w < fr:
                updated.append((x + w, fy, fr - x - w, fh))
            if y > fy:
                updated.append((fx, fy, fw, y - fy))
            if y + h < fb:
                updated.append((fx, y + h, fw, fb - y - h))
        updated = list(dict.fromkeys(updated))
        free = [a for a in updated if not any(
            a != b and b[0] <= a[0] and b[1] <= a[1]
            and b[0] + b[2] >= a[0] + a[2] and b[1] + b[3] >= a[1] + a[3]
            for b in updated
        )]
    size = tuple(max(rect[axis] + rect[axis + 2] + GUTTER for rect in positions.values()) for axis in (0, 1))
    return size, positions


def explicit_layout(request, fragments, bones):
    painted = {bones[index]["name"]: index for index in fragments}
    demand(isinstance(request, dict) and request.keys() == painted.keys(),
           "atlasLayout must contain exactly all painted bone names")
    positions = {}
    for name, index in painted.items():
        x, y = pair(request[name], f"atlasLayout.{name}", integer)
        demand(min(x, y) >= GUTTER, f"atlasLayout.{name}: at least {GUTTER}px perimeter gutter is required")
        w, h = fragments[index].size
        demand(x + w + GUTTER <= ATLAS_SIZE and y + h + GUTTER <= ATLAS_SIZE,
               f"atlasLayout.{name}: atlas exceeds review {ATLAS_SIZE}×{ATLAS_SIZE} limit including the perimeter gutter")
        gap = 2 * GUTTER
        for previous, (a, b, aw, bh) in positions.items():
            demand(x + w + gap <= a or a + aw + gap <= x or y + h + gap <= b or b + bh + gap <= y,
                   f"atlasLayout.{name}: must have {gap}px separation from {bones[previous]['name']}")
        positions[index] = [x, y, w, h]
    size = tuple(max(rect[axis] + rect[axis + 2] + GUTTER for rect in positions.values()) for axis in (0, 1))
    demand(math.prod(size) * 4 <= MAX_RGBA_BYTES, "atlasLayout exceeds 5 MiB decoded RGBA budget")
    return size, positions


def pack(fragments, placement=None):
    if placement is None:
        for strategy in ("longest", "height", "balance"):
            candidates = [result for limit in (1024, *range(1040, ATLAS_SIZE + 1, 16))
                          if (result := layout(fragments, limit, strategy))
                          and math.prod(result[0]) * 4 <= MAX_RGBA_BYTES]
            if candidates:
                break
        demand(bool(candidates), f"atlas exceeds review {ATLAS_SIZE}×{ATLAS_SIZE}/5 MiB budget; never shrink source art")
        placement = min(candidates, key=lambda entry: (math.prod(entry[0]), max(entry[0])))
    size, positions = placement
    atlas = Image.new("RGBA", size)
    for index, (x, y, _, _) in positions.items():
        atlas.paste(fragments[index], (x, y))
    return atlas, positions


def build(spec_path, output, repo=ROOT):
    demand(not output.exists(), f"output already exists: {output}")
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    manifest, fragments = prepare(spec, spec_path.parent, repo)
    if "atlasLayout" in spec:
        placement = explicit_layout(spec["atlasLayout"], fragments, manifest["bones"])
        manifest["provenance"]["atlasLayout"] = "explicit"
        atlas, positions = pack(fragments, placement)
    else:
        atlas, positions = pack(fragments)
    manifest["atlas"] = list(atlas.size)
    for index, rect in positions.items():
        manifest["bones"][index]["rect"] = rect
    alpha = atlas.getchannel("A").tobytes()
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".es4-rig-pack-", dir=output.parent) as temporary:
        work = Path(temporary)
        staging_path = work / "hero-rig-atlas.png"
        webp_path = work / "hero-rig-atlas.webp"
        atlas.save(staging_path, format="PNG")
        staging_hash = digest(staging_path.read_bytes())
        conversion = subprocess.run(["towebp"], cwd=work, text=True, stdout=subprocess.PIPE,
                                    stderr=subprocess.STDOUT, check=False)
        demand(conversion.returncode == 0 and webp_path.is_file(), f"towebp failed: {conversion.stdout.strip()}")
        data = webp_path.read_bytes()
        with Image.open(BytesIO(data)) as decoded:
            demand(decoded.format == "WEBP" and decoded.size == atlas.size and decoded.mode == "RGBA"
                   and decoded.getchannel("A").tobytes() == alpha, "encoded atlas does not preserve source alpha exactly")
        manifest["integrity"] = dict(conversion="Polytool bare towebp (lossy color, exact decoded alpha)",
            stagingPngSha256=staging_hash, rgbaMode="RGBA", alphaBounds=list(atlas.getbbox()),
            decodedAlphaSha256=digest(alpha), decodedAtlasBytes=atlas.width * atlas.height * 4,
            webpSha256=digest(data), webpBytes=len(data))
        staged = work / "clip"
        staged.mkdir()
        webp_path.rename(staged / "hero-rig-atlas.webp")
        (staged / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        staged.rename(output)
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("spec", type=Path)
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    try:
        result = build(args.spec.resolve(), args.output_dir.resolve())
    except (ValueError, OSError, OverflowError) as exc:
        parser.exit(1, f"es4-hero-rig-pack: {exc}\n")
    print(f"{result['hero']}/{FACING[result['direction']]}: {result['atlas'][0]}×{result['atlas'][1]} QA_PENDING atlas")
    return 0


if __name__ == "__main__":
    sys.exit(main())
