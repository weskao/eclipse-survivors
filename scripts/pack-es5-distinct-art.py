"""Pack vetted ES5 pose sheets without upscaling.

Usage: python scripts/pack-es5-distinct-art.py OUTPUT monster=sheet.png [monster=sheet.png:clean] ...
Run at the repository root with Pillow and NumPy; :split additionally uses SciPy.
The :clean mode feathers loose FX, and :split separates adjacent opaque figures.
"""
from pathlib import Path
from hashlib import sha256
from PIL import Image
from sys import argv
import json
import numpy as np
root=Path('src/assets/es5'); out=Path(argv[1]); out.mkdir(parents=True,exist_ok=True)
orig=json.loads((root/'evolved-portraits/manifest.json').read_text())['assets']
current={}; mp=out/'manifest.json'
if mp.exists():current=json.loads(mp.read_text())['assets']
def digest(p):return sha256(p.read_bytes()).hexdigest()
def rgba(p):return Image.open(p).convert('RGBA')
def bounds(im, threshold):return im.getchannel('A').point(lambda a:255 if a>=threshold else 0).getbbox()
def save(im,p,lossless=False):
 im.save(p,'WEBP',lossless=lossless,quality=94,method=5,exact=True)
 decoded=rgba(p)
 assert decoded.size==im.size,p
 assert decoded.getchannel('A').tobytes()==im.getchannel('A').tobytes(),p
 if lossless: assert decoded.tobytes()==im.tobytes(),p
 return dict(file=p.name,sha256=digest(p),size=list(im.size))
