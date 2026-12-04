"""Decode and verify the two native living faction sheets (Pillow)."""
import hashlib
import json
import unittest
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "src/assets/es3/production/enemies/candidates/faction-living-native-a"


class FactionLivingNativeA(unittest.TestCase):
    def test_native_sources_and_exported_pixels(self):
        manifest = json.loads((ASSETS / "manifest.json").read_text())
        self.assertEqual(manifest["frameOrder"], ["stride", "passing-step", "windup", "release", "recover", "phase", "hit"])
        self.assertEqual({a["id"] for a in manifest["assets"]}, {"dark-archer", "necromancer"})
        for asset in manifest["assets"]:
            path = ASSETS / asset["path"]
            self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), asset["sha256"])
            im = Image.open(path)
            side = asset["cell"]
            self.assertEqual((im.mode, im.width, im.height), ("RGBA", side * 4, side * 2))
            self.assertEqual(asset["referenceDrawPx"], {"dark-archer":154, "necromancer":168}[asset["id"]])
            self.assertLessEqual(max(im.size), 4096)
            self.assertEqual((asset["columns"], asset["frames"], len(asset["poses"])), (4, 7, 7))
            self.assertEqual(asset["status"], "QA_PENDING")
            ref = ROOT / asset["reference"]
            self.assertEqual(hashlib.sha256(ref.read_bytes()).hexdigest(), asset["referenceSha256"])
            seen = set()
            for n in range(8):
                x, y = n % 4 * side, n // 4 * side
                cell = im.crop((x, y, x + side, y + side))
                alpha = cell.getchannel("A")
                if n == 7:
                    self.assertIsNone(alpha.getbbox())
                    continue
                pose = asset["poses"][n]
                solid = alpha.point(lambda v: 255 if v >= 96 else 0)
                bbox = solid.getbbox()
                self.assertEqual(list(bbox), pose["visibleBounds"])
                self.assertAlmostEqual(bbox[3], asset["floor"], delta=2)
                self.assertTrue(all(i >= 4 for i in (bbox[0], bbox[1], side-bbox[2], side-bbox[3])))
                self.assertGreaterEqual(bbox[3] - bbox[1], 3 * asset["referenceDrawPx"])
                self.assertLessEqual(pose["scale"], 1)
                l,t,r,b = pose["sourceBounds"]
                self.assertGreaterEqual(b-t, 3 * asset["referenceDrawPx"])
                for orig, packed in ((r-l,bbox[2]-bbox[0]), (b-t,bbox[3]-bbox[1])):
                    self.assertLessEqual(packed, orig + 2)
                self.assertTrue(pose["source"] in asset["sources"])
                digest = hashlib.sha256(cell.tobytes()).digest()
                self.assertNotIn(digest, seen)
                seen.add(digest)

if __name__ == "__main__":
    unittest.main()
