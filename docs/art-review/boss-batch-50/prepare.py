import hashlib, json, re, shutil, subprocess, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
OLD = Path('docs/art-review/boss-batch-49')
NEW = Path('docs/art-review/boss-batch-50')

def sha256(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def require_hash(path, expected):
    if sha256(path) != expected: raise ValueError(f'{path}: SHA-256 mismatch')
def png_name(name):
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]*\.png',name): raise ValueError(f'Unsafe PNG name: {name}')
    return name

def inspect(path):
    with Image.open(path) as im:
        if im.format not in ('PNG','WEBP') or 'A' not in im.getbands(): raise ValueError(f'{path}: format/alpha')
        a=im.getchannel('A'); lo,hi=a.getextrema()
        if lo!=0 or hi<200: raise ValueError(f'{path}: invalid alpha range {(lo,hi)}')
        return {'size':list(im.size),'alpha':[lo,hi],'alphaBounds':list(a.getbbox())}
def converted(png,webp):
    info=inspect(png); other=inspect(webp)
    with Image.open(png) as p, Image.open(webp) as w:
        if p.format!='PNG' or w.format!='WEBP' or p.size!=w.size or p.getchannel('A').tobytes()!=w.getchannel('A').tobytes(): raise ValueError(f'{webp}: conversion size/format/alpha mismatch')
    return dict(other,file=webp.name,bytes=webp.stat().st_size,sha256=sha256(webp))

def stage(repo,work):
    old=json.loads((ROOT/'batch49-original-manifest.json').read_text()); actual=json.loads((repo/OLD/'manifest.json').read_text())
    if actual!=old: raise ValueError('Batch 49 manifest changed; refusing migration')
    if (repo/NEW).exists(): raise ValueError('Batch 50 already exists')
    new=json.loads((ROOT/'manifest.template.json').read_text())
    for path,expected in new['references'].items():
        data=(repo/path).read_bytes(); blob=hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()
        if blob!=expected: raise ValueError(f'{path}: canonical blob mismatch')
        print('PASS reference',path)
    require_hash(ROOT/'reference/generated-wings.png',new['sourceSheetSHA256'])
    for key,entries,source,hashkey in [('49',old['files'],repo/OLD,'sha256'),('50',new['parts'],ROOT/'png','pngSHA256')]:
        dst=work/key/'original'; conv=work/key/'convert'; dst.mkdir(parents=True);conv.mkdir()
        for e in entries:
            n=png_name(e['file']); p=source/n;require_hash(p,e[hashkey]); info=inspect(p)
            if key=='49' and p.stat().st_size!=e['bytes']: raise ValueError(f'{p}: bytes mismatch')
            if key=='50' and (info['size']!=e['sourcePixels'] or info['alphaBounds']!=e['alphaBounds']): raise ValueError(f'{p}: candidate metadata mismatch')
            if key=='49' and (source/Path(n).with_suffix('.webp')).exists(): raise ValueError('Existing Batch 49 WebP; refusing overwrite')
            shutil.copy2(p,dst/n);shutil.copy2(p,conv/n)
        print('PASS source batch',key,len(entries))

def finalize(work):
    old=json.loads((ROOT/'batch49-original-manifest.json').read_text()); new=json.loads((ROOT/'manifest.template.json').read_text())
    for key,manifest,entries in [('49',old,old['files']),('50',new,new['parts'])]:
        out=work/key/'out';out.mkdir(); result=[]
        for e in entries:
            n=png_name(e['file']); w=Path(n).with_suffix('.webp'); p=work/key/'original'/n; wp=work/key/'convert'/w
            info=converted(p,wp); shutil.copy2(wp,out/w)
            result.append(dict(e,**info,sourcePNG=n,sourcePNGSHA256=sha256(p)))
        manifest['files' if key=='49' else 'parts']=result
        manifest['format']='WebP-only';(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
        print('PASS converted batch',key,len(result))
    for name in ('audit.py','README49.md'):
        shutil.copy2(ROOT/name,work/'49'/'out'/('README.md' if name=='README49.md' else name))
    for name in ('README.md','preview.html','preview.mjs','joint.mjs','joint.test.mjs','prepare.py','test_prepare.py','audit.py'):
        shutil.copy2(ROOT/name,work/'50'/'out'/name)

def install(repo,work):
    # Only after every conversion and validation succeeds; never delete other batches.
    old=json.loads((ROOT/'batch49-original-manifest.json').read_text())
    if (repo/NEW).exists(): raise ValueError('Batch 50 already exists')
    if json.loads((repo/OLD/'manifest.json').read_text())!=old: raise ValueError('Batch 49 changed during staging')
    for e in old['files']:
        n=png_name(e['file']); require_hash(repo/OLD/n,e['sha256'])
        if (repo/OLD/Path(n).with_suffix('.webp')).exists(): raise ValueError('Existing WebP')
    shutil.copytree(work/'50'/'out',repo/NEW)
    for p in (work/'49'/'out').iterdir(): shutil.copy2(p,repo/OLD/p.name)
    for e in old['files']: (repo/OLD/png_name(e['file'])).unlink()
    print('PASS installed: 9 old PNGs migrated; 2 new wings; no runtime changes')

if __name__=='__main__':
    action=sys.argv[1]
    if action=='stage': stage(Path(sys.argv[2]),Path(sys.argv[3]))
    elif action=='finalize': finalize(Path(sys.argv[2]))
    elif action=='install': install(Path(sys.argv[2]),Path(sys.argv[3]))
    else: raise ValueError('Unknown action')
