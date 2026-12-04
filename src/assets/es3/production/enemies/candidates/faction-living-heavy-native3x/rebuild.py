"""Pack six independently authored RGBA poses; never enlarges source pixels.
Usage: python rebuild.py RAW_PNG_DIR OUTPUT_DIR [berserker|crystal-sentinel]
Requires Pillow and real Polytool towebp + cwebp on PATH. Isolated conversion only.
"""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from PIL import Image

raw, output = map(Path, sys.argv[1:3])
output.mkdir(parents=True, exist_ok=True)
labels = ['ready-a', 'ready-b', 'windup', 'attack', 'recover', 'phase']
# Each pose uses its drawn stance axis and foot contact, not its asymmetrical
# silhouette center. Local coords in the original native tile, not in a crop.
# (source, slot, columns, physical-scale, stance-axis-x, canvas-ground-y)
recipes = {
  'berserker': [
    ('berserker0', 0, 2, .62, 438, 555), ('berserker0', 1, 2, .62, 417, 557),
    ('berfix', 0, 1, .475, 611, 558), ('berserker1', 1, 2, .62, 448, 553),
    ('berserker2', 0, 2, .62, 434, 552), ('berphase', 0, 1, .50, 631, 553)],
  'crystal-sentinel': [
    ('crystal0', 0, 2, .668, 448, 568), ('crystal0', 1, 2, .668, 446, 570),
    ('crystal1', 0, 2, .668, 442, 567), ('crystal1', 1, 2, .668, 447, 568),
    ('crystal2', 0, 2, .668, 455, 569), ('crystal2', 1, 2, .668, 446, 570)],
}
sha = lambda x: hashlib.sha256(x).hexdigest()
cell = 600
mf = output/'manifest.json'
manifest = json.loads(mf.read_text()) if mf.exists() else {
  'schemaVersion':1,'releaseAdmission':False,'layout':'6x1 horizontal','format':'RGBA native; Polytool towebp -c -q 96','assets':{}}
for kind in sys.argv[3:] or recipes:
    sheet = Image.new('RGBA', (cell*6,cell))
    sources, frames = {}, []
    for n,(key,s,cols,scale,ax,ground) in enumerate(recipes[kind]):
        src_file = raw/(key+'.png')
        im = Image.open(src_file)
        assert im.mode=='RGBA' and im.width % cols==0
        sw,sh = im.width//cols, im.height
        minimum = 594 if kind=='crystal-sentinel' else 516
        assert min(sw,sh)>=minimum and 0 < scale <= 1
        rec = sources.setdefault(key, {'original':src_file.name,'sha256':sha(src_file.read_bytes()), 'format':'PNG RGBA','size':[im.width,im.height],'columns':cols})
        tile = im.crop((s*sw,0,(s+1)*sw,sh))
        # Only remove sub-visible alpha fringe; never key out a matte or redraw.
        clean_alpha = lambda a: a.point(lambda x:x if x>=5 else 0)
        alpha=clean_alpha(tile.getchannel('A'))
        box=alpha.getbbox()
        assert box and min(box[0],box[1],sw-box[2],sh-box[3])>=2, (kind,n,box,'source not safely isolated')
        tile.putalpha(alpha)
        body=tile.crop(box)
        out_size=tuple(round(x*scale) for x in body.size)
        assert max(body.size)>=minimum
        body=body.resize(out_size,Image.Resampling.LANCZOS)
        body.putalpha(clean_alpha(body.getchannel('A')))
        x=round(cell/2+(box[0]-ax)*scale); y=ground-body.height
        assert min(x,y,cell-x-body.width,cell-y-body.height)>=5, (kind,n,box,x,y,body.size)
        sheet.paste(body,(n*cell+x,y))
        frames.append({'name':labels[n], 'source':key,'sourceSize':[sw,sh], 'sourceSlot':s, 'sourceBounds':list(box),'sourceScale':scale,'sourceStanceAxisX':ax,'groundY':ground,'rect':[n*cell,0,cell,cell]})
    fn=kind+'-living@3x.webp'
    with TemporaryDirectory() as td:
        d=Path(td)
        sheet.save(d/(kind+'-living@3x.png'))
        subprocess.run(['towebp','-c','-q','96'],cwd=d,check=True)
        if not (d/fn).is_file():raise RuntimeError('Polytool did not produce the expected WebP.')
        encoded=(d/fn).read_bytes()
    from io import BytesIO
    im=Image.open(BytesIO(encoded))
    assert im.size==sheet.size and im.mode=='RGBA'
    hashes=set()
    for idx,f in enumerate(frames):
        tile=im.crop((idx*cell,0,(idx+1)*cell,cell))
        box=tile.getchannel('A').getbbox()
        assert box and min(box[0],box[1],cell-box[2],cell-box[3])>=5
        assert tile.getchannel('A').getextrema()==(0,255)
        f['bounds']=list(box)
        f['rgbaSha256']=sha(tile.tobytes()); hashes.add(f['rgbaSha256'])
    assert len(hashes)==6
    (output/fn).write_bytes(encoded)
    manifest['assets'][kind]={'review':'DEV_QA_PENDING', 'file':fn, 'cell':cell,'maxDisplay':minimum//3,'sources':sources,'frames':frames,'sha256':sha(encoded),'bytes':len(encoded),'preEncodePackedRgbaSha256':sha(sheet.tobytes())}
    mf.write_text(json.dumps(manifest,indent=2)+'\n')
    print(kind,len(encoded),sha(encoded))
