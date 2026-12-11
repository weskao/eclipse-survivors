#!/usr/bin/env python3
"""Create standalone portraits from the exact same native source used in Battle."""
from hashlib import sha256
import json
from pathlib import Path
from PIL import Image

ES5 = Path(__file__).resolve().parents[1] / 'src/assets/es5'
OUT = ES5 / 'evolved-portraits'
OUT.mkdir(parents=True, exist_ok=True)
assets = {}
for batch in ('batch-05', 'stage-05-review'):
    manifest = json.loads((ES5 / batch / 'manifest.json').read_text())
    for kind, item in manifest['assets'].items():
        src = ES5 / batch / item['runtime']['file']
        data = src.read_bytes()
        assert sha256(data).hexdigest() == item['runtime']['sha256'], str(src)
        atlas = Image.open(src).convert('RGBA')
        n = atlas.height
        assert atlas.width == n * 6 and item['logicalSize'] == [n // 3] * 2
        portrait = atlas.crop((0, 0, n, n))
        path = OUT / f'{kind}-portrait@3x.webp'
        portrait.save(path, 'WEBP', lossless=True, method=6, exact=True)
        assert Image.open(path).convert('RGBA').tobytes() == portrait.tobytes(), str(path)
        assets[kind] = {'file': path.name, 'pixelSize': [n, n], 'source': f'{batch}/{src.name}',
                        'sourceSha256': item['runtime']['sha256'], 'sha256': sha256(path.read_bytes()).hexdigest()}
assert len(assets) == 10
(OUT / 'manifest.json').write_text(json.dumps({'purpose':'Exact first Battle cell, without decoding a whole strip in the encyclopedia','assets':assets}, indent=2)+'\n')
