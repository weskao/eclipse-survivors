import hashlib,json,sys
from pathlib import Path
from PIL import Image
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent
m=json.loads((root/'manifest.json').read_text())
assert m['status']=='QA_PENDING' and not m['runtimeApplied']
for p in m['parts']:
 f=root/p['file'];im=Image.open(f);a=im.getchannel('A');lo,hi=a.getextrema()
 assert im.format=='WEBP' and list(im.size)==p['size'] and lo==0 and hi>=128 and hashlib.sha256(f.read_bytes()).hexdigest()==p['sha256'] and f.stat().st_size==p['bytes'],f
 print('PASS',p['file'])
assert not list(root.glob('*.png'))