for arg in argv[2:]:
 identity,filespec=arg.split('=',1)
 clean=filespec.endswith(':clean')
 split=filespec.endswith(':split')
 filename=Path(filespec.removesuffix(':clean').removesuffix(':split'));raw=rgba(filename)
 cols,rows=(4,2) if raw.width>=raw.height else (2,4)
 assert raw.getchannel('A').getextrema()[0]==0,(identity,'No real transparent source')
 assert raw.width%cols==0 and raw.height%rows==0,raw.size
 cw,ch=raw.width//cols,raw.height//rows
 def gap(proj, aim, band):
  left=max(4,aim-band); right=min(len(proj)-4,aim+band)
  return min(range(left,right),key=lambda idx:(sum(proj[idx-2:idx+3]),abs(idx-aim)))
 alpha=np.asarray(raw)[:,:,3]>=(180 if clean else 32)
 yy=[0]+[gap(alpha.sum(axis=1),k*ch,ch//6) for k in range(1,rows)]+[raw.height]
 xx=[]
 for j in range(rows):
  counts=alpha[yy[j]:yy[j+1]].sum(axis=0)
  xx.append([0]+[gap(counts,k*cw,max(40,cw//6)) for k in range(1,cols)]+[raw.width])
 cell=orig[identity]['pixelSize'][0]
 segments=[]
 if split:
  from scipy import ndimage
  from scipy.optimize import linear_sum_assignment
  src=np.asarray(raw)
  mask=src[:,:,3]>=180
  labels,count=ndimage.label(mask,structure=np.ones((3,3)))
  histogram=np.bincount(labels.ravel()); histogram[0]=0
  major=np.argsort(histogram)[-8:]
  assert all(histogram[k]>6000 for k in major),(identity,'eight substantial silhouettes not detected',histogram[major])
  centers=np.array(ndimage.center_of_mass(mask,labels,major))
  wanted=np.array([((j+.5)*ch,(i+.5)*cw) for j in range(rows) for i in range(cols)])
  _,order=linear_sum_assignment(((wanted[:,None,:]-centers[None,:,:])**2).sum(axis=2))
  ownership=np.isin(labels,major)
  distance,idx=ndimage.distance_transform_edt(~ownership,return_indices=True)
  nearby=labels[tuple(idx)]
  for k in major[order]:
   keep=(nearby==k)&(distance<=12)
   px=src.copy(); px[:,:,3]=(px[:,:,3]*keep*np.clip((13-distance)/6,0,1)).astype('uint8')
   im=Image.fromarray(px); bb=bounds(im,32)
   assert bb and all(a>=1 for a in (bb[0],bb[1],im.width-bb[2],im.height-bb[3])),(identity,'cropped edge',bb)
   segments.append((im.crop(bb),bb[0],bb[1]))
 previous=rgba(root/orig[identity]['source'])
 full=Image.new('RGBA',(cell*6,cell)); actions=Image.new('RGBA',(cell*2,cell))
 result=[]
 for n,pose in enumerate(('approach-0','approach-1','windup','release','recovery','charged','hit','land')):
  j,i=divmod(n,cols)
  x,y=xx[j][i],yy[j]; x2,y2=xx[j][i+1],yy[j+1]
  if split:
   im,x,y=segments[n]
   bb=(0,0,im.width,im.height)
  else:
   im=raw.crop((x,y,x2,y2))
   bb=bounds(im,180 if clean else 32); assert bb,(identity,'missing or transparent',pose)
  assert split or all(v>=1 for v in (bb[0],bb[1],im.width-bb[2],im.height-bb[3])),(identity,'cell clipping',pose,bb,(cw,ch))
  if clean:
   rgba_pixels=np.asarray(im).copy()
   yy_px,xx_px=np.ogrid[:im.height,:im.width]
   edge_x=np.minimum(xx_px,im.width-1-xx_px)
   edge_y=np.minimum(yy_px,im.height-1-yy_px)
   fade=np.clip(np.minimum(edge_x,edge_y)/10,0,1)
   rgba_pixels[:,:,3]=(rgba_pixels[:,:,3]*fade).astype('uint8')
   im=Image.fromarray(rgba_pixels)
   bb=(max(0,bb[0]-10),max(0,bb[1]-10),min(im.width,bb[2]+10),min(im.height,bb[3]+10))
  crop=im.crop(bb);w,h=crop.size
  old=bounds(previous.crop((min(n,4)*cell,0,(min(n,4)+1)*cell,cell)),96)
  assert old
  assert (h>=min(cell*(.59 if n<2 else .55),(old[3]-old[1])*.80) if n!=7 else w >= cell*.46), (identity,'undersized',pose,crop.size,old,cell)
  # Downscale only if the fully rendered silhouette cannot fit the fixed world footprint.
  crop.thumbnail((cell-20,cell-20),Image.Resampling.LANCZOS)
  target=actions if n>=6 else full
  col=n-6 if n>=6 else n
  dx=(cell-crop.width)//2
  baseline=cell-12
  target.alpha_composite(crop,(col*cell+dx,baseline-crop.height))
  result.append({'pose':pose,'sourceRect':[x+bb[0],y+bb[1],x+bb[2],y+bb[3]],'sourceContentSize':[w,h],'tileContentBounds':[dx,baseline-crop.height,dx+crop.width,baseline]})
 assert len({sha256(a.tobytes()).hexdigest() for a in [full.crop((i*cell,0,(i+1)*cell,cell)) for i in range(6)]+[actions.crop((i*cell,0,(i+1)*cell,cell)) for i in range(2)]})==8
 body=save(full,out/(identity+'@3x.webp'))
 action=save(actions,out/(identity+'-actions@3x.webp'))
 portrait=save(rgba(out/body['file']).crop((0,0,cell,cell)),out/(identity+'-portrait@3x.webp'),True)
 current[identity]={'sourceSha256':digest(filename),'sourceDimensions':list(raw.size),'baseline':cell-12,'logicalSize':cell//3,'body':body,'action':action,'portrait':portrait,'frames':result}
 mp.write_text(json.dumps({'method':'Original generated RGBA pose sheet, cropped and packed without upscaling','assets':current},indent=2)+'\n')
 print(identity,raw.size,[(p['pose'],p['sourceContentSize']) for p in result])
