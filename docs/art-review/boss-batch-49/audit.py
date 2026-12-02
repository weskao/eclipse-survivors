import hashlib,json,sys
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parent
def sha256(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def main(root=ROOT):
    manifest=json.loads((root/'manifest.json').read_text()); entries=manifest.get('files',manifest.get('parts',[]))
    if not entries: raise ValueError('Empty manifest')
    for item in entries:
        file=root/item['file']
        if file.suffix!='.webp' or file.parent!=root or sha256(file)!=item['sha256'] or file.stat().st_size!=item['bytes']: raise ValueError(f'{file}: invalid path/hash/bytes')
        with Image.open(file) as im:
            if im.format!='WEBP' or 'A' not in im.getbands() or list(im.size)!=item['size']: raise ValueError(f'{file}: invalid format/size')
            a=im.getchannel('A')
            if list(a.getextrema())!=item['alpha'] or list(a.getbbox())!=item['alphaBounds'] or a.getextrema()[0]!=0 or a.getextrema()[1]<200: raise ValueError(f'{file}: invalid alpha')
    print(f'PASS batch {manifest["batch"]}: {len(entries)} WebP files')
if __name__=='__main__':main(Path(sys.argv[1]) if len(sys.argv)>1 else ROOT)
