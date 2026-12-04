"""Review-only Spirit Summoner head and locomotion consistency."""
import hashlib
import json
import math
from pathlib import Path
import unittest

from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "docs/art-review/es4-hero-rig/spirit-summoner"


def span(track):
    values = [value for _, value in track]
    return max(values) - min(values)


class SpiritSummonerFit(unittest.TestCase):
    def test_opaque_head_proportions_in_all_facings(self):
        sizes = {}
        for manifest in ROOT.rglob("manifest.json"):
            clip = json.loads(manifest.read_text(encoding="utf8"))
            with Image.open(manifest.with_name(clip["asset"])) as atlas:
                alpha = atlas.getchannel("A")
            layers = [b for b in clip["bones"] if b["role"] == "head" and "rect" in b]
            bounds = []
            for part in layers:
                x, y, w, h = part["rect"]
                mask = alpha.crop((x, y, x+w, y+h)).point(lambda a: 255 if a >= 128 else 0)
                x0, y0, x1, y1 = mask.getbbox()
                ox, oy = part["origin"]
                sw, sh = part["drawSize"]
                bounds.append((ox+x0*sw/w, oy+y0*sh/h, ox+x1*sw/w, oy+y1*sh/h))
                self.assertEqual(part["pivot"], layers[0]["pivot"])
                self.assertEqual(part["angles"], layers[0]["angles"])
            width = max(b[2] for b in bounds) - min(b[0] for b in bounds)
            height = max(b[3] for b in bounds) - min(b[1] for b in bounds)
            sx, sy = [a / b for a, b in zip(clip["display"], clip["reference"])]
            sizes[clip["direction"]] = width*sx, height*sy
        self.assertEqual(set(sizes), set(range(8)))
        # Hair and crown stay in the same class of size with natural changes
        # for front, side, and the larger flowing silhouette from behind.
        for direction, (width, height) in sizes.items():
            with self.subTest(direction=direction):
                self.assertLessEqual(46, width)
                self.assertLessEqual(width, 55)
                self.assertLessEqual(49, height)
                self.assertLessEqual(height, 58)
        self.assertLess(max(h for _, h in sizes.values()) - min(h for _, h in sizes.values()), 9)

    def test_face_refresh_is_registered_only_inside_the_three_visible_face_tiles(self):
        headings = {1: "se", 2: "s", 3: "sw"}
        fitted = set()
        for path in ROOT.rglob("manifest.json"):
            clip = json.loads(path.read_text(encoding="utf8"))
            direction = clip["direction"]
            refresh = clip["provenance"].get("spiritSummonerGazeFit")
            with self.subTest(direction=direction):
                if direction not in headings:
                    self.assertIsNone(refresh)
                    continue
                self.assertEqual(refresh["heading"], headings[direction])
                fitted.add(direction)
                x, y, w, h = next(b["rect"] for b in clip["bones"] if b["name"] == "head")
                a, b, c, d = refresh["editedAtlasBounds"]
                self.assertTrue(x < a < c < x + w and y < b < d < y + h)
                self.assertGreater(refresh["editedPixels"], 1000)
                self.assertLess(refresh["editedPixels"], w * h * .08)
                atlas_path = path.with_name(clip["asset"])
                self.assertEqual(hashlib.sha256(atlas_path.read_bytes()).hexdigest(),
                                 clip["integrity"]["webpSha256"])
                with Image.open(atlas_path) as atlas:
                    self.assertEqual(hashlib.sha256(atlas.getchannel("A").tobytes()).hexdigest(),
                                     clip["integrity"]["decodedAlphaSha256"])
        self.assertEqual(fitted, set(headings))

    def test_delayed_hem_and_staff_side_arm_through_a_closed_stride(self):
        for manifest in ROOT.rglob("manifest.json"):
            clip = json.loads(manifest.read_text(encoding="utf8"))
            with self.subTest(direction=clip["direction"]):
                bones = clip["bones"]
                arms = {b["side"]: b["angles"]["run"] for b in bones if b["role"] == "weapon-arm"}
                self.assertGreater(span(arms[1]), 2.65*span(arms[0]))
                free, staff = arms[1], arms[0]
                free_mid = min(a for _, a in free) + span(free)/2
                staff_mid = min(a for _, a in staff) + span(staff)/2
                self.assertTrue(all((a-free_mid)*(b-staff_mid) <= .003 for (_, a), (_, b) in zip(free, staff)))
                train = [b for b in bones if b["role"] == "cloth" and
                         (b["name"] in ("cape", "outer-skirt") or b["name"].startswith("shared-skirt"))]
                self.assertTrue(train)
                self.assertGreater(span(train[0]["angles"]["run"]), .20)
                if len(train) > 1:
                    for piece in train[1:]:
                        self.assertEqual(piece["pivot"], train[0]["pivot"])
                        self.assertEqual(piece["angles"]["run"], train[0]["angles"]["run"])
                for track in [*arms.values(), *(b["angles"]["run"] for b in train)]:
                    self.assertEqual(track[0], [0.0, track[-1][1]])
                    self.assertEqual(track[-1][0], 1.0)
                    self.assertTrue(all(abs(a) <= math.pi/2 for _, a in track))


if __name__ == "__main__":
    unittest.main()
