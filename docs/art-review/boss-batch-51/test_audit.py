import unittest,tempfile,json,hashlib
from pathlib import Path
from PIL import Image
from audit import audit
class AuditTest(unittest.TestCase):
 def test_hash_and_png_residue(self):
  with tempfile.TemporaryDirectory() as d:
   root=Path(d); parts=[]
   for i in range(6):
    f=root/f'{i}.webp'; im=Image.new('RGBA',(8,8));im.putpixel((4,4),(1,2,3,254));im.save(f,lossless=True);parts.append({'file':f.name,'size':[8,8],'bytes':f.stat().st_size,'sha256':hashlib.sha256(f.read_bytes()).hexdigest()})
   (root/'manifest.json').write_text(json.dumps({'status':'QA_PENDING','runtimeApplied':False,'parts':parts}));audit(root)
   (root/'bad.png').touch();self.assertRaises(ValueError,audit,root);(root/'bad.png').unlink();(root/'0.webp').write_bytes((root/'1.webp').read_bytes()+b'x');self.assertRaises(ValueError,audit,root)
