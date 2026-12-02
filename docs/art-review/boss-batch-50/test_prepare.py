import tempfile, unittest, json
from pathlib import Path
from PIL import Image
import prepare

class TestPrepare(unittest.TestCase):
    def test_alpha_254_is_valid(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'sample.png'; im=Image.new('RGBA',(8,8)); im.putpixel((4,4),(8,9,10,254)); im.save(p)
            self.assertEqual(prepare.inspect(p)['alpha'],[0,254])
    def test_empty_and_opaque_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'sample.png'
            for a in [0,255]:
                Image.new('RGBA',(8,8),(20,30,40,a)).save(p)
                with self.assertRaises(ValueError): prepare.inspect(p)
    def test_conversion_alpha_and_size(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'a.png'; w=Path(d)/'a.webp'; im=Image.new('RGBA',(8,8)); im.putpixel((3,3),(10,20,30,254)); im.save(p); im.save(w,lossless=True)
            self.assertEqual(prepare.converted(p,w)['size'],[8,8])
            im.putpixel((3,3),(10,20,30,253)); im.save(w,lossless=True)
            with self.assertRaises(ValueError): prepare.converted(p,w)
    def test_unsafe_filename(self):
        for name in ['../a.png','/a.png','a.webp','a/b.png']:
            with self.assertRaises(ValueError): prepare.png_name(name)
    def test_hash_mismatch(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'a.png'; p.write_bytes(b'wrong')
            with self.assertRaises(ValueError): prepare.require_hash(p,'0'*64)

if __name__=='__main__': unittest.main()
