import json
import tempfile
import unittest
from hashlib import sha256
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

from es4_hero_canvas_sheet_recipe import grid_recipe


class SheetRecipeTests(unittest.TestCase):
    def inputs(self, root):
        sources = []
        for j in range(2):
            im = Image.new('RGBA', (120, 110))
            p = ImageDraw.Draw(im)
            for n in range(6):
                x, y = n % 3 * 40, n // 3 * 55
                p.rectangle((x + 5, y + 7, x + 32, y + 49 - n), fill=(40+n*10, 80, 100+j, 255))
            source = root / f'sheet-{j}.png'
            im.save(source)
            sources.append(source)
        order = [{'sheet': j, 'cell': n, 'anchor': [22, 51-n]}
                 for j,n in [(1,0),(1,1),(0,1),(0,2),(0,0),(1,2)]]
        return {'hero':'shadowblade','pose':'dash','direction':'nw','scale':.25,
                'baseline':{'heroId':'shadowblade','canonicalBattleArtSHA256':'c' * 64},
                'sources':sources,'columns':3,'rows':2,'order':order}

    def test_exact_grid_can_join_drawings_without_changing_original_sources(self):
        with tempfile.TemporaryDirectory() as tmp:
            params = self.inputs(Path(tmp))
            before = [sha256(f.read_bytes()).hexdigest() for f in params['sources']]
            result = grid_recipe(**params)
            self.assertEqual(result['direction'],5)
            self.assertEqual(result['referenceSha256'],'c' * 64)
            self.assertEqual([r['sha256'] for r in result['sources']],before)
            self.assertEqual(result['frames'][0],{'source':1,'rect':[0,0,40,55],'anchor':[22,51]})
            self.assertEqual(result['frames'][3]['rect'],[80,0,40,55])
            self.assertEqual(json.loads(json.dumps(result)),result)
            self.assertEqual([sha256(f.read_bytes()).hexdigest() for f in params['sources']],before)

    def test_rejects_unmeasured_anchor_duplicate_cell_and_wrong_character(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            mutations = [(lambda a: a['order'][0].pop('anchor'), 'measure a real ground anchor'),
                         (lambda a: a['order'].__setitem__(1,a['order'][0]), 'repeated source cell'),
                         (lambda a: a['baseline'].__setitem__('heroId','crimson-paladin'), 'original Battle reference'),
                         (lambda a: a.__setitem__('scale',.5), 'native 3×')]
            for apply,reason in mutations:
                with self.subTest(reason=reason), self.assertRaisesRegex(ValueError,reason):
                    inputs = self.inputs(root)
                    apply(inputs)
                    grid_recipe(**inputs)

    def test_real_edge_strokes_and_noninteger_cell_sizes_do_not_reach_encoder(self):
        with tempfile.TemporaryDirectory() as tmp:
            inputs = self.inputs(Path(tmp))
            source = inputs['sources'][1]
            with Image.open(source) as old:
                im = old.convert('RGBA')
            im.putpixel((0,20),(10,30,50,255))
            im.save(source)
            with self.assertRaisesRegex(ValueError,'drawing 1: painted content touches source margin'):
                grid_recipe(**inputs)
            inputs['columns'] = 7
            with self.assertRaisesRegex(ValueError,'whole-pixel native cells'):
                grid_recipe(**inputs)

    def test_rejects_shifted_and_mirrored_drawings_across_source_halves_before_packing(self):
        for mirrored in (False, True):
            with self.subTest(mirrored=mirrored), tempfile.TemporaryDirectory() as tmp:
                inputs = self.inputs(Path(tmp))
                first_sheet, other_sheet = inputs['sources'][1], inputs['sources'][0]
                # Add an asymmetric opaque mark with transparent neighboring pixels.
                with Image.open(first_sheet) as original:
                    first = original.convert('RGBA')
                first.putpixel((4, 17), (221, 105, 30, 255))
                first.save(first_sheet)
                body = first.crop((4, 7, 33, 50))
                if mirrored:
                    body = ImageOps.mirror(body)
                # Invisible RGB differences, sheet index and cell position must
                # not make the same body a new animation cel.
                edge = (28 if mirrored else 0, 0)
                self.assertEqual(body.getpixel(edge)[3], 0)
                body.putpixel(edge, (171, 16, 31, 0))
                with Image.open(other_sheet) as original:
                    other = original.convert('RGBA')
                other.paste(Image.new('RGBA', (40, 55)), (40, 0))
                other.paste(body, (48, 6))
                other.save(other_sheet)
                with self.assertRaisesRegex(ValueError, 'drawing 3: .*drawing 1'):
                    grid_recipe(**inputs)
