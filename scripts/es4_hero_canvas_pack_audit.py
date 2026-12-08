#!/usr/bin/env python3
"""Audit every byte-bound native Battle Canvas pack, without approving playback."""

import argparse
import hashlib
import json
import math
import re
from collections import Counter
from pathlib import Path, PurePosixPath

from PIL import Image, ImageDraw, ImageOps

from es4_hero_canvas_pack import crop_and_anchor, decoded_limit_for

HEROES = {'knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'}
DIRECTIONS = ('e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne')
FRAMES = {'idle': 8, 'run': 10, 'basic': 12, 'q': 12, 'dash': 6, 'hurt': 4, 'death': 8, 'victory': 8}
MAX_SIDE = 1280
FRONT_ASSETS = {'idle-staff-glint.webp', 'idle-hand-fringe.webp'}
FOX = 'idle-fox.webp'
DIAGONAL_FAMILIAR = 'hurt-familiar.webp'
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


def frame_digest(im):
    return hashlib.sha256(f'{im.width}x{im.height}:'.encode() + im.tobytes()).hexdigest()


def native_body(im, hard_alpha):
    mask = im.getchannel('A').point(hard_alpha)
    return Image.composite(im, Image.new('RGBA', im.size), mask), mask.getbbox()


def dimensions(rect, parent_size, label):
    check(isinstance(rect, list) and len(rect) == 4 and all(type(v) is int for v in rect), f'{label}: invalid rectangle')
    x, y, w, h = rect
    check(x >= 0 and y >= 0 and w > 0 and h > 0 and x + w <= parent_size[0] and y + h <= parent_size[1],
          f'{label}: rectangle outside source')
    return x, y, w, h


def audit_stock_recipe(path, m, frames, hard_alpha, source_root):
    recipe_path = path.with_name('source-cels.json')
    if not recipe_path.exists():
        return
    check(recipe_path.is_file() and not recipe_path.is_symlink(), 'invalid stock recipe')
    r = json.loads(recipe_path.read_text())
    props = ('heroId', 'pose', 'direction', 'scale', 'pageGutter', 'outerAlphaFloor')
    check(isinstance(r, dict) and all(r.get(p) == m.get(p) for p in props) and
          r.get('referenceSha256') == m['canonicalBattleArtSHA256'], 'stock recipe differs from manifest identity')
    sources, inputs = r.get('sources'), r.get('frames')
    check(isinstance(sources, list) and 0 < len(sources) <= len(frames) and
          isinstance(inputs, list) and len(inputs) == len(frames), 'invalid stock sources or frame count')
    root = source_root.resolve()
    asset_root = root / 'src' / 'assets'
    source_files = []
    for i, source in enumerate(sources):
        check(isinstance(source, dict) and isinstance(source.get('file'), str), f'source {i}: missing path')
        relative = PurePosixPath(source['file'])
        check(relative.parts[:2] == ('src', 'assets') and '..' not in relative.parts and
              relative.suffix.lower() in ('.png', '.webp'), f'source {i}: path outside stock image assets')
        resolved = root.joinpath(*relative.parts).resolve()
        check(resolved.is_relative_to(asset_root) and resolved.is_file(), f'source {i}: missing local stock image')
        digest = hashlib.sha256(resolved.read_bytes()).hexdigest()
        check(digest == source.get('sha256'), f'source {i}: stock SHA-256 mismatch')
        with Image.open(resolved) as im:
            check(im.format in ('PNG', 'WEBP') and 'A' in im.getbands() and max(im.size) <= 4096,
                  f'source {i}: not a bounded transparent stock image')
            source_files.append((resolved.name, digest, im.convert('RGBA')))
    check(any(digest == r['referenceSha256'] for _, digest, _ in source_files), 'stock reference image not included')
    for i, (raw, output) in enumerate(zip(inputs, frames)):
        where = f'frame {i}'
        check(isinstance(raw, dict) and type(raw.get('source')) is int and
              0 <= raw['source'] < len(source_files), f'{where}: invalid stock source index')
        name, digest, im = source_files[raw['source']]
        cx, cy, cw, ch = dimensions(raw.get('rect'), im.size, f'{where} stock cell')
        provenance = output['provenance']
        check((provenance.get('sourceFile'), provenance.get('sourceSHA256'), provenance.get('sourceCell')) ==
              (name, digest, raw['rect']), f'{where}: stock provenance differs from chosen source')
        x, y, w, h = dimensions(provenance.get('sourceCrop'), im.size, f'{where} imported crop')
        check(cx <= x and cy <= y and x + w <= cx + cw and y + h <= cy + ch and [w, h] == output['rect'][2:],
              f'{where}: crop leaves its source cell or changes native dimensions')
        anchor = raw.get('anchor')
        check(isinstance(anchor, list) and len(anchor) == 2 and all(number(v) for v in anchor) and
              math.isclose(cx + anchor[0] - x, output['anchor'][0], abs_tol=1e-6) and
              math.isclose(cy + anchor[1] - y, output['anchor'][1], abs_tol=1e-6),
              f'{where}: imported ground anchor differs')
        pixels, _ = native_body(im.crop((x, y, x + w, y + h)), hard_alpha)
        check(frame_digest(pixels) == provenance['paintedSHA256'], f'{where}: imported crop changes original visible pixels')
    return True


