"""Decode and independently audit Batch 47 WebP assets; no runtime approval."""
import hashlib, json, sys
from pathlib import Path
from PIL import Image
BOSSES=('abyss-monarch','frost-sovereign','infernal-titan','eclipse-seraph')
ROOT=Path('src/assets/es2/production/bosses/candidates/rigs/batch-47')
def audit_group(group):
    m=json.loads((group/'manifest.json').read_text()); parts=m['parts']; expected=set()
    if m.get('status')!='QA_PENDING' or m.get('runtimeApplied') is not False:raise ValueError(f'{group}: review status changed')
    for p in parts:
        name=p['file']
        if Path(name).name!=name or not name.endswith('.webp') or name in expected:raise ValueError(f'{group}: invalid or duplicate filename')
        expected.add(name);file=group/name;b=file.read_bytes()
        if len(b)!=p['bytes'] or hashlib.sha256(b).hexdigest()!=p['webpSHA256']:raise ValueError(f'{file}: byte/hash mismatch')
        with Image.open(file) as im:
            im.load()
            if im.format!='WEBP' or list(im.size)!=p['sourcePixels'] or 'A' not in im.getbands():
                raise ValueError(f'{file}: format/dimensions/alpha mismatch')
            alpha_min, alpha_max=im.getchannel('A').getextrema()
            # A valid cutout has transparent pixels and visible content; source
            # art need not contain a fully opaque pixel (255).
            if alpha_min!=0 or alpha_max==0:
                raise ValueError(f'{file}: invalid alpha range {(alpha_min, alpha_max)}')
    if {p.name for p in group.iterdir() if p.is_file()}!=expected|{'manifest.json'}:raise ValueError(f'{group}: unexpected or missing file')
    return len(parts)
def main(root):
    report={}
    for boss in BOSSES:
        for phase in (1,3):
            key=f'{boss}/phase-{phase}';report[key]=audit_group(root/key)
    if sum(report.values())!=60:raise ValueError('Unexpected Batch 47 part count')
    print(json.dumps(report,indent=2));print('PASS 60/60 Batch 47 WebP decoded and checked')
if __name__=='__main__':main(Path(sys.argv[1]) if len(sys.argv)>1 else ROOT)
