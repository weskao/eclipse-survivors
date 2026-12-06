#!/usr/bin/env python3
"""Audit every byte-bound native Battle Canvas pack, without approving playback."""

import argparse
import hashlib
import json
import math
import re
from collections import Counter
from pathlib import Path

from PIL import Image, ImageDraw

HEROES = {'knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'}
DIRECTIONS = ('e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne')
FRAMES = {'idle': 8, 'run': 10, 'basic': 12, 'q': 12, 'dash': 6, 'hurt': 4, 'death': 8, 'victory': 8}
MAX_SIDE = 1280
FRONT_ASSETS = {'idle-staff-glint.webp', 'idle-hand-fringe.webp'}
FAMILIARS = {'idle-fox.webp', 'hurt-familiar.webp'}
PAGE = re.compile(r'page-(?:0|[1-9][0-9]{0,2})\.webp\Z')
SHA = re.compile(r'[0-9a-f]{64}\Z')


def check(value, message):
    if not value:
        raise ValueError(message)


def number(value):
    if type(value) not in (int, float):
        return False
    try:
        return math.isfinite(value)
    except OverflowError:
        return False


def read_page(folder, page, allow):
    name = page.get('file')
    check(isinstance(name, str) and allow(name), 'unrecognized image name')
    path = folder / name
    check(path.is_file() and not path.is_symlink(), f'{name}: missing local image')
    checksum = hashlib.sha256(path.read_bytes()).hexdigest()
    check(checksum == page.get('sha256'), f'{name}: SHA-256 mismatch')
    with Image.open(path) as image:
        w, h = image.size
        check(type(page.get('width')) is int and type(page.get('height')) is int and
              0 < w <= MAX_SIDE and 0 < h <= MAX_SIDE and image.size == (page['width'], page['height']),
              f'{name}: bad texture dimensions')
        check(image.format == 'WEBP' and 'A' in image.getbands(), f'{name}: not a transparent WebP')
        return image.convert('RGBA')


