import unittest

from PIL import Image

from es4_hero_canvas_pack import arrange, GUTTER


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

    def test_refuses_one_oversized_page_and_individually_valid_but_unbounded_set(self):
        with self.assertRaisesRegex(ValueError, "texture dimensions"):
            arrange([(Image.new("RGBA", (640, 400)), [10, 15], {})] * 2)
        with self.assertRaisesRegex(ValueError, "12 MiB"):
            arrange([(Image.new("RGBA", (620, 870)), [10, 15], {})] * 8)
