import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageOps

from es4_hero_canvas_pack import pack
from es4_hero_canvas_pack_audit import audit_pack


class CommittedPackAuditTests(unittest.TestCase):
    def fixture(self, root, repeat=False, hero='knight', pose='hurt', direction='e', *, mirrors=False, reverse=False, tint=0):
        folder = root / hero / f'{pose}-{direction}'
        folder.mkdir(parents=True)
        count = {'hurt': 4, 'dash': 6, 'idle': 8}[pose]
        width = 2 + count * 8
        page = Image.new('RGBA', (width, 10))
        frames = []
        for i in range(count):
            src = count - 1 - i if reverse else i
            frame = Image.new('RGBA', (6, 6), (20 if repeat else src * 40, 80, 120, 255))
            frame.putpixel((1, 2), (18, 70 + (tint if src else 0), 190, 255))
            if mirrors:
                frame = ImageOps.mirror(frame)
            x, y = 2 + 8 * i, 2
            page.paste(frame, (x, y))
            painted = hashlib.sha256(b'6x6:' + frame.tobytes()).hexdigest()
            frames.append({'page': 0, 'rect': [x, y, 6, 6], 'anchor': [3, 5],
                           'provenance': {'paintedSHA256': painted}})
        file = folder / 'page-0.webp'
        page.save(file, format='WEBP', lossless=True)
        manifest = {'version': 1, 'status': 'QA_PENDING', 'heroId': hero, 'pose': pose,
                    'direction': ('e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne').index(direction),
                    'scale': .25, 'pageGutter': 2, 'decodedRGBABytes': width * 10 * 4,
                    'canonicalBattleArtSHA256': 'a' * 64, 'frames': frames,
                    'pages': [{'file': file.name, 'width': width, 'height': 10,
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

    def generated_fixture(self, root):
        folder = root / 'docs/art-review/es4-hero-canvas/knight/victory-s'
        staging = root / 'drawing.png'
        page = Image.new('RGBA', (80, 10))
        for i in range(8):
            page.paste((20 + 21 * i, 80, 120, 255), (i * 10 + 2, 2, i * 10 + 8, 8))
        page.save(staging)
        digest = hashlib.sha256(staging.read_bytes()).hexdigest()
        recipe = {'heroId': 'knight', 'pose': 'victory', 'direction': 2, 'scale': .25,
                  'referenceSha256': 'a' * 64, 'outerAlphaFloor': 8, 'pageGutter': 2,
                  'sources': [{'file': str(staging), 'sha256': digest}],
                  'frames': [{'source': 0, 'rect': [i * 10, 0, 10, 10], 'anchor': [5, 8]} for i in range(8)]}
        pack(recipe, folder)
        source = folder / 'sources' / staging.name
        source.parent.mkdir()
        staging.rename(source)
        recipe['sources'][0]['file'] = source.relative_to(root).as_posix()
        recipe_file = folder / 'source-recipe.json'
        recipe_file.write_text(json.dumps(recipe))
        return folder / 'manifest.json', recipe_file, recipe, source

    def test_generated_recipe_replays_native_geometry_and_rejects_a_shifted_anchor(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            path, recipe_file, recipe, _ = self.generated_fixture(root)
            self.assertEqual(audit_pack(path, root), ('knight', 'victory', 's'))
            recipe['frames'][3]['anchor'][0] -= 1
            recipe_file.write_text(json.dumps(recipe))
            with self.assertRaisesRegex(ValueError, 'authored ground anchor differs'):
                audit_pack(path, root)

    def test_generated_recipe_detects_lost_or_changed_original_bytes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            path, recipe_file, recipe, source = self.generated_fixture(root)
            with Image.open(source) as original:
                image = original.convert('RGBA')
            image.putpixel((3, 3), (12, 17, 24, 255))
            image.save(source)
            with self.assertRaisesRegex(ValueError, 'authored SHA-256 mismatch'):
                audit_pack(path, root)
            digest = hashlib.sha256(source.read_bytes()).hexdigest()
            recipe['sources'][0]['sha256'] = digest
            recipe_file.write_text(json.dumps(recipe))
            manifest = json.loads(path.read_text())
            for frame in manifest['frames']:
                frame['provenance']['sourceSHA256'] = digest
            path.write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError, 'authored crop changes original pixels'):
                audit_pack(path, root)
            source.unlink()
            with self.assertRaisesRegex(ValueError, 'missing pack-local authored PNG'):
                audit_pack(path, root)

    def test_generated_recipe_must_remain_beside_its_original_sheets(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            path, recipe_file, recipe, _ = self.generated_fixture(root)
            recipe['sources'][0]['file'] = 'src/assets/unrelated.png'
            recipe_file.write_text(json.dumps(recipe))
            with self.assertRaisesRegex(ValueError, 'outside pack-local authored sources'):
                audit_pack(path, root)
            recipe_file.unlink()
            with self.assertRaisesRegex(ValueError, 'missing authored source recipe'):
                audit_pack(path, root)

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

    def cosmetic(self, path, name):
        im = Image.new('RGBA', (20, 18))
        body = Image.new('RGBA', (9, 8), (75, 10, 70, 230))
        im.paste(body, (3, 3))
        file = path.parent / name
        im.save(file, format='WEBP', lossless=True)
        return {'file': name, 'width': 20, 'height': 18, 'scale': .25, 'offset': [4, -11],
                'sha256': hashlib.sha256(file.read_bytes()).hexdigest()}

    def test_northwest_summoner_is_body_only_even_with_an_empty_cosmetic_field(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, manifest = self.fixture(Path(tmp), hero='spirit-summoner', pose='dash', direction='nw')
            self.assertEqual(audit_pack(path), ('spirit-summoner', 'dash', 'nw'))
            manifest['cosmetics'] = []
            path.write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError, 'cosmetic field is not allowed'):
                audit_pack(path)
            manifest['cosmetics'] = [self.cosmetic(path, 'idle-fox.webp')]
            manifest['decodedRGBABytes'] += 20 * 18 * 4
            path.write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError, 'cosmetic field is not allowed'):
                audit_pack(path)

    def test_south_and_southeast_reactions_require_their_exact_familiar(self):
        for direction, pose, name, wrong in [('s', 'dash', 'idle-fox.webp', 'hurt-familiar.webp'),
                                             ('se', 'hurt', 'hurt-familiar.webp', 'idle-fox.webp')]:
            with self.subTest(direction=direction), tempfile.TemporaryDirectory() as tmp:
                path, manifest = self.fixture(Path(tmp), hero='spirit-summoner', pose=pose, direction=direction)
                with self.assertRaisesRegex(ValueError, 'exactly one companion'):
                    audit_pack(path)
                manifest['cosmetics'] = [self.cosmetic(path, wrong)]
                manifest['decodedRGBABytes'] += 20 * 18 * 4
                path.write_text(json.dumps(manifest))
                with self.assertRaisesRegex(ValueError, 'unrecognized cosmetic'):
                    audit_pack(path)
                manifest['cosmetics'] = [self.cosmetic(path, name)]
                path.write_text(json.dumps(manifest))
                self.assertEqual(audit_pack(path), ('spirit-summoner', pose, direction))
                manifest['cosmetics'][0]['offset'] = [0, 13]
                path.write_text(json.dumps(manifest))
                with self.assertRaisesRegex(ValueError, 'cosmetic ground offset'):
                    audit_pack(path)

    def test_wizard_idle_front_overlay_requires_an_in_bounds_socket_for_each_cel(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, manifest = self.fixture(Path(tmp), hero='wizard', pose='idle', direction='s')
            overlay = self.cosmetic(path, 'idle-staff-glint.webp')
            manifest['cosmetics'] = [overlay]
            manifest['decodedRGBABytes'] += 20 * 18 * 4
            path.write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError, 'cosmetic sockets'):
                audit_pack(path)
            overlay['sockets'] = [[3, 4]] * 8
            path.write_text(json.dumps(manifest))
            self.assertEqual(audit_pack(path), ('wizard', 'idle', 's'))
            overlay['sockets'][-1] = [7, 4]
            path.write_text(json.dumps(manifest))
            with self.assertRaisesRegex(ValueError, 'cosmetic sockets'):
                audit_pack(path)

    def run_archive(self, root, source_root=None):
        args = [sys.executable, str(Path(__file__).with_name("es4_hero_canvas_pack_audit.py")), str(root)]
        if source_root is not None:
            args += ['--source-root', str(source_root)]
        proc = subprocess.run(args,
                              capture_output=True, text=True, check=False)
        return proc.returncode, json.loads(proc.stdout)

    def test_archive_counts_verified_source_replays_separately_from_packed_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            archive = root / 'docs/art-review/es4-hero-canvas'
            _, _, _, original = self.generated_fixture(root)
            packed, _, _, _, _ = self.stock_fixture(archive)
            source = root / 'src/assets'
            source.parent.mkdir()
            (archive / 'src/assets').rename(source)
            self.fixture(archive, direction='w', tint=30)
            code, report = self.run_archive(archive, root)
            self.assertEqual(code, 0, report)
            self.assertEqual(report['validPacks'], 3)
            self.assertEqual(report['sourceReplay'], {
                'authored': ['knight/victory-s/manifest.json'],
                'stock': [packed.relative_to(archive).as_posix()],
                'packedOnly': 1,
            })

            original.write_bytes(b'different original')
            code, report = self.run_archive(archive, root)
            self.assertEqual(code, 1)
            self.assertEqual(report['validPacks'], 2)
            self.assertEqual(report['sourceReplay']['authored'], [])
            self.assertIn('authored SHA-256 mismatch', report['errors'][0]['error'])

    def test_archive_rejects_a_separate_manifest_with_the_same_complete_drawings(self):
        for flipped, reversed_order in [(False, False), (True, True)]:
            with self.subTest(flipped=flipped), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                a, _ = self.fixture(root)
                b, _ = self.fixture(root, direction='w', mirrors=flipped, reverse=reversed_order)
                self.assertEqual(audit_pack(a), ('knight', 'hurt', 'e'))
                self.assertEqual(audit_pack(b), ('knight', 'hurt', 'w'))
                code, report = self.run_archive(root)
                self.assertEqual(code, 1)
                self.assertEqual(report['validPacks'], 1)
                self.assertEqual(report['errors'][0]['manifest'], 'knight/hurt-w/manifest.json')
                self.assertIn('full visible sequence reuses knight/hurt-e/manifest.json', report['errors'][0]['error'])

    def test_archive_allows_an_individually_shared_transition_pose(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.fixture(root)
            self.fixture(root, direction='w', tint=30)
            code, report = self.run_archive(root)
            self.assertEqual(code, 0)
            self.assertEqual(report['validPacks'], 2)
            self.assertEqual(report['errors'], [])

    def test_malformed_top_level_data_is_not_a_manifest(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, _ = self.fixture(Path(tmp))
            path.write_text('[]')
            with self.assertRaisesRegex(ValueError, 'must be an object'):
                audit_pack(path)


if __name__ == '__main__':
    unittest.main()