def audit_authored_recipe(path, manifest, frames, pages, source_root):
    recipe_path = path.with_name('source-recipe.json')
    # Old packs without an authored-source declaration retain their current
    # audit. A pack that still has local source sheets or its authored visual
    # preflight cannot silently lose the recipe and fall back to that path.
    source_folder = path.parent / 'sources'
    declared = path.with_name('visual-preflight.json').exists()
    if not (recipe_path.exists() or recipe_path.is_symlink() or source_folder.exists() or
            source_folder.is_symlink() or declared):
        return
    check(recipe_path.is_file() and not recipe_path.is_symlink(), 'missing authored source recipe')
    recipe = json.loads(recipe_path.read_text())
    fields = ('heroId', 'pose', 'direction', 'scale', 'pageGutter', 'outerAlphaFloor')
    check(isinstance(recipe, dict) and all(recipe.get(k) == manifest.get(k) for k in fields) and
          recipe.get('referenceSha256') == manifest['canonicalBattleArtSHA256'],
          'authored recipe differs from manifest identity')
    originals, inputs = recipe.get('sources'), recipe.get('frames')
    check(isinstance(originals, list) and 0 < len(originals) <= len(frames) and
          isinstance(inputs, list) and len(inputs) == len(frames), 'invalid authored sources or frame count')

    root = source_root.resolve()
    pack_folder = path.parent.resolve()
    check(pack_folder.is_relative_to(root), 'authored recipe pack is outside the checkout')
    allowed = pack_folder.relative_to(root).parts + ('sources',)
    sources = []
    for i, source in enumerate(originals):
        check(isinstance(source, dict) and isinstance(source.get('file'), str), f'source {i}: missing path')
        rel = PurePosixPath(source['file'])
        check(rel.parts[:-1] == allowed and rel.name != '..' and rel.suffix.lower() == '.png',
              f'source {i}: path outside pack-local authored sources')
        file = root.joinpath(*rel.parts)
        check(file.resolve() == file and file.is_file(), f'source {i}: missing pack-local authored PNG')
        digest = hashlib.sha256(file.read_bytes()).hexdigest()
        check(digest == source.get('sha256'), f'source {i}: authored SHA-256 mismatch')
        with Image.open(file) as raw:
            check(raw.format == 'PNG' and 'A' in raw.getbands() and max(raw.size) <= 4096,
                  f'source {i}: not a bounded transparent authored PNG')
            sources.append((file.name, digest, raw.convert('RGBA')))

    for i, (entry, output) in enumerate(zip(inputs, frames)):
        label = f'frame {i}'
        check(isinstance(entry, dict) and type(entry.get('source')) is int and
              0 <= entry['source'] < len(sources), f'{label}: invalid authored source index')
        name, digest, original = sources[entry['source']]
        x, y, w, h = dimensions(entry.get('rect'), original.size, f'{label} authored cell')
        anchor = entry.get('anchor')
        check(isinstance(anchor, list) and len(anchor) == 2 and all(number(v) for v in anchor),
              f'{label}: invalid authored ground anchor')
        cell = original.crop((x, y, x + w, y + h))
        bounds, local_anchor = crop_and_anchor(cell, anchor, manifest['scale'], manifest['pose'],
                                              manifest.get('outerAlphaFloor', 5))
        l, t, r, b = bounds
        provenance = output['provenance']
        check((provenance.get('sourceFile'), provenance.get('sourceSHA256'), provenance.get('sourceCell'),
               provenance.get('sourceCrop')) == (name, digest, entry['rect'], [x + l, y + t, r - l, b - t]),
              f'{label}: authored provenance differs from reconstructed crop')
        check(local_anchor == output['anchor'], f'{label}: authored ground anchor differs')
        px, py, pw, ph = output['rect']
        packed = pages[output['page']].crop((px, py, px + pw, py + ph))
        from_source = cell.crop(bounds)
        check(from_source.size == packed.size and from_source.tobytes() == packed.tobytes(),
              f'{label}: authored crop changes original pixels')
    return True


