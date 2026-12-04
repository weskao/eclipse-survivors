"""Exact decoded-art contracts; run from any directory with python + Pillow."""
import hashlib
import json
import unittest
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent
H = lambda b: hashlib.sha256(b).hexdigest()
def cells(im):
    return [im.crop((x,y,x+627,y+627)) for y in (0,627) for x in (0,627)]
class DeathArt(unittest.TestCase):
    def check(self, name):
        ref = ROOT.parent / "faction-death-batch-02" / (name+"-death-candidate@3x.webp")
        dst = ROOT / (name+"-face-repair-death-candidate@3x.webp")
        self.assertTrue(dst.is_file(), f"authored spectral repair missing: {name}")
        old, new = Image.open(ref).convert("RGBA"), Image.open(dst)
        self.assertEqual((new.size,new.mode),((1254,1254),"RGBA"))
        manifest = json.loads((ROOT/"manifest.json").read_text())
        row = manifest["species"][name]
        self.assertFalse(manifest["productionApproved"])
        self.assertEqual(H(dst.read_bytes()),row["sha256"])
        self.assertEqual(H(ref.read_bytes()),row["originalSha256"])
        self.assertEqual(row["path"],dst.name)
        self.assertGreaterEqual(min(row["generatedCell"]),627)
        a,b = cells(old),cells(new)
        for n in range(4):
            self.assertEqual(H(b[n].tobytes()),row["frames"][n]["rgbaSha256"])
            if n >= 2:
                self.assertEqual(a[n].tobytes(),b[n].tobytes())
            else:
                self.assertNotEqual(a[n].tobytes(),b[n].tobytes())
                alpha=b[n].getchannel("A")
                x,y,r,t=alpha.getbbox()
                self.assertGreaterEqual(min(x,y,627-r,627-t),7)
                # Generated spectral pigment, including the canonical Batch 02, is
                # deliberately near-opaque (usually 250..253), not alpha=255.
                solid=sum(alpha.histogram()[245:])
                old_solid=sum(a[n].getchannel("A").histogram()[245:])
                self.assertGreater(solid, old_solid * 0.70)
                self.assertLess(solid, old_solid * 1.30)
                def visible(im):
                    return im.getchannel("A").point(lambda v: 255 if v>=128 else 0).getbbox()
                lx,_,rx,foot=visible(b[n])
                olx,_,orx,oldfoot=visible(a[n])
                self.assertLessEqual(abs(lx+rx-olx-orx), 3)
                self.assertLessEqual(abs(foot-oldfoot), 5)
                self.assertTrue(0 < row["frames"][n]["scale"] <= 1)
    def test_phantom(self): self.check("phantom")
    def test_frost_wraith(self): self.check("frost-wraith")
if __name__ == "__main__": unittest.main()
