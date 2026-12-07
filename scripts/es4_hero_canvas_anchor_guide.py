#!/usr/bin/env python3
"""Make a coordinate-only proof sheet for measuring native Battle foot anchors."""

import argparse
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw

from es4_hero_canvas_pack import require


def coordinate_guide(source, columns, rows, cells, marks=None, *, pitch=32):
    """Keep each source cell at 1:1 native pixels. Never choose an anchor."""
    require(type(columns) is int and 1 <= columns <= 12 and
            type(rows) is int and 1 <= rows <= 12, 'invalid source grid')
    require(type(pitch) is int and 8 <= pitch <= 128, 'grid pitch must be 8–128 native pixels')
    require('A' in source.getbands() and max(source.size) <= 4096,
            'use a bounded alpha source sheet')
    require(source.width % columns == 0 and source.height % rows == 0,
            'source grid does not divide into whole native cells')
    require(isinstance(cells, list) and bool(cells) and len(cells) <= 12 and
            all(type(i) is int and 0 <= i < columns*rows for i in cells) and len(set(cells)) == len(cells),
            'select up to 12 distinct source cells')
    w, h = source.width // columns, source.height // rows
    require(w >= 8 and h >= 8, 'source cells are too small for a body guide')
    marks = marks or {}
    for cell, xy in marks.items():
        require(cell in cells, 'anchor annotations must refer to a displayed cell')
        require(isinstance(xy, (list, tuple)) and len(xy) == 2 and
                all(type(value) in (int, float) and math.isfinite(value) for value in xy) and
                0 <= xy[0] <= w and 0 <= xy[1] <= h,
                'a measured anchor must be in native cell coordinates')

    gutter_x, gutter_y, tail = 42, 32, 26
    cw, ch = w + gutter_x + 12, h + gutter_y + tail
    display_cols = min(3, len(cells))
    frame = Image.new('RGBA', (display_cols*cw, math.ceil(len(cells)/display_cols)*ch), '#192130')
    grid = Image.new('RGBA', frame.size)
    pen = ImageDraw.Draw(grid)
    for i, index in enumerate(cells):
        sx, sy = index % columns * w, index // columns * h
        ox = i % display_cols * cw + gutter_x
        oy = i // display_cols * ch + gutter_y
        crop = source.crop((sx, sy, sx+w, sy+h)).convert('RGBA')
        frame.alpha_composite(crop, (ox, oy))
        pen.rectangle((ox-1,oy-1,ox+w,oy+h), outline='#8fa6bc', width=1)
        pen.text((ox, oy-29), f'Cell {index:02d}  {(index//columns)+1}:{(index%columns)+1}', fill='#f0f7ff')
        for x in range(0, w, pitch):
            pen.line((ox+x,oy,ox+x,oy+h-1), fill=(134,190,228,91), width=1)
            pen.text((ox+x,oy-13), str(x), fill='#c0daee')
        for y in range(0, h, pitch):
            pen.line((ox,oy+y,ox+w-1,oy+y), fill=(134,190,228,91), width=1)
            pen.text((ox-28,oy+y-3), str(y), fill='#c0daee')
        if index in marks:
            x, y = marks[index]
            px, py = round(ox+x), round(oy+y)
            pen.line((px-5,py,px+5,py),fill='#ffc86e',width=2)
            pen.line((px,py-5,px,py+5),fill='#ffc86e',width=2)
            label = f'Measured draft: {x:g}, {y:g}'
        else:
            label = 'Measure the true contact point'
        pen.text((ox,oy+h+7),label,fill='#ffc86e')
    return Image.alpha_composite(frame, grid)


def load_marks(entries, index, cells):
    require(isinstance(entries, list), 'expected ordered sheet/cell/anchor JSON')
    marks = {}
    for item in entries:
        require(isinstance(item, dict) and type(item.get('sheet')) is int and type(item.get('cell')) is int,
                'expected integer sheet and cell fields')
        if item['sheet'] != index or item['cell'] not in cells:
            continue
        require(item['cell'] not in marks, 'duplicate measured cell')
        marks[item['cell']] = item.get('anchor')
    return marks


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('source', type=Path)
    p.add_argument('output', type=Path)
    p.add_argument('--columns', type=int, default=3)
    p.add_argument('--rows', type=int, default=2)
    p.add_argument('--cells', help='comma-separated zero-based cells; defaults to the whole grid')
    p.add_argument('--marks', type=Path, help='optional existing sheet/cell/anchor JSON')
    p.add_argument('--sheet-index', type=int, default=0)
    p.add_argument('--pitch', type=int, default=32)
    a = p.parse_args()
    try:
        require(a.source.resolve() != a.output.resolve(), 'guide must not overwrite a source image')
        require(1 <= a.columns <= 12 and 1 <= a.rows <= 12, 'invalid source grid')
        cells = [int(s) for s in a.cells.split(',')] if a.cells is not None else list(range(a.columns*a.rows))
        marks = load_marks(json.loads(a.marks.read_text()), a.sheet_index, cells) if a.marks else None
        with Image.open(a.source) as source:
            board = coordinate_guide(source, a.columns, a.rows, cells, marks, pitch=a.pitch)
        with a.output.open('xb') as file:
            board.save(file, format='PNG')
    except (KeyError, OSError, TypeError, ValueError) as error:
        p.exit(1, f'Anchor guide rejected: {error}\n')


if __name__ == '__main__':
    main()