def audit_pack(path, source_root=Path('.'), *, visible_cels=None, source_replays=None):
    # Optional whole-archive evidence, kept separate from per-pack approval.
    unbound_visible_cels = []
    common_alpha = [0] * 9 + [255] * 247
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
    # Match the ordinary Canvas reader: an empty cosmetic array is also a
    # field, not a body-only declaration. Only Summoner S and SE require it.
    companion = hero == 'spirit-summoner' and pose in {'dash', 'hurt'} and direction in {'s', 'se'}
    check('cosmetics' not in m or pose == 'idle' or companion,
          'cosmetic field is not allowed on this action and facing')
    check(isinstance(cosmetics, list) and len(cosmetics) <= 2, 'bad cosmetic asset list')
    check(not companion or len(cosmetics) == 1, 'this Summoner facing requires exactly one companion')
    budget = decoded_limit_for(pose)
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
        normalized, bounds = native_body(cell, hard_alpha)
        check(bounds is not None, f'frame {i}: no body pixels')
        pixel_hash = frame_digest(normalized)
        content_hash = frame_digest(normalized.crop(bounds))
        check(content_hash not in seen, f'frame {i}: repeated body pixels')
        provenance = f.get('provenance', {})
        check(isinstance(provenance, dict) and provenance.get('paintedSHA256') == pixel_hash,
              f'frame {i}: painted frame hash differs')
        seen.add(content_hash)
        used.add(index)
        if visible_cels is not None:
            # One fixed alpha cutoff across packs, with irrelevant transparent
            # margins removed. Also identify exact horizontal pixel copies.
            actual, extent = (normalized, bounds) if floor == 8 else native_body(cell, common_alpha)
            if extent is not None:
                trimmed = actual.crop(extent)
                unbound_visible_cels.append(min(frame_digest(trimmed), frame_digest(ImageOps.mirror(trimmed))))
    check(len(used) == len(art), 'unused decoded body page')
    for page, body in zip(art, body_pixels):
        outside = Image.composite(Image.new('L', page.size, 0), page.getchannel('A'), body)
        check(outside.getbbox() is None, 'painted pixels outside body crops')
    def point(value):
        return isinstance(value, list) and len(value) == 2 and all(number(v) for v in value)

    for asset in cosmetics:
        name = asset.get('file')
        behind = hero == 'spirit-summoner' and name == (DIAGONAL_FAMILIAR if companion and direction == 'se' else FOX)
        front = hero == 'wizard' and pose == 'idle' and isinstance(name, str) and name in FRONT_ASSETS
        check(behind or front, 'unrecognized cosmetic for this hero, action and facing')
        fx_scale, opacity = asset.get('scale'), asset.get('opacity', 1)
        check(number(fx_scale) and 0 < fx_scale <= 1 / 3 and number(opacity) and 0 < opacity <= 1 and
              asset['width'] * fx_scale <= (64 if behind else 24) and
              asset['height'] * fx_scale <= (80 if behind else 24), 'cosmetic size, scale or opacity is unsupported')
        if behind:
            offset = asset.get('offset')
            check(point(offset) and abs(offset[0]) <= 145 and -160 <= offset[1] <= 12,
                  'cosmetic ground offset is outside the allowed range')
        else:
            sockets = asset.get('sockets')
            check(isinstance(sockets, list) and len(sockets) == len(frames) and
                  all(point(v) and 0 <= v[0] <= f['rect'][2] and 0 <= v[1] <= f['rect'][3]
                      for v, f in zip(sockets, frames)), 'cosmetic sockets must stay inside each authored crop')
        read_page(path.parent, asset, lambda candidate: candidate == name)
    stock_replayed = audit_stock_recipe(path, m, frames, hard_alpha, source_root)
    authored_replayed = audit_authored_recipe(path, m, frames, art, source_root)
    if source_replays is not None:
        if stock_replayed:
            source_replays.append('stock')
        if authored_replayed:
            source_replays.append('authored')
    if visible_cels is not None and len(unbound_visible_cels) == len(frames):
        visible_cels.extend(unbound_visible_cels)
    return hero, pose, direction


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('root', nargs='?', type=Path, default=Path('docs/art-review/es4-hero-canvas'))
    args.add_argument('--source-root', type=Path, default=Path('.'), help='checkout containing original stock and authored image files')
    cfg = args.parse_args()
    manifests = sorted(cfg.root.glob('*/*/manifest.json'))
    valid, errors, actions = 0, [], Counter()
    originals = {}
    replays = {'authored': [], 'stock': [], 'packedOnly': 0}
    for p in manifests:
        try:
            visible_cels, source_replays = [], []
            _, pose, _ = audit_pack(p, cfg.source_root, visible_cels=visible_cels,
                                    source_replays=source_replays)
            # Shared individual transition drawings can be legitimate. A full
            # exact copy is not a second action, even reordered or reflected.
            # The allowlisted Shadowblade W run is a runtime alias, not a pack.
            if visible_cels:
                sources = tuple(sorted(visible_cels))
                if sources in originals:
                    raise ValueError(f'full visible sequence reuses {originals[sources]}')
                originals[sources] = p.relative_to(cfg.root).as_posix()
            valid += 1
            actions[pose] += 1
            if source_replays:
                for kind in source_replays:
                    replays[kind].append(p.relative_to(cfg.root).as_posix())
            else:
                replays['packedOnly'] += 1
        except (OSError, ValueError, TypeError, KeyError) as error:
            errors.append({'manifest': p.relative_to(cfg.root).as_posix(), 'error': str(error)})
    if not manifests:
        errors.append({'manifest': '.', 'error': 'no manifest files found'})
    print(json.dumps({'scope': 'pixels-only', 'validPacks': valid, 'manifestCount': len(manifests),
                      'byAction': dict(sorted(actions.items())), 'sourceReplay': replays, 'errors': errors}, indent=2))
    return int(bool(errors))


if __name__ == '__main__':
    raise SystemExit(main())
