import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from PIL import Image

from es4_hero_canvas_pack_audit import audit_pack


class CommittedPackAuditTests(unittest.TestCase):
    def fixture(self, root, repeat=False):
        folder = root / 'knight' / 'hurt-e'
        folder.mkdir(parents=True)
        page = Image.new('RGBA', (34, 10))
        frames = []
        for i in range(4):
            frame = Image.new('RGBA', (6, 6), (20 if repeat else i * 40, 80, 120, 255))
            x, y = 2 + 8 * i, 2
            page.paste(frame, (x, y))
            painted = hashlib.sha256(b'6x6:' + frame.tobytes()).hexdigest()
            frames.append({'page': 0, 'rect': [x, y, 6, 6], 'anchor': [3, 5],
                           'provenance': {'paintedSHA256': painted}})
        file = folder / 'page-0.webp'
        page.save(file, format='WEBP', lossless=True)
        manifest = {'version': 1, 'status': 'QA_PENDING', 'heroId': 'knight', 'pose': 'hurt',
                    'direction': 0, 'scale': .25, 'pageGutter': 2, 'decodedRGBABytes': 34 * 10 * 4,
                    'canonicalBattleArtSHA256': 'a' * 64, 'frames': frames,
                    'pages': [{'file': file.name, 'width': 34, 'height': 10,
                               'sha256': hashlib.sha256(file.read_bytes()).hexdigest()}]}
        path = folder / 'manifest.json'
        path.write_text(json.dumps(manifest))
        return path, manifest

    def stock_fixture(self, root):
        path, manifest = self.fixture(root)
        relative = Path('src/assets/example-stock.png')
        source = root / relative
        source.parent.mkdir(parents=True)
        with Image.open(path.parent / 'page-0.webp') as page:
            page.save(source)
        digest = hashlib.sha256(source.read_bytes()).hexdigest()
        manifest['canonicalBattleArtSHA256'] = digest
        recipe = {k: manifest[k] for k in ('heroId', 'pose', 'direction', 'scale', 'pageGutter')}
        recipe.update(referenceSha256=digest, sources=[{'file': relative.as_posix(), 'sha256': digest}], frames=[])
        for frame in manifest['frames']:
            frame['provenance'].update(sourceFile=source.name, sourceSHA256=digest, sourceCell=frame['rect'],
                                       sourceCrop=frame['rect'])
            recipe['frames'].append({'source': 0, 'rect': frame['rect'], 'anchor': frame['anchor']})
        recipe_path = path.with_name('source-cels.json')
        recipe_path.write_text(json.dumps(recipe))
        path.write_text(json.dumps(manifest))
        return path, manifest, recipe_path, recipe, source

    def test_verified_stock_recipe_reproduces_native_pixels_and_anchors(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            path, _, _, _, _ = self.stock_fixture(root)
            self.assertEqual(audit_pack(path, root), ('knight', 'hurt', 'e'))

    def test_stock_import_cannot_relabel_or_shift_original_cels(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            path, _, recipe_path, recipe, _ = self.stock_fixture(root)
            recipe['frames'][2]['anchor'][1] -= 1
            recipe_path.write_text(json.dumps(recipe))
            with self.assertRaisesRegex(ValueError, 'imported ground anchor differs'):
                audit_pack(path, root)
            recipe['frames'][2]['anchor'][1] += 1
            recipe['sources'][0]['file'] = 'src/assets/../../example-stock.png'
            recipe_path.write_text(json.dumps(recipe))
            with self.assertRaisesRegex(ValueError, 'outside stock image assets'):
                audit_pack(path, root)

    def test_new_source_digest_does_not_retroactively_approve_changed_art(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            path, manifest, recipe_path, recipe, source = self.stock_fixture(root)
            with Image.open(source) as old:
                im = old.convert('RGBA')
            im.putpixel((3, 3), (1, 2, 3, 255))
            im.save(source)
            with self.assertRaisesRegex(ValueError, 'stock SHA-256 mismatch'):
                audit_pack(path, root)
            digest = hashlib.sha256(source.read_bytes()).hexdigest()
            recipe['sources'][0]['sha256'] = recipe['referenceSha256'] = manifest['canonicalBattleArtSHA256'] = digest
            for frame in manifest['frames']:
                frame['provenance']['sourceSHA256'] = digest
            recipe_path.write_text(json.dumps(recipe))
            path.write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError, 'imported crop changes original visible pixels'):
                audit_pack(path, root)

    def test_real_webp_hashes_rectangles_and_native_frame_pixels(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, _ = self.fixture(Path(tmp))
            self.assertEqual(audit_pack(path), ('knight', 'hurt', 'e'))

    def test_repeated_body_pixels_do_not_count_as_four_cels(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, _ = self.fixture(Path(tmp), repeat=True)
            with self.assertRaisesRegex(ValueError, 'repeated body pixels'):
                audit_pack(path)

    def test_crop_margins_and_decoded_budget_are_enforced(self):
        edits = [
            (lambda m: m['frames'][1]['rect'].__setitem__(0, 9), 'overlapping crops'),
            (lambda m: m.__setitem__('decodedRGBABytes', 0), 'decoded memory'),
            (lambda m: m['pages'][0].__setitem__('sha256', 'f' * 64), 'SHA-256 mismatch'),
        ]
        for edit, message in edits:
            with self.subTest(message=message), tempfile.TemporaryDirectory() as tmp:
                path, manifest = self.fixture(Path(tmp))
                edit(manifest)
                path.write_text(json.dumps(manifest))
                with self.assertRaisesRegex(ValueError, message):
                    audit_pack(path)

    def test_recomputed_hash_cannot_hide_alpha_inside_a_gutter(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, manifest = self.fixture(Path(tmp))
            file = path.parent / 'page-0.webp'
            with Image.open(file) as image:
                page = image.convert('RGBA')
            page.putpixel((8, 5), (30, 40, 50, 220))
            page.save(file, format='WEBP', lossless=True)
            manifest['pages'][0]['sha256'] = hashlib.sha256(file.read_bytes()).hexdigest()
            path.write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError, 'outside body crops'):
                audit_pack(path)

    def test_malformed_top_level_data_is_not_a_manifest(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, _ = self.fixture(Path(tmp))
            path.write_text('[]')
            with self.assertRaisesRegex(ValueError, 'must be an object'):
                audit_pack(path)


if __name__ == '__main__':
    unittest.main()
