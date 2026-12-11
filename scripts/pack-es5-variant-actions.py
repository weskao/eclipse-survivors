#!/usr/bin/env python3
"""Pack five original two-identity pose sheets into transparent native-size WebP tiles.

Usage: python scripts/pack-es5-variant-actions.py pair-1.png ... pair-5.png
Each transparent square sheet has hit poses above matching defeat poses.
"""
from hashlib import sha256
import json
from pathlib import Path
from sys import argv
from PIL import Image

ES5 = Path(__file__).resolve().parents[1] / 'src/assets/es5'
OUT = ES5 / 'evolved-actions'
PAIRS = [('molten-bomber', 'void-walker'), ('frost-weaver', 'ragebreaker'),
         ('astral-artillery', 'spellguard'), ('phantom-hunter', 'abyss-priest'),
         ('night-sniper', 'corruption-apostle')]
old = {}
for batch in ('batch-05', 'stage-05-review'):
    src_manifest = json.loads((ES5 / batch / 'manifest.json').read_text())
    for identity, item in src_manifest['assets'].items():
        old[identity] = (batch, item)
assert len(argv) == len(PAIRS) + 1, __doc__
OUT.mkdir(parents=True, exist_ok=True)
assets = {}
for file, ids in zip(map(Path, argv[1:]), PAIRS, strict=True):
    sheet = Image.open(file).convert('RGBA')
    raw_hash = sha256(file.read_bytes()).hexdigest()
    assert sheet.width % 2 == 0 and sheet.height % 2 == 0, (file, sheet.size)
    cx, cy = sheet.width // 2, sheet.height // 2
    assert cx >= 590 and cy >= 590, (file, sheet.size)
    for column, identity in enumerate(ids):
        batch, item = old[identity]
        cell = item['logicalSize'][0] * 3
        original_name = item['runtime']['file']
        original = Image.open(ES5 / batch / original_name).convert('RGBA')
        anchor = original.crop((0, 0, cell, cell)).getchannel('A').point(lambda p: 255 if p > 64 else 0).getbbox()[3]
        atlas = Image.new('RGBA', (cell * 2, cell))
        frames = []
        for row, role in enumerate(('hit', 'land')):
            region = column * cx, row * cy, (column + 1) * cx, (row + 1) * cy
            art = sheet.crop(region)
            alpha = art.getchannel('A')
            l, t, r, b = alpha.point(lambda p: 255 if p > 28 else 0).getbbox()
            assert 2 <= l < r <= cx - 2 and 2 <= t < b <= cy - 2, (identity, role, region, (l,t,r,b))
            art = art.crop((l, t, r, b))
            raw_art_size = list(art.size)
            # Never upscale. Both new poses retain the original world footprint.
            art.thumbnail((cell - 18, min(anchor - 8, cell - 18)), Image.Resampling.LANCZOS)
            bottom = anchor if role == 'hit' else cell - 10
            x, y = (cell - art.width) // 2, bottom - art.height
            atlas.alpha_composite(art, (row * cell + x, y))
            frames.append({'pose': role, 'sourceSize': raw_art_size, 'sourceRect': [l+region[0],t+region[1],r+region[0],b+region[1]],
                           'atlasRect': [row*cell,0,cell,cell], 'alphaBounds': [x,y,x+art.width,bottom]})
        path = OUT / f'{identity}-actions@3x.webp'
        atlas.save(path,'WEBP',lossless=True,method=6,exact=True)
        assert Image.open(path).convert('RGBA').tobytes() == atlas.tobytes()
        assets[identity] = {'file':path.name,'sha256':sha256(path.read_bytes()).hexdigest(),'pixelSize':list(atlas.size),
                            'original':f'{batch}/{original_name}', 'rawSheetSha256':raw_hash, 'review':'QA_PENDING', 'frames':frames}
(OUT / 'manifest.json').write_text(json.dumps({'purpose':'New ES5 hurt / settled defeat drawings; no upscaling or reused creature', 'assets':assets},indent=2)+'\n')
