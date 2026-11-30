#!/usr/bin/env python3
"""Export real Eclipse Survivors artwork and gameplay captures, never concept/mockup art."""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import sys
from io import BytesIO
import threading
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT=Path(__file__).resolve().parent.parent
ASSETS=ROOT/'assets'
SRC_ASSETS=ROOT/'src'/'assets'
DIST=ROOT/'dist'
ART_NAMES=('knight','ranger','wizard','slime','bat','goblin','golem','boss','ground','courtyard')
SHOTS=ASSETS/'screenshots'
RESAMPLE=Image.Resampling.LANCZOS
# DejaVu (CI/Ubuntu) first so committed art stays identical; macOS fonts only for local runs.
SERIF=next((p for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf','/System/Library/Fonts/Supplemental/Georgia Bold.ttf') if os.path.exists(p)),None)
SANS=next((p for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf','/System/Library/Fonts/Supplemental/Arial.ttf') if os.path.exists(p)),None)

def require_fonts():
    if not (SERIF and SANS):
        raise FileNotFoundError('Brand fonts missing: install fonts-dejavu (Linux) or run on macOS (Georgia/Arial)')

def get_game_images(art_dir=SRC_ASSETS):
    images={}
    for key in ART_NAMES:
        path=Path(art_dir)/f'{key}.webp'
        if path.is_file():
            with Image.open(path) as art:images[key]=art.convert('RGBA')
    production = Path(art_dir) / 'es2' / 'production'
    for name in ('shadowblade', 'spirit-summoner', 'crimson-paladin'):
        path = production / 'heroes' / f'{name}-portrait@3x.webp'
        if path.is_file():
            with Image.open(path) as art: images[name] = art.convert('RGBA')
    scene = production / 'biomes' / 'celestial-rift-scene@3x.webp'
    if scene.is_file():
        with Image.open(scene) as art: images['celestial-rift'] = art.convert('RGBA')
    if not {'knight','ranger','wizard','golem','ground','shadowblade','spirit-summoner','crimson-paladin','celestial-rift'} <= images.keys():
        raise ValueError(f'Missing real in-game sprites in {art_dir}')
    return images

class _QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

@contextmanager
def serve_dir(directory):
    # Built ES modules do not load from file:// or set_content, so serve over HTTP on a free port.
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(_QuietHandler,directory=str(directory)))
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    try:yield f'http://127.0.0.1:{server.server_address[1]}'
    finally:
        server.shutdown();server.server_close();thread.join()

def background(size,ground):
    canvas=Image.new('RGBA',size,(10,21,25,255))
    texture=ImageOps.fit(ground,size,method=RESAMPLE).convert('RGBA')
    return Image.blend(canvas,texture,.31)

def radial_glow(canvas,center,radius,rgb,opacity=.65):
    overlay=Image.new('RGBA',canvas.size,(0,0,0,0));px=overlay.load()
    cx,cy=center;r2=radius*radius
    for y in range(max(0,cy-radius),min(canvas.height,cy+radius)):
        for x in range(max(0,cx-radius),min(canvas.width,cx+radius)):
            d=((x-cx)**2+(y-cy)**2)/r2
            if d<1:px[x,y]=(*rgb,int(255*opacity*(1-d)**2))
    canvas.alpha_composite(overlay)

def add_sprite(canvas,sprite,box,opacity=1):
    sprite=ImageOps.contain(sprite,(box[2],box[3]),method=RESAMPLE)
    x=box[0]+(box[2]-sprite.width)//2;y=box[1]+(box[3]-sprite.height)//2
    if opacity<1:sprite.putalpha(sprite.getchannel('A').point(lambda a:int(a*opacity)))
    shadow=Image.new('RGBA',sprite.size,(0,0,0,0))
    shadow.putalpha(sprite.getchannel('A').filter(ImageFilter.GaussianBlur(15)).point(lambda a:int(a*.72)))
    canvas.alpha_composite(shadow,(x+8,y+13));canvas.alpha_composite(sprite,(x,y))

def scene_background(images,size):
    # Use the real Celestial Rift environment, without a screenshot or HUD.
    scene=images['celestial-rift']
    bounds=scene.getchannel('A').point(lambda a:255 if a>128 else 0).getbbox()
    if bounds: scene=scene.crop(bounds)
    c=Image.new('RGBA',size,(13,12,28,255))
    c.alpha_composite(ImageOps.fit(scene,size,method=RESAMPLE))
    return c

def icon512(images):
    # Crimson Paladin's original 900px illustration is detailed enough for
    # an identifiable face, silver armor, ruby cloak and gold halo at icon scale.
    c=scene_background(images,(512,512))
    c=Image.blend(c,Image.new('RGBA',c.size,(11,9,24,255)),.58)
    radial_glow(c,(256,180),245,(239,174,93),.58)
    portrait=images['crimson-paladin']
    # Crop relative to the canonical square portrait; retain the hero's actual face.
    w,h=portrait.size
    portrait=portrait.crop((int(w*.29),0,int(w*.71),int(h*.42)))
    portrait=ImageOps.fit(portrait,(512,512),method=RESAMPLE)
    c.alpha_composite(portrait,(0,0))
    # Lower-edge vignette keeps the character rather than the background dominant.
    shade=Image.new('RGBA',c.size)
    d=ImageDraw.Draw(shade)
    for y in range(410,512):
        d.line((0,y,512,y),fill=(10,9,21,int(140*(y-410)/102)))
    c.alpha_composite(shade)
    return c.convert('RGB')

def maskable_icon(icon):
    # Separate adaptive Android artwork: important face/halo in central safe zone.
    base=ImageOps.fit(icon,(512,512),method=RESAMPLE).filter(ImageFilter.GaussianBlur(28))
    base=Image.blend(base,Image.new('RGB',base.size,(16,11,28)),.58)
    inset=icon.resize((400,400),RESAMPLE)
    mask=Image.new('L',(400,400),0)
    ImageDraw.Draw(mask).ellipse((4,4,396,396),fill=255)
    base.paste(inset,(56,56),mask.filter(ImageFilter.GaussianBlur(5)))
    return base

def social_cover(images,screenshot=None):
    # The screenshot parameter remains for compatibility with the screenshot exporter.
    # Marketing art uses only canonical character portraits and the real scene.
    size=(1200,630)
    bg=scene_background(images,size)
    bg=Image.blend(bg,Image.new('RGBA',size,(12,12,26,255)),.19)
    shade=Image.new('RGBA',size)
    d=ImageDraw.Draw(shade)
    for y in range(630):
        a=max(int(225*max(0,1-y/242)**1.2),int(175*max(0,(y-490)/140)))
        d.line((0,y,1200,y),fill=(8,9,20,a))
    bg.alpha_composite(shade)
    radial_glow(bg,(240,390),220,(92,113,83),.26)
    radial_glow(bg,(950,350),240,(77,139,240),.35)
    radial_glow(bg,(620,350),290,(255,175,85),.28)
    # Fan out all six original heroes; the central knight and paladin lead.
    # Keep every portrait within the cover's safe region.
    for key,box in (
        ('ranger',(25,245,232,332)),
        ('shadowblade',(177,205,270,380)),
        ('wizard',(330,224,240,355)),
        ('spirit-summoner',(855,185,320,405)),
        ('knight',(485,183,325,410)),
        ('crimson-paladin',(680,172,327,420)),
    ):
        add_sprite(bg,images[key],box)
    d=ImageDraw.Draw(bg,'RGBA')
    # One large title reads well even when Telegram shrinks the card.
    title='ECLIPSE SURVIVORS'
    font=ImageFont.truetype(SERIF,76)
    while d.textlength(title,font=font)>1080:
        font=ImageFont.truetype(SERIF,font.size-1)
    d.text((600,60),title,font=font,anchor='mt',fill=(255,231,184,255),
           stroke_width=3,stroke_fill=(18,11,29,255))
    d.line((330,155,870,155),fill=(222,180,109,210),width=2)
    d.text((600,174),'FANTASY SURVIVAL ACTION',font=ImageFont.truetype(SANS,22),
           anchor='mt',fill=(243,226,201,255),stroke_width=1,stroke_fill=(10,9,21,255))
    return bg.convert('RGB')

def save_social_png(image,path):
    # Keep the compatibility PNG below 1 MB for chat previews. Only round
    # colors if truecolor PNG compression alone cannot meet the size budget.
    for step in (1,4,8,16):
        candidate=image if step==1 else image.point([min(255,((i+step//2)//step)*step) for i in range(256)]*3)
        data=BytesIO()
        candidate.save(data,format='PNG',optimize=True)
        if data.tell()<=950_000:
            path.write_bytes(data.getvalue())
            return
    raise ValueError('Social preview exceeds the 950 KB budget')

def render_brand_images(screenshot,outdir):
    require_fonts()
    outdir=Path(outdir);outdir.mkdir(parents=True,exist_ok=True)
    images=get_game_images();icon=icon512(images)
    for size,name in [(32,'favicon-32.png'),(180,'apple-touch-icon.png'),(192,'icon-192.png'),(512,'icon-512.png')]:
        icon.resize((size,size),RESAMPLE).save(outdir/name,optimize=True)
    maskable_icon(icon).save(outdir/'icon-maskable-512.png',optimize=True)
    save_social_png(social_cover(images,screenshot),outdir/'og-cover.png')

def capture_game(page,filename,upgrade=False):
    if not (DIST/'index.html').is_file():
        raise FileNotFoundError(f'{DIST/"index.html"} not found: run `pnpm build` first')
    with serve_dir(DIST) as base:
        _capture(page,filename,upgrade,f'{base}/index.html')

def _capture(page,filename,upgrade,url):
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(url,wait_until='domcontentloaded',timeout=60000)
    page.wait_for_function('window.__test && window.__test.sceneArtLoaded',timeout=40000)
    page.locator('.es2-start').click(timeout=18000)
    page.wait_for_function('window.__test && window.__test.mode === "play"',timeout=15000)
    page.wait_for_timeout(2400)
    if upgrade:
        if page.evaluate('window.__test.mode')=='play':page.evaluate('window.__test.level()')
        page.wait_for_function('window.__test.mode === "level"',timeout=10000)
    else:
        for _ in range(5):
            if page.evaluate('window.__test.mode')=='play':break
            page.locator('.es2-choice').first.click()
            page.wait_for_timeout(200)
    assert page.evaluate('window.__test.frames')>20,'Game canvas did not render'
    assert not errors,f'JavaScript errors: {errors[:3]}'
    page.screenshot(path=str(filename),full_page=False,timeout=25000)
    with Image.open(filename) as shot:
        shot.convert('RGB').save(filename.with_suffix('.webp'),quality=82,method=5)
    filename.unlink()

def main():
    if sys.argv[1:] == ['--brand-only']:
        render_brand_images(None,ASSETS)
        return
    require_fonts()  # before the Playwright captures, not after
    from playwright.sync_api import sync_playwright
    SHOTS.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as p:
        kwargs={'headless':True,'args':['--disable-dev-shm-usage','--no-sandbox']}
        if os.environ.get('CHROMIUM_BIN'):kwargs['executable_path']=os.environ['CHROMIUM_BIN']
        browser=p.chromium.launch(**kwargs)
        try:
            desktop=browser.new_page(viewport={'width':1280,'height':800},device_scale_factor=1)
            capture_game(desktop,SHOTS/'gameplay.png');desktop.close()
            mobile=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
            capture_game(mobile,SHOTS/'mobile.png');mobile.close()
            upgrade=browser.new_page(viewport={'width':1280,'height':800},device_scale_factor=1)
            capture_game(upgrade,SHOTS/'upgrade.png',upgrade=True);upgrade.close()
        finally:browser.close()
    render_brand_images(SHOTS/'gameplay.webp',ASSETS)
    for name in ['icon-192.png','icon-512.png','apple-touch-icon.png','og-cover.png','screenshots/gameplay.webp','screenshots/mobile.webp','screenshots/upgrade.webp']:
        f=ASSETS/name
        assert f.is_file() and f.stat().st_size>5000,f'Missing or empty asset: {name}'
        print(f'{name}: {f.stat().st_size:,} bytes')

if __name__=='__main__':main()
