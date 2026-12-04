"""Guard the DEV Knight head size and painted collar overlap in each facing."""

import unittest

from PIL import Image, ImageChops

from test_es4_hero_direction_fit import ROOT, read_meta


def alpha_on_reference(alpha, bone, canvas):
    x, y, width, height = bone["rect"]
    draw_size = bone.get("drawSize", (width, height))
    crop = alpha.crop((x, y, x + width, y + height))
    crop = crop.resize(tuple(map(round, draw_size)), Image.Resampling.BILINEAR)
    layer = Image.new("L", canvas)
    layer.paste(crop, tuple(map(round, bone["origin"])))
    return layer.point(lambda pixel: 255 if pixel >= 72 else 0)


class KnightHeadFit(unittest.TestCase):
    def test_head_stays_smaller_and_painted_into_the_collar(self):
        facings = set()
        for manifest in sorted((ROOT / "knight").rglob("manifest.json")):
            clip = read_meta(manifest)
            facings.add(clip["direction"])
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
                self.assertTrue(20 <= (x1 - x0) * scale_x <= 27.5)
                self.assertTrue(29 <= (y1 - y0) * scale_y <= 39.0)

                # The neck is inside both painted pieces; sizing from the
                # center of the atlas crop instead can expose a seam here.
                x, y = head["pivot"]
                collar_join = (x - 20, y - 20, x + 20, y + 20)
                overlap = ImageChops.multiply(
                    head_mask.crop(collar_join), collar_mask.crop(collar_join)
                )
                self.assertGreater(overlap.histogram()[255], 800)
        self.assertEqual(facings, set(range(8)))


if __name__ == "__main__":
    unittest.main()
