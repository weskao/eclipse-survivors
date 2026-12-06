import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageDraw

from es4_hero_canvas_pack import arrange, crop_and_anchor, decoded_limit_for, pack, GUTTER


class TestCanvasPagePacking(unittest.TestCase):
    def test_copy_is_lossless_and_never_moves_crop_local_anchor(self):
        cells = [
            (Image.new("RGBA", (12 + index, 19), (80, index, 125, 151)), [5, 17], {"i": index})
            for index in range(8)
        ]
        sheets, decoded = arrange(cells)
        self.assertEqual(len(sheets), 4)
        self.assertEqual(decoded, sum(image.width * image.height * 4 for image, _ in sheets))
        for page, (image, authored) in enumerate(sheets):
            self.assertEqual(image.getpixel((0, 0)), (0, 0, 0, 0))
            for local, frame in enumerate(authored):
                tile, anchor, provenance = cells[page * 2 + local]
                x, y, width, height = frame["rect"]
                self.assertGreaterEqual(x, GUTTER)
                self.assertEqual(y, GUTTER)
                self.assertEqual(frame["page"], page)
                self.assertEqual(frame["anchor"], anchor)
                self.assertEqual(frame["provenance"], provenance)
                self.assertEqual(image.crop((x, y, x + width, y + height)).tobytes(), tile.tobytes())

    def test_tighter_page_keeps_a_two_pixel_transparent_gap_without_changing_art(self):
        image = Image.new("RGBA", (12, 19), (80, 60, 125, 151))
        tiles = [(image, [5, 17], {})] * 2
        sheets, decoded = arrange(tiles, 2)
        page, authored = sheets[0]
        self.assertEqual(decoded, 30 * 23 * 4)
        self.assertEqual(authored[0]["rect"], [2, 2, 12, 19])
        self.assertEqual(authored[1]["rect"], [16, 2, 12, 19])
        self.assertIsNone(page.crop((14, 0, 16, 23)).getchannel("A").getbbox())
        self.assertEqual(page.crop((16, 2, 28, 21)).tobytes(), image.tobytes())
        with self.assertRaisesRegex(ValueError, "page gutter"):
            arrange(tiles, 1)

    def test_refuses_one_oversized_page_and_individually_valid_but_unbounded_set(self):
        with self.assertRaisesRegex(ValueError, "texture dimensions"):
            arrange([(Image.new("RGBA", (640, 400)), [10, 15], {})] * 2)
        with self.assertRaisesRegex(ValueError, "12 MiB"):
            arrange([(Image.new("RGBA", (620, 870)), [10, 15], {})] * 8)

    def test_action_budget_is_enforced_before_encoding_pages(self):
        tile = (Image.new("RGBA", (480, 800)), [200, 650], {})
        _, decoded = arrange([tile] * 6)
        self.assertGreater(decoded, decoded_limit_for("dash"))
        with self.assertRaisesRegex(ValueError, "7.5 MiB"):
            arrange([tile] * 6, decoded_limit=decoded_limit_for("dash"))
        with self.assertRaisesRegex(ValueError, "4.5 MiB"):
            arrange([tile] * 4, decoded_limit=decoded_limit_for("hurt"))

    def test_run_and_dash_keep_airborne_ground_anchor_below_painted_boot(self):
        cel = Image.new("RGBA", (400, 620))
        ImageDraw.Draw(cel).rectangle((40, 30, 350, 540), fill=(110, 20, 61, 255))
        for pose in ("run", "dash"):
            crop, anchor = crop_and_anchor(cel, [170, 580], .25, pose)
            self.assertEqual(crop, (40, 30, 351, 541))
            self.assertEqual(anchor, [130, 550])
            self.assertGreater(anchor[1], crop[3] - crop[1])
        with self.assertRaisesRegex(ValueError, "ground clearance"):
            crop_and_anchor(cel, [170, 580], .25, "idle")
        with self.assertRaisesRegex(ValueError, "original cell"):
            crop_and_anchor(cel, [170, 700], .25, "run")

    def test_optional_floor_may_trim_faint_gutter_but_not_real_painted_pixels(self):
        cel = Image.new("RGBA", (50, 70))
        pen = ImageDraw.Draw(cel)
        pen.rectangle((10, 10, 40, 60), fill=(55, 67, 80, 255))
        cel.putpixel((10, 0), (55, 67, 80, 8))
        with self.assertRaisesRegex(ValueError, "source margin"):
            crop_and_anchor(cel, [20, 55], .25, "hurt")
        self.assertEqual(crop_and_anchor(cel, [20, 55], .25, "hurt", 8),
                         ((10, 10, 41, 61), [10, 45]))
        cel.putpixel((10, 0), (55, 67, 80, 9))
        with self.assertRaisesRegex(ValueError, "source margin"):
            crop_and_anchor(cel, [20, 55], .25, "hurt", 8)
        with self.assertRaisesRegex(ValueError, "alpha floor"):
            crop_and_anchor(cel, [20, 55], .25, "hurt", 9)

    def test_incomplete_nine_cel_run_cannot_create_a_runtime_candidate(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "out"
            with self.assertRaisesRegex(ValueError, "run requires 10 complete drawings"):
                pack({"heroId": "crimson-paladin", "pose": "run", "direction": 2,
                      "scale": .2, "frames": [{} for _ in range(9)]}, output, "does-not-run")
            self.assertFalse(output.exists())
