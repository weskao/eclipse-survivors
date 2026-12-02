import tempfile, unittest, hashlib, json
from pathlib import Path
from PIL import Image
from audit import audit_group
class AuditTests(unittest.TestCase):
    def fixture(self, p):
        im=Image.new('RGBA',(12,10),(0,0,0,0));im.putpixel((5,5),(100,50,20,255));im.save(p/'part.webp',lossless=True)
        b=(p/'part.webp').read_bytes()
        m={'status':'QA_PENDING','runtimeApplied':False,'parts':[{'id':'part','file':'part.webp','sourcePixels':[12,10],'bytes':len(b),'webpSHA256':hashlib.sha256(b).hexdigest()}]}
        (p/'manifest.json').write_text(json.dumps(m));return m
    def test_valid(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);self.fixture(p);self.assertEqual(audit_group(p),1)
    def test_hash_mismatch(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);m=self.fixture(p);m['parts'][0]['webpSHA256']='0'*64;(p/'manifest.json').write_text(json.dumps(m))
            with self.assertRaises(ValueError):audit_group(p)
    def test_unexpected_png(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);self.fixture(p);(p/'old.png').touch()
            with self.assertRaises(ValueError):audit_group(p)
    def test_wrong_dimensions(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);m=self.fixture(p);m['parts'][0]['sourcePixels']=[1,1];(p/'manifest.json').write_text(json.dumps(m))
            with self.assertRaises(ValueError):audit_group(p)
    def change_alpha(self, p, alpha):
        m=self.fixture(p)
        im=Image.new('RGBA',(12,10),(0,0,0,0))
        im.putpixel((5,5),(100,50,20,alpha))
        im.save(p/'part.webp',lossless=True)
        b=(p/'part.webp').read_bytes()
        m['parts'][0].update(bytes=len(b),webpSHA256=hashlib.sha256(b).hexdigest())
        (p/'manifest.json').write_text(json.dumps(m))
    def test_valid_partial_alpha(self):
        for alpha in (253,254):
            with self.subTest(alpha=alpha), tempfile.TemporaryDirectory() as t:
                p=Path(t);self.change_alpha(p,alpha)
                self.assertEqual(audit_group(p),1)
    def test_empty_alpha_rejected(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);self.change_alpha(p,0)
            with self.assertRaises(ValueError):audit_group(p)
    def test_no_transparent_background_rejected(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);m=self.fixture(p)
            Image.new('RGBA',(12,10),(100,50,20,254)).save(p/'part.webp',lossless=True)
            b=(p/'part.webp').read_bytes();m['parts'][0].update(bytes=len(b),webpSHA256=hashlib.sha256(b).hexdigest())
            (p/'manifest.json').write_text(json.dumps(m))
            with self.assertRaises(ValueError):audit_group(p)
    def test_no_alpha(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);m=self.fixture(p);Image.new('RGB',(12,10),'white').save(p/'part.webp',lossless=True);b=(p/'part.webp').read_bytes();m['parts'][0].update(bytes=len(b),webpSHA256=hashlib.sha256(b).hexdigest());(p/'manifest.json').write_text(json.dumps(m))
            with self.assertRaises(ValueError):audit_group(p)
if __name__=='__main__':unittest.main()
