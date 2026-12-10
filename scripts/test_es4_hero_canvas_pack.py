import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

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

    def test_four_cel_grid_keeps_exact_source_crops_anchors_and_order(self):
        cells = [(Image.new("RGBA", (300 + i, 460 - i), (80, i, 125, 151)),
                  [120, 450 - i], {"i": i}) for i in range(12)]
        pages, decoded = arrange(cells, compact_grid=True)
        self.assertEqual(len(pages), 3)
        self.assertEqual(decoded, sum(im.width * im.height * 4 for im, _ in pages))
        for pi, (page, frames) in enumerate(pages):
            for fi, frame in enumerate(frames):
                tile, anchor, provenance = cells[4 * pi + fi]
                x, y, w, h = frame["rect"]
                self.assertEqual(frame["anchor"], anchor)
                self.assertEqual(frame["provenance"], provenance)
                self.assertEqual(frame["page"], pi)
                self.assertEqual(page.crop((x, y, x+w, y+h)).tobytes(), tile.tobytes())
        with self.assertRaisesRegex(ValueError, "texture dimensions"):
            arrange([(Image.new("RGBA", (640, 460)), [10, 15], {})] * 4, compact_grid=True)

    def test_six_cel_pages_keep_every_crop_and_anchor_exact_without_relaxing_limits(self):
        tiles = [(Image.new("RGBA", (270 + i, 451 - i), (90, 40 + i, 70, 192)),
                  [121, 410 - i], {"original": i}) for i in range(12)]
        pages, decoded = arrange(tiles, compact_grid=True, compact_columns=3)
        self.assertEqual([len(frames) for _, frames in pages], [6, 6])
        self.assertEqual(decoded, sum(im.width * im.height * 4 for im, _ in pages))
        for page_index, (im, frames) in enumerate(pages):
            for local_index, frame in enumerate(frames):
                local, anchor, provenance = tiles[6 * page_index + local_index]
                x, y, w, h = frame["rect"]
                self.assertEqual(frame["page"], page_index)
                self.assertEqual(frame["anchor"], anchor)
                self.assertEqual(frame["provenance"], provenance)
                self.assertEqual(im.crop((x, y, x + w, y + h)).tobytes(), local.tobytes())
        with self.assertRaisesRegex(ValueError, "compact columns"):
            arrange(tiles, compact_columns=3)
        with self.assertRaisesRegex(ValueError, "compact columns"):
            arrange(tiles, compact_grid=True, compact_columns=4)
        with self.assertRaisesRegex(ValueError, "texture dimensions"):
            arrange([(Image.new("RGBA", (425, 400)), [10, 15], {})] * 6,
                    compact_grid=True, compact_columns=3)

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

    def source_receipt(self, root):
        sheet = Image.new("RGBA", (120, 30))
        frames = []
        for i in range(4):
            x = i * 30
            drawing = Image.new("RGBA", (20, 20), (40 + i * 20, 60, 80, 255))
            drawing.putpixel((7, 11), (183, 62, 35, 0))
            sheet.paste(drawing, (x + 5, 5))
            frames.append({"anchor": [15, 24], "rect": [x, 0, 30, 30], "source": 0})
        source = root / "source.png"
        sheet.save(source)
        sha = hashlib.sha256(source.read_bytes()).hexdigest()
        return {"heroId": "ranger", "pose": "hurt", "direction": 5, "scale": .24,
                "referenceSha256": sha, "sources": [{"file": str(source), "sha256": sha}], "frames": frames}, sheet

    def test_pillow_fallback_keeps_invisible_rgb_and_exact_rgba_when_cwebp_is_missing(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            spec, source = self.source_receipt(root)
            target = root / "new"
            with patch.dict('os.environ', {'PATH': ''}):
                pack(spec, target, None)
            m = json.loads((target / "manifest.json").read_text())
            self.assertEqual(len(m["pages"]), 2)
            for i, entry in enumerate(m["frames"]):
                x, y, w, h = entry["rect"]
                with Image.open(target / m["pages"][entry["page"]]["file"]) as page:
                    crop = page.convert("RGBA").crop((x, y, x + w, y + h))
                self.assertEqual(crop.tobytes(), source.crop((30*i+5, 5, 30*i+25, 25)).tobytes())
                self.assertEqual(crop.getpixel((7, 11)), (183, 62, 35, 0))

    def test_loss_of_transparent_rgb_rejects_fallback_and_leaves_no_candidate(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            spec, _ = self.source_receipt(root)
            target = root / "new"
            save = Image.Image.save

            def bad_exact(self, *args, **kwargs):
                if kwargs.get('format') == 'WEBP':
                    kwargs['exact'] = False
                return save(self, *args, **kwargs)

            with patch.dict('os.environ', {'PATH': ''}), patch.object(Image.Image, "save", bad_exact):
                with self.assertRaisesRegex(ValueError, "decoded page differs"):
                    pack(spec, target, None)
            self.assertFalse(target.exists())

    def test_incomplete_nine_cel_run_cannot_create_a_runtime_candidate(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "out"
            with self.assertRaisesRegex(ValueError, "run requires 10 complete drawings"):
                pack({"heroId": "crimson-paladin", "pose": "run", "direction": 2,
                      "scale": .2, "frames": [{} for _ in range(9)]}, output, "does-not-run")
            self.assertFalse(output.exists())


class TestExplicitRunPageLayout(unittest.TestCase):
    def test_explicit_unrotated_page_pairs_keep_rgba_and_local_anchors(self):
        tiles = [(Image.new('RGBA', (30+i, 42-i), (16,i,80,111)), [10+i,22], {'index':i})
                 for i in range(4)]
        layout = [{'frames':[0,3],'axis':'vertical'}, {'frames':[1,2],'axis':'horizontal'}]
        sheets, bytes_used = arrange(tiles, 2, layout=layout)
        self.assertEqual(bytes_used, sum(page.width*page.height*4 for page, _ in sheets))
        for spec, (page, frames) in zip(layout, sheets):
            for i, frame in zip(spec['frames'], frames):
                x,y,w,h = frame['rect']
                native, anchor, provenance = tiles[i]
                self.assertEqual((w,h), native.size)
                self.assertEqual(frame['anchor'], anchor)
                self.assertEqual(frame['provenance'], provenance)
                self.assertEqual(page.crop((x,y,x+w,y+h)).tobytes(), native.tobytes())
        self.assertEqual([f['rect'][0] for f in sheets[0][1]], [2,2])
        with self.assertRaisesRegex(ValueError, 'each frame exactly once'):
            arrange(tiles, 2, layout=[{'frames':[0,0],'axis':'vertical'},{'frames':[1,2],'axis':'horizontal'}])
