"""Independent decoded-pixel QA, runnable directly with Python 3 + Pillow."""
from hashlib import sha256
import json
from pathlib import Path
import unittest
from PIL import Image

BASE = Path(__file__).resolve().parent

def alpha128(mask):
    return mask.point(lambda v: 255 if v >= 128 else 0).getbbox()

class TestFactionNativePixels(unittest.TestCase):
    def test_registered_cells_are_native_pixels_not_resizes(self):
        for slug in ('phantom', 'fire-imp'):
            manifest = json.loads((BASE / (slug + '.json')).read_text())
            cell = manifest['cell']
            atlas = Image.open(BASE / manifest['path']).getchannel('A')
            living = Image.open(BASE / manifest['sourceArchive']['file']).getchannel('A')
            recoil = Image.open(BASE / manifest['recoilArchive']['file']).getchannel('A')
            original = Image.open(BASE.parent.parent / (slug + '-body@3x.webp')).getchannel('A')
            for k, frame in enumerate(manifest['frames']):
                with self.subTest(slug=slug, pose=frame['role']):
                    n = frame['authoredSourceCell']
                    x, y = n % 3 * 512, n // 3 * 512
                    a = (living if k < 6 else recoil).crop((x, y, x + 512, y + 512))
                    a = a.point(lambda v: v if v > 4 else 0)
                    self.assertEqual(list(alpha128(a)), frame['sourceBounds128'])
                    # Neither neighboring sprites nor a translucent matte may touch a cell edge.
                    l, t, r, b = a.getbbox()
                    self.assertTrue(l > 2 and t > 2 and r < 510 and b < 510)
                    registered = Image.new('L', (cell, cell))
                    registered.paste(a, tuple(frame['translation']))
                    x, y = k % 3 * cell, k // 3 * cell
                    actual = atlas.crop((x, y, x + cell, y + cell))
                    self.assertEqual(actual.tobytes(), registered.tobytes())
                    self.assertEqual(sha256(actual.tobytes()).hexdigest(), frame['alphaSha256'])
                    self.assertEqual(list(alpha128(actual)), frame['bounds128'])
                    old_x = (k if k < 6 else 0) * 210
                    old = original.crop((old_x, 0, old_x + 210, 210))
                    self.assertEqual(list(alpha128(old)), frame['canonicalBounds128'])
                    old_bottom = alpha128(old)[3] / 210
                    current_bottom = alpha128(actual)[3] / cell
                    self.assertLess(abs(current_bottom - old_bottom) * manifest['nominalBattlePx'], .3)
            self.assertIsNone(atlas.crop((cell, cell * 2, cell * 3, cell * 3)).getbbox())

if __name__ == '__main__':
    unittest.main()
