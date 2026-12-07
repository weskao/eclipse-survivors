import unittest

from PIL import Image

from es4_hero_canvas_anchor_guide import coordinate_guide, load_marks


class AnchorGuideTests(unittest.TestCase):
    def test_each_cell_appears_at_native_coordinates_without_rewriting_source(self):
        source = Image.new('RGBA', (256, 128))
        source.paste((216, 21, 43, 255), (142, 19, 154, 31))
        original = source.tobytes()
        preview = coordinate_guide(source, 2, 1, [1, 0], pitch=64)
        self.assertEqual(preview.size, (364, 186))
        self.assertEqual(preview.getpixel((42 + 17, 32 + 21)), (216, 21, 43, 255))
        self.assertNotEqual(preview.getpixel((42 + 182 + 17, 32 + 21)), (216, 21, 43, 255))
        self.assertEqual(source.tobytes(), original)

    def test_optional_measured_cross_uses_native_relative_foot_coordinates(self):
        source = Image.new('RGBA', (64, 64))
        preview = coordinate_guide(source, 1, 1, [0], {0: [25, 53]})
        self.assertEqual(preview.getpixel((42 + 25, 32 + 53)), (255, 200, 110, 255))
        self.assertEqual(source.getbbox(), None)
        with self.assertRaisesRegex(ValueError, 'in native cell coordinates'):
            coordinate_guide(source, 1, 1, [0], {0: [25, 65]})
        with self.assertRaisesRegex(ValueError, 'whole native cells'):
            coordinate_guide(source, 3, 1, [0])

    def test_multi_sheet_marks_are_not_misattributed_or_repeated(self):
        a = {'sheet': 0, 'cell': 2, 'anchor': [20, 52]}
        b = {'sheet': 1, 'cell': 2, 'anchor': [19, 51]}
        self.assertEqual(load_marks([a, b], 1, [2]), {2: [19, 51]})
        with self.assertRaisesRegex(ValueError, 'duplicate'):
            load_marks([a, b, b], 1, [2])
