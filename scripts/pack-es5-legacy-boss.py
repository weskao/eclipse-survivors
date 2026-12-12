#!/usr/bin/env python3
"""Crop twelve separately authored source sprites. Never resize, retouch, or overwrite a source PNG."""
import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageChops

POSES = ('idle', 'step-a', 'step-a-pass', 'step-b', 'step-b-pass', 'windup', 'release', 'cast', 'recover', 'hurt', 'fall', 'defeat')
# Ground anchor below the actor, not below the side of the axe/cape. Measured on the selected source sheet.
ANCHOR_X = {'idle': .55, 'step-a': .56, 'step-b': .59, 'windup': .59,
            'release': .62, 'cast': .55, 'recover': .56, 'hurt': .53, 'fall': .57, 'defeat': .55,
            'step-a-pass': .56, 'step-b-pass': .59}
ANCHOR_Y = {'idle': .994, 'step-a': .996, 'step-b': .994, 'windup': .990,
            'release': .995, 'cast': .995, 'recover': .994, 'hurt': .996, 'fall': .992, 'defeat': .990,
            'step-a-pass': .994, 'step-b-pass': .994}

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source_map', type=Path, help='JSON object mapping each of the twelve poses to an independently authored source PNG')
args = parser.parse_args()
sources = {k: Path(v).resolve(strict=True) for k,v in json.loads(args.source_map.read_text()).items()}
assert set(sources) == set(POSES) and len(set(sources.values())) == len(POSES)
root = Path(__file__).resolve().parents[1]
destination = root / 'src/assets/es5/boss-native/abyssal-demon-lord'
destination.mkdir(parents=True, exist_ok=True)
frames = {}
for pose in POSES:
    png = sources[pose]
    source = Image.open(png).convert('RGBA')
    alpha = source.getchannel('A')
    effective = alpha.point(lambda value: 255 if value >= 128 else 0).getbbox()
    visible = alpha.point(lambda value: 255 if value > 0 else 0).getbbox()
    assert effective and visible, 'Empty sprite'
    left,top,right,bottom = visible
    crop = (max(0,left-8), max(0,top-8), min(source.width,right+8), min(source.height,bottom+8))
    packed = source.crop(crop)
    intended_height = 266 * (.7 if pose == 'defeat' else .84 if pose == 'fall' else 1)
    requested_scale = min(255 / packed.width, intended_height / packed.height)
    assert requested_scale <= (1/3), f'{pose}: authored detail too small at intended game size'
    assert effective[2]-effective[0] >= 765, f'{pose}: insufficient visible body width'
    assert effective[3]-effective[1] >= (550 if pose == 'defeat' else 670 if pose == 'fall' else 798), f'{pose}: insufficient visible body height'
    face = 'abyssal-demon-lord-' + pose + '@3x.webp'
    output = destination / face
    packed.save(output, 'WEBP', lossless=True, exact=True, method=6)
    restored = Image.open(output).convert('RGBA')
    assert packed.size == restored.size and packed.getchannel('A').tobytes() == restored.getchannel('A').tobytes()
    assert not ImageChops.difference(packed, restored).convert('RGB').getbbox(), 'Non-lossless packing'
    bbox = [effective[0]-crop[0],effective[1]-crop[1],effective[2]-crop[0],effective[3]-crop[1]]
    anchor = [round(bbox[0]+(bbox[2]-bbox[0])*ANCHOR_X[pose]),round(bbox[1]+(bbox[3]-bbox[1])*ANCHOR_Y[pose])]
    row = dict(file=face, sha256=digest(output), bytes=output.stat().st_size, pose=pose, native3x=True,
      sourcePng=png.name, sourceSha256=digest(png), sourceSize=list(source.size), crop=list(crop), size=list(packed.size),
      alphaBounds=bbox, groundAnchor=anchor, minimumNativePixelsPerCssPixel=round(1/requested_scale,5))
    frames[pose] = row

reference = root / 'src/assets/boss.webp'
manifest = dict(identity='legacy-boss', displayName='Abyssal Demon Lord', validation='QA_PENDING',
  canonicalReference='src/assets/boss.webp', canonicalSha256=digest(reference),
  maximumWorldBox=[255,266], sourceConvention='historical frontal 3/4; weapon hand not reflected',
  productionPaths='ES5 formal renderer, only the existing legacy actor; same-character idle and legacy fallback',
  frames=frames)
(destination / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
print('legacy Boss authored poses:', len(frames), 'compressed bytes:', sum(e['bytes'] for e in frames.values()),
  'decoded bytes:', sum(e['size'][0]*e['size'][1]*4 for e in frames.values()))
for pose,row in frames.items():
    print(pose,row['size'],row['minimumNativePixelsPerCssPixel'],row['groundAnchor'])
