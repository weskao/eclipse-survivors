import json, tempfile, shutil
from pathlib import Path
from PIL import Image
import unittest
import sys

ROOT = Path(__file__).resolve().parents[1] / 'docs' / 'art-review' / 'boss-batch-49'
sys.path.insert(0, str(ROOT))
import audit

class AuditTests(unittest.TestCase):
    def test_reference_batch_passes(self):
        audit.main(ROOT)

    def test_rejects_opaque_image(self):
        with tempfile.TemporaryDirectory() as d:
            tmp = Path(d)
            for src in ROOT.iterdir():
                if src.is_file():
                    shutil.copy2(src, tmp / src.name)
            bad = Image.new('RGBA', (8, 8), (255, 255, 255, 255))
            bad.save(tmp / 'bad.png')
            m = json.loads((tmp / 'manifest.json').read_text())
            m['files'] = [{'file':'bad.png','sha256':audit.sha256(tmp / 'bad.png'),'bytes':(tmp / 'bad.png').stat().st_size}]
            (tmp / 'manifest.json').write_text(json.dumps(m), encoding='utf-8')
            with self.assertRaises(ValueError):
                audit.main(tmp)

if __name__ == '__main__':
    unittest.main()
