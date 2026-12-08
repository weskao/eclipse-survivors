#!/usr/bin/env python3
"""Build a lossless packing recipe from new storyboard cells and reviewed foot anchors."""

import argparse
from hashlib import sha256
from io import BytesIO
import json
import math
from pathlib import Path
import re

from PIL import Image, ImageOps

from es4_hero_canvas_pack import (FRAME_COUNTS, HEROES, alpha_threshold, arrange, crop_and_anchor,
                                 decoded_limit_for, require)

COMPASS = ('e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne')


def visible_pose_key(art, threshold):
    """Identify an exact tight crop even when placed or flipped in another sheet."""
    visible = Image.composite(art, Image.new('RGBA', art.size), art.getchannel('A').point(threshold))
    size = f'{art.width}x{art.height}:'.encode()
    return min(sha256(size + frame.tobytes()).digest() for frame in (visible, ImageOps.mirror(visible)))


def grid_recipe(*, hero, pose, direction, scale, baseline, sources, columns, rows, order,
                outer_alpha=8, page_gutter=2, page_layout=None):
    require(hero in HEROES and pose in FRAME_COUNTS and direction in COMPASS,
            'select an exact hero, Battle action, and compass direction')
    require(type(scale) in (int, float) and math.isfinite(scale) and 0 < scale <= 1 / 3,
            'use one native 3× or higher Battle scale for the whole clip')
    require(type(columns) is int and type(rows) is int and 0 < columns <= 12 and 0 < rows <= 12,
            'invalid regular source grid')
    require(isinstance(baseline, dict) and baseline.get('heroId') == hero and
            isinstance(baseline.get('canonicalBattleArtSHA256'), str) and
            re.fullmatch(r'[0-9a-f]{64}', baseline['canonicalBattleArtSHA256']),
            'record this hero’s byte-bound original Battle reference')
    require(isinstance(order, list) and len(order) == FRAME_COUNTS[pose],
            f'{pose} needs {FRAME_COUNTS[pose]} ordered cells and individually reviewed ground anchors')
    require(0 < len(sources) <= len(order), 'provide the actual source images')
    threshold, drawings = alpha_threshold(outer_alpha), {}
    art, source_entries, frames, picked, tiles = [], [], [], set(), []
    for path in sources:
        raw = path.read_bytes()
        with Image.open(BytesIO(raw)) as im:
            require(im.format in ('PNG', 'WEBP') and 'A' in im.getbands() and max(im.size) <= 4096,
                    f'{path.name}: not a bounded transparent PNG or WebP')
            require(im.width % columns == 0 and im.height % rows == 0,
                    f'{path.name}: grid does not divide into whole-pixel native cells')
            art.append(im.convert('RGBA'))
        source_entries.append({'file': str(path), 'sha256': sha256(raw).hexdigest()})

    for i, choice in enumerate(order):
        require(isinstance(choice, dict) and type(choice.get('sheet')) is int and type(choice.get('cell')) is int,
                f'drawing {i+1}: choose a source sheet and a row-major cell')
        sheet, cell = choice['sheet'], choice['cell']
        anchor = choice.get('anchor')
        require(0 <= sheet < len(art) and 0 <= cell < columns * rows and (sheet, cell) not in picked,
                f'drawing {i+1}: invalid or repeated source cell')
        require(isinstance(anchor, list) and len(anchor) == 2 and all(type(v) in (int, float) for v in anchor),
                f'drawing {i+1}: measure a real ground anchor in source-cell pixels')
        picked.add((sheet, cell))
        source = art[sheet]
        w, h = source.width // columns, source.height // rows
        x, y = cell % columns * w, cell // columns * h
        tile = source.crop((x, y, x + w, y + h))
        try:
            crop, local_anchor = crop_and_anchor(tile, anchor, scale, pose, outer_alpha)
        except ValueError as error:
            raise ValueError(f'drawing {i+1}: {error}') from error
        cropped = tile.crop(crop)
        key = visible_pose_key(cropped, threshold)
        if key in drawings:
            raise ValueError(f'drawing {i+1}: exact or mirrored visible copy of drawing {drawings[key]}')
        drawings[key] = i + 1
        frames.append({'source': sheet, 'rect': [x, y, w, h], 'anchor': anchor})
        tiles.append((cropped, local_anchor, {}))

    # Fail early on actual cropped texture cost. Nothing is encoded or
    # resized, and only the explicit author-supplied placements are kept.
    arrange(tiles, page_gutter, decoded_limit=decoded_limit_for(pose), layout=page_layout)
    return {'heroId': hero, 'pose': pose, 'direction': COMPASS.index(direction), 'scale': scale,
            'referenceSha256': baseline['canonicalBattleArtSHA256'], 'sources': source_entries,
            'frames': frames, 'outerAlphaFloor': outer_alpha, 'pageGutter': page_gutter,
            **({'pageLayout': page_layout} if page_layout is not None else {})}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--hero', choices=sorted(HEROES), required=True)
    parser.add_argument('--pose', choices=FRAME_COUNTS, required=True)
    parser.add_argument('--direction', choices=COMPASS, required=True)
    parser.add_argument('--scale', type=float, required=True)
    parser.add_argument('--columns', type=int, default=3)
    parser.add_argument('--rows', type=int, default=2)
    parser.add_argument('--baseline', type=Path, required=True)
    parser.add_argument('--anchors', type=Path, required=True, help='ordered JSON objects with sheet, cell, anchor')
    parser.add_argument('--page-layout', type=Path, help='optional JSON page grouping, preserving each original cel')
    parser.add_argument('output', type=Path)
    parser.add_argument('sheets', type=Path, nargs='+')
    a = parser.parse_args()
    try:
        recipe = grid_recipe(hero=a.hero, pose=a.pose, direction=a.direction, scale=a.scale,
                             baseline=json.loads(a.baseline.read_text()), sources=a.sheets,
                             columns=a.columns, rows=a.rows, order=json.loads(a.anchors.read_text()),
                             page_layout=json.loads(a.page_layout.read_text()) if a.page_layout else None)
        with a.output.open('x') as destination:
            destination.write(json.dumps(recipe, indent=2) + '\n')
    except (OSError, TypeError, ValueError) as error:
        parser.exit(1, f'Canvas source recipe rejected: {error}\n')


if __name__ == '__main__':
    main()
