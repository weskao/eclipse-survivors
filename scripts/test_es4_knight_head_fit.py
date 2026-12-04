"""Guard the DEV Knight head size and painted collar overlap in each facing."""

import unittest

from PIL import Image, ImageChops

from test_es4_hero_direction_fit import ROOT, native_landmarks, read_meta


def alpha_on_reference(alpha, bone, canvas):
    x, y, width, height = bone["rect"]
    draw_size = bone.get("drawSize", (width, height))
    crop = alpha.crop((x, y, x + width, y + height))
    crop = crop.resize(tuple(map(round, draw_size)), Image.Resampling.BILINEAR)
    layer = Image.new("L", canvas)
    layer.paste(crop, tuple(map(round, bone["origin"])))
    return layer.point(lambda pixel: 255 if pixel >= 72 else 0)


class KnightHeadFit(unittest.TestCase):
    def test_head_and_shoulders_match_the_camera_without_losing_the_collar(self):
        fits = {}
        for manifest in sorted((ROOT / "knight").rglob("manifest.json")):
            clip = read_meta(manifest)
            direction = clip["direction"]
            self.assertNotIn(direction, fits)
            with self.subTest(facing=clip["direction"]):
                self.assertEqual(clip["approval"], "QA_PENDING")
                (head,) = (bone for bone in clip["bones"] if bone["role"] == "head")
                collar = clip["bones"][head["parent"]]
                with Image.open(manifest.with_name(clip["asset"])) as art:
                    alpha = art.getchannel("A")
                head_mask = alpha_on_reference(alpha, head, clip["reference"])
                collar_mask = alpha_on_reference(alpha, collar, clip["reference"])
                x0, y0, x1, y1 = head_mask.getbbox()
                scale_x, scale_y = (d / r for d, r in zip(clip["display"], clip["reference"]))
                head_width = (x1 - x0) * scale_x
                head_height = (y1 - y0) * scale_y
                shoulders = Image.new("L", clip["reference"])
                for bone in clip["bones"]:
                    if bone["role"] in ("torso", "weapon-arm") and "rect" in bone:
                        shoulders = ImageChops.lighter(
                            shoulders, alpha_on_reference(alpha, bone, clip["reference"])
                        )
                x0, _, x1, _ = shoulders.getbbox()
                stature, support = native_landmarks(manifest, clip)
                self.assertAlmostEqual(support, 0.0, delta=.75)
                fits[direction] = (head_width, head_height, (x1 - x0) * scale_x, stature)
                self.assertTrue(22 <= head_width <= 24)
                self.assertTrue(33.2 <= head_height <= 34.3)

                # The neck is inside both painted pieces; sizing from the
                # center of the atlas crop instead can expose a seam here.
                x, y = map(round, head["pivot"])
                collar_join = (x - 20, y - 20, x + 20, y + 20)
                overlap = ImageChops.multiply(
                    head_mask.crop(collar_join), collar_mask.crop(collar_join)
                )
                self.assertGreater(overlap.histogram()[255], 800)
        self.assertEqual(set(fits), set(range(8)))
        self.assertLess(max(row[1] for row in fits.values()) - min(row[1] for row in fits.values()), .9)
        self.assertLess(max(row[3] for row in fits.values()) - min(row[3] for row in fits.values()), 1.65)
        for left, right in ((1, 3), (5, 7), (2, 6)):
            self.assertAlmostEqual(fits[left][0], fits[right][0], delta=.55)
            self.assertAlmostEqual(fits[left][2], fits[right][2], delta=3)
        # The legacy east image is a leading three-quarter view rather than
        # a duplicate of the pure west profile. Keep both narrower than a
        # square frontal pose; visualize body breadth without cape and sword.
        self.assertLess(fits[4][2], fits[0][2])
        self.assertLess(fits[0][2], fits[2][2])


if __name__ == "__main__":
    unittest.main()
