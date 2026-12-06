import unittest

from PIL import Image

from es4_hero_canvas_scale_preview import frame_crop, pick, scale_board


class BattleScalePreviewTests(unittest.TestCase):
    def test_different_native_densities_use_one_css_position_and_do_not_fit_panel(self):
        # Both crops represent the same physical actor size. Inputs stay intact.
        a = Image.new('RGBA', (120, 180), (190, 21, 30, 255))
        b = Image.new('RGBA', (150, 225), (34, 131, 48, 255))
        board = scale_board([(a, [60, 180], .25, 'Original'), (b, [75, 225], .2, 'Candidate')], columns=2)
        self.assertEqual(board.width, 380)
        common_x, ground = 95, 153
        for panel, color in [(0, (190,21,30,255)), (190,(34,131,48,255))]:
            self.assertEqual(board.getpixel((panel+common_x, ground-44)),color)
            self.assertNotEqual(board.getpixel((panel+common_x,ground-46)),color)
            self.assertEqual(board.getpixel((panel+common_x, ground-1)),color)
            self.assertEqual(board.getpixel((panel+common_x, ground+2)),(243,194,103,255))
        self.assertEqual(a.size, (120,180))
        self.assertEqual(b.size, (150,225))

    def test_preview_refuses_to_normalize_an_overlarge_scale(self):
        with self.assertRaisesRegex(ValueError,'exceeds native density'):
            scale_board([(Image.new('RGBA',(40,50)),[20,50],.5,'overlarge')])

    def test_reference_and_candidate_crops_must_not_pad_missing_pixels(self):
        page = Image.new('RGBA', (50, 50))
        self.assertEqual(frame_crop(page, [1, 2, 48, 48], 'reference crop').size, (48, 48))
        for rect in ([1, 2, 48, 49], [-1, 2, 48, 48], [1, 2, 48.0, 48]):
            with self.assertRaisesRegex(ValueError, 'leaves its source sheet'):
                frame_crop(page, rect, 'reference crop')
        with self.assertRaisesRegex(ValueError, 'invalid source page'):
            pick([page], -1, 'source page')
