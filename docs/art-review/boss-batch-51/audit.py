import hashlib,json,sys
from pathlib import Path
from PIL import Image
def audit(root):
    m=json.loads((root/'manifest.json').read_text())
    if m['status']!='QA_PENDING' or m['runtimeApplied'] or len(m['parts'])!=6:raise ValueError('unexpected manifest')
    for p in m['parts']:
        f=root/p['file']; im=Image.open(f)
        if f.suffix!='.webp' or im.format!='WEBP' or list(im.size)!=p['size'] or 'A' not in im.getbands() or im.getchannel('A').getextrema()[0]!=0 or im.getchannel('A').getextrema()[1]<128 or f.stat().st_size!=p['bytes'] or hashlib.sha256(f.read_bytes()).hexdigest()!=p['sha256']:raise ValueError(f'invalid {f}')
    if list(root.glob('*.png')):raise ValueError('PNG residue')
    print('PASS Batch 51: six WebP, zero PNG')
if __name__=='__main__':audit(Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent)