def audit_pack(path):
    m = json.loads(path.read_text())
    check(isinstance(m, dict), 'manifest must be an object')
    hero = path.parent.parent.name
    pose, sep, direction = path.parent.name.rpartition('-')
    check(sep and hero in HEROES and pose in FRAMES and direction in DIRECTIONS, 'unknown hero, action or facing')
    check(m.get('version') == 1 and m.get('status') in {'QA_PENDING', 'APPROVED'}, 'unsupported manifest')
    check((m.get('heroId'), m.get('pose'), m.get('direction')) == (hero, pose, DIRECTIONS.index(direction)),
          'manifest identity disagrees with its path')
    check(isinstance(m.get('canonicalBattleArtSHA256'), str) and SHA.fullmatch(m['canonicalBattleArtSHA256']),
          'no byte-bound original Battle reference')
    scale, gutter, floor = m.get('scale'), m.get('pageGutter', 3), m.get('outerAlphaFloor', 5)
    check(number(scale) and 0 < scale <= 1 / 3, 'asset would draw above native 3× scale')
    check(type(gutter) is int and gutter in (2, 3) and type(floor) is int and 5 <= floor <= 8,
          'unsupported gutter or outer alpha floor')
    pages, frames, cosmetics = m.get('pages'), m.get('frames'), m.get('cosmetics', [])
    check(isinstance(frames, list) and len(frames) == FRAMES[pose], 'incomplete frame sequence')
    check(isinstance(pages, list) and 0 < len(pages) <= len(frames), 'bad page list')
    check(isinstance(cosmetics, list) and len(cosmetics) <= 2 and
          (not cosmetics or pose == 'idle' or hero == 'spirit-summoner' and pose in {'dash', 'hurt'}),
          'cosmetic asset outside an allowed action')
    budget = {'hurt': 4.5, 'dash': 7.5}.get(pose, 12) * 1024 ** 2
    decoded = 0
    for d in [*pages, *cosmetics]:
        check(isinstance(d, dict) and all(type(d.get(side)) is int and 0 < d[side] <= MAX_SIDE
                                         for side in ('width', 'height')), 'invalid declared page size')
        decoded += d['width'] * d['height'] * 4
    check(decoded <= budget and decoded == m.get('decodedRGBABytes'), 'incorrect or over-budget decoded memory')
    check(len({d.get('file') for d in [*pages, *cosmetics]}) == len(pages) + len(cosmetics), 'duplicate page file')
    art = [read_page(path.parent, p, PAGE.fullmatch) for p in pages]
    masks = [Image.new('1', page.size, 0) for page in art]
    body_pixels = [Image.new('1', page.size, 0) for page in art]
    used, seen = set(), set()
    hard_alpha = [255 if alpha > floor else 0 for alpha in range(256)]
    for i, f in enumerate(frames):
        check(isinstance(f, dict) and type(f.get('page')) is int and 0 <= f['page'] < len(art),
              f'frame {i}: invalid page index')
        index = f['page']
        rect, anchor = f.get('rect'), f.get('anchor')
        check(isinstance(rect, list) and len(rect) == 4 and all(type(v) is int for v in rect), f'frame {i}: invalid crop')
        x, y, w, h = rect
        pw, ph = art[index].size
        check(w > 0 and h > 0 and min(x, y, pw - x - w, ph - y - h) >= gutter,
              f'frame {i}: no safe page margin')
        check(isinstance(anchor, list) and len(anchor) == 2 and all(number(v) for v in anchor) and
              0 <= anchor[0] <= w and 0 <= anchor[1] and (anchor[1] - h) * scale <= (36 if pose in {'run', 'dash'} else 0),
              f'frame {i}: invalid ground anchor')
        # Grow every rectangle by one pixel: two visible bodies cannot touch.
        apron = (x - 1, y - 1, x + w + 1, y + h + 1)
        check(not masks[index].crop(apron).getbbox(), f'frame {i}: overlapping crops or missing gutters')
        ImageDraw.Draw(masks[index]).rectangle((apron[0], apron[1], apron[2] - 1, apron[3] - 1), fill=1)
        ImageDraw.Draw(body_pixels[index]).rectangle((x, y, x + w - 1, y + h - 1), fill=1)
        cell = art[index].crop((x, y, x + w, y + h))
        visible = cell.getchannel('A').point(hard_alpha)
        bounds = visible.getbbox()
        check(bounds is not None, f'frame {i}: no body pixels')
        normalized = Image.composite(cell, Image.new('RGBA', cell.size), visible)
        pixel_hash = hashlib.sha256(f'{w}x{h}:'.encode() + normalized.tobytes()).hexdigest()
        content = normalized.crop(bounds)
        content_hash = hashlib.sha256(f'{content.width}x{content.height}:'.encode() + content.tobytes()).hexdigest()
        check(content_hash not in seen, f'frame {i}: repeated body pixels')
        provenance = f.get('provenance', {})
        check(isinstance(provenance, dict) and provenance.get('paintedSHA256') == pixel_hash,
              f'frame {i}: painted frame hash differs')
        seen.add(content_hash)
        used.add(index)
    check(len(used) == len(art), 'unused decoded body page')
    for page, body in zip(art, body_pixels):
        outside = Image.composite(Image.new('L', page.size, 0), page.getchannel('A'), body)
        check(outside.getbbox() is None, 'painted pixels outside body crops')
    for asset in cosmetics:
        allow = FAMILIARS if hero == 'spirit-summoner' else FRONT_ASSETS if hero == 'wizard' else set()
        read_page(path.parent, asset, allow.__contains__)
    return hero, pose, direction


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('root', nargs='?', type=Path, default=Path('docs/art-review/es4-hero-canvas'))
    cfg = args.parse_args()
    manifests = sorted(cfg.root.glob('*/*/manifest.json'))
    valid, errors, actions = 0, [], Counter()
    for p in manifests:
        try:
            _, pose, _ = audit_pack(p)
            valid += 1
            actions[pose] += 1
        except (OSError, ValueError, TypeError, KeyError) as error:
            errors.append({'manifest': p.relative_to(cfg.root).as_posix(), 'error': str(error)})
    if not manifests:
        errors.append({'manifest': '.', 'error': 'no manifest files found'})
    print(json.dumps({'scope': 'pixels-only', 'validPacks': valid, 'manifestCount': len(manifests),
                      'byAction': dict(sorted(actions.items())), 'errors': errors}, indent=2))
    return int(bool(errors))


if __name__ == '__main__':
    raise SystemExit(main())
