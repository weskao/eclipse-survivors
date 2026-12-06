#!/usr/bin/env python3
"""Preview candidate and canonical Battle bodies at their actual CSS sizes."""

import argparse
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw

from es4_hero_canvas_pack import crop_and_anchor, require, sha


def frame_crop(page, rect, label):
    x, y, w, h = rect
    require(all(type(v) is int for v in rect) and x >= 0 and y >= 0 and w > 0 and h > 0 and
            x + w <= page.width and y + h <= page.height, f'{label} leaves its source sheet')
    return page.crop((x, y, x+w, y+h))


def pick(items, index, label):
    require(type(index) is int and 0 <= index < len(items), f'invalid {label}')
    return items[index]


def preview_inputs(recipe, baseline, baseline_file, baseline_frame):
    reference_hash = recipe['referenceSha256']
    require(recipe['heroId'] == baseline['heroId'] and isinstance(reference_hash, str) and
            len(reference_hash) == 64 and reference_hash == baseline['canonicalBattleArtSHA256'],
            'the candidate and canonical Battle reference must depict the same hero')
    ref = pick(baseline['frames'], baseline_frame, 'reference frame')
    declaration = pick(baseline['pages'], ref['page'], 'reference page')
    path = baseline_file.parent / declaration['file']
    require(sha(path.read_bytes()) == declaration['sha256'], 'baseline page bytes do not match the manifest')
    with Image.open(path) as page:
        require(page.size == (declaration['width'], declaration['height']), 'baseline page dimensions do not match')
        canonical = frame_crop(page.convert('RGBA'), ref['rect'], 'reference crop')
    samples = [(canonical, ref['anchor'], baseline['scale'], 'Committed Battle comparison')]
    sources = []
    for source in recipe['sources']:
        path = Path(source['file'])
        require(sha(path.read_bytes()) == source['sha256'], f'changed source: {path.name}')
        with Image.open(path) as raw:
            require('A' in raw.getbands(), 'source lacks alpha')
            sources.append(raw.convert('RGBA'))
    for i, f in enumerate(recipe['frames']):
        page = pick(sources, f['source'], 'candidate source page')
        cell = frame_crop(page, f['rect'], f'candidate {i+1}')
        crop, anchor = crop_and_anchor(cell, f['anchor'], recipe['scale'], recipe['pose'],
                                       recipe.get('outerAlphaFloor', 5))
        samples.append((cell.crop(crop), anchor, recipe['scale'], f'Candidate {i+1:02d}'))
    return samples


def scale_board(samples, columns=4):
    require(type(columns) is int and 1 <= columns <= 8 and bool(samples), 'invalid preview grid')
    # Every panel uses the same actor origin and world plane. Never fit a
    # crop to its panel: the art-to-CSS calibration determines the size.
    positioned = []
    for im, anchor, scale, label in samples:
        require(math.isfinite(scale) and 0 < scale <= 1 / 3, 'preview scale exceeds native density')
        w, h = max(1, round(im.width * scale)), max(1, round(im.height * scale))
        ax, ay = (round(v * scale) for v in anchor)
        posed = im.resize((w, h), Image.Resampling.LANCZOS)
        positioned.append((posed, ax, ay, label))
    left = max(85, *(x for _,x,_,_ in positioned)) + 10
    right = max(85, *(im.width-x for im,x,_,_ in positioned)) + 10
    above = max(145, *(y for _,_,y,_ in positioned)) + 8
    below = max(12, *(im.height-y for im,_,y,_ in positioned))
    width, height = left+right, above+below+27
    board = Image.new('RGBA', (width*columns, height*math.ceil(len(samples)/columns)), '#202734')
    pen = ImageDraw.Draw(board)
    for i, (im, ax, ay, label) in enumerate(positioned):
        panel_x, panel_y = i%columns*width, i//columns*height
        x, ground = panel_x+left, panel_y+above
        pen.line((panel_x+6, ground, panel_x+width-6, ground), fill='#586983', width=1)
        board.alpha_composite(im, (x-ax, ground-ay))
        pen.line((x, ground+1, x, ground+5), fill='#f3c267', width=1)
        pen.text((panel_x+8, panel_y+height-18), label, fill='#ecf2ff')
    return board


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('recipe', type=Path)
    p.add_argument('baseline', type=Path)
    p.add_argument('output', type=Path)
    p.add_argument('--baseline-frame', type=int, default=0)
    p.add_argument('--columns', type=int, default=4)
    a = p.parse_args()
    try:
        recipe = json.loads(a.recipe.read_text())
        baseline = json.loads(a.baseline.read_text())
        board = scale_board(preview_inputs(recipe, baseline, a.baseline, a.baseline_frame), a.columns)
        with a.output.open('xb') as output:
            board.save(output, format='PNG')
    except (OSError, KeyError, TypeError, ValueError) as error:
        p.exit(1, f'Canvas preview rejected: {error}\n')


if __name__ == '__main__':
    main()
