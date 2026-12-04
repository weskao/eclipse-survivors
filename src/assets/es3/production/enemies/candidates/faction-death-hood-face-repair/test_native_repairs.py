"""Optional pixel-level checks: python test_native_repairs.py (requires Pillow)."""
import hashlib
import json
import unittest
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent


class NativeFaceRepairs(unittest.TestCase):
    def test_face_only(self):
        m = json.loads((HERE / 'manifest.json').read_text())
        self.assertEqual({a['id'] for a in m['assets']}, {'necromancer', 'shadow-assassin'})
        for a in m['assets']:
            with self.subTest(id=a['id']):
                atlas = HERE / a['path']
                digest = hashlib.sha256(atlas.read_bytes()).hexdigest()
                self.assertEqual(digest, a['sha256'])
                self.assertFalse(a['native3xAccepted'])
                self.assertGreaterEqual(min(a['nativeCellDimensions']), 627)
                old = Image.open(HERE.parent / 'faction-death-batch-02' / (a['id'] + '-death-candidate@3x.webp')).convert('RGBA')
                new = Image.open(atlas).convert('RGBA')
                self.assertEqual(new.size, (1254, 1254))
                self.assertEqual(old.getchannel('A').tobytes(), new.getchannel('A').tobytes())
                self.assertEqual(old.crop((0,627,1254,1254)).tobytes(),new.crop((0,627,1254,1254)).tobytes())
                for patch in a['repairs']:
                    self.assertGreater(len(set(new.crop(patch['atlasBox']).convert('RGB').getdata())), 128)
                    self.assertNotEqual(old.crop(patch['atlasBox']).tobytes(), new.crop(patch['atlasBox']).tobytes())
                    new.paste(old.crop(patch['atlasBox']), tuple(patch['atlasBox'][:2]))
                self.assertEqual(new.tobytes(), old.tobytes(), 'only hood face interiors may change')
                self.assertEqual([p['frame'] for p in a['repairs']], [0,1])


if __name__ == '__main__':
    unittest.main()
