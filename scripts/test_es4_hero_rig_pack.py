"""CLI tests for the 3× hero review atlas authoring pipeline."""

import copy
import hashlib
import importlib.util
import json
from io import BytesIO
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from PIL import Image, ImageDraw

SCRIPT = Path(__file__).with_name("es4-hero-rig-pack.py")
REAL_CONVERTER = shutil.which("towebp") if shutil.which("cwebp") else None

SIMULATED = """#!{python}
from pathlib import Path
import sys
from PIL import Image
assert len(sys.argv) == 1, "unexpected towebp arguments"
assert sorted(f.name for f in Path.cwd().iterdir()) == ["hero-rig-atlas.png"], "unsafe staging"
source = Path("hero-rig-atlas.png")
with Image.open(source) as im:
    webp = im.copy()
if {corrupt}:
    webp.putalpha(255)
webp.save(source.with_suffix(".webp"), format="WEBP", quality=75)
if {delete}:
    source.unlink()
"""


class HeroRigPackerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.art = self.root / "rgba.png"
        sheet = Image.new("RGBA", (360, 640))
        draw = ImageDraw.Draw(sheet)
        draw.rectangle((10, 10, 344, 454), fill=(55, 33, 64, 198))
        draw.ellipse((14, 505, 106, 593), fill=(255, 160, 14, 117))
        sheet.save(self.art)
        self.art_bytes = self.art.read_bytes()
        self.spec = {
            "hero": "knight", "direction": "ne", "canonicalSource": "src/assets/knight.webp",
            "reference": [410, 520], "display": [108, 134], "anchor": [205, 503],
            "bones": [
                {"name": "arm", "parent": "body", "role": "weapon-arm", "pivot": [260, 105],
                 "image": "rgba.png", "crop": [10, 500, 110, 600], "origin": [280, 90],
                 "drawSize": [120, 125], "side": 1},
                {"name": "body", "parent": None, "role": "torso", "pivot": [205, 280],
                 "image": "rgba.png", "crop": [3, 5, 350, 460], "origin": [28, 45]},
                {"name": "contact", "parent": "body", "role": "foot", "pivot": [205, 503], "motion": 0},
            ],
        }

    def invoke(self, spec=None, out="out", *, delete=True, corrupt=False, real=False):
        spec_path = self.root / "spec.json"
        spec_path.write_text(json.dumps(self.spec if spec is None else spec), encoding="utf-8")
        env = os.environ.copy()
        if not real:
            bindir = self.root / "bin"
            bindir.mkdir(exist_ok=True)
            fake = bindir / "towebp"
            fake.write_text(SIMULATED.format(python=sys.executable, delete=delete, corrupt=corrupt), encoding="utf-8")
            fake.chmod(0o755)
            env["PATH"] = str(bindir) + os.pathsep + env.get("PATH", "")
        output = self.root / out
        result = subprocess.run([sys.executable, str(SCRIPT), str(spec_path), "--output-dir", str(output)],
                                env=env, text=True, capture_output=True, check=False)
        return result, output

    def check_output(self, result, output):
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual({p.name for p in output.iterdir()}, {"manifest.json", "hero-rig-atlas.webp"})
        manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual((manifest["hero"], manifest["direction"], manifest["approval"], manifest["native3x"]),
                         ("knight", 7, "QA_PENDING", True))
        self.assertEqual(manifest["poses"], ["idle"])
        self.assertEqual(manifest["provenance"]["authoredBodyBounds"], [35, 50, 396.4, 495])
        self.assertEqual(manifest["provenance"]["minimumNative3xReference"], [324, 402])
        atlas = (output / "hero-rig-atlas.webp").read_bytes()
        self.assertEqual(atlas[:4], b"RIFF")
        self.assertEqual(atlas[8:16], b"WEBPVP8X")
        self.assertEqual(manifest["integrity"]["webpSha256"], hashlib.sha256(atlas).hexdigest())
        self.assertEqual(manifest["integrity"]["webpBytes"], len(atlas))
        with Image.open(BytesIO(atlas)) as decoded, Image.open(self.art) as source:
            self.assertEqual(decoded.size, tuple(manifest["atlas"]))
            alpha = decoded.getchannel("A")
            self.assertEqual(manifest["integrity"]["decodedAlphaSha256"], hashlib.sha256(alpha.tobytes()).hexdigest())
            occupied = Image.new("1", decoded.size)
            for bone in manifest["bones"][:2]:
                x, y, w, h = bone["rect"]
                actual = alpha.crop((x, y, x+w, y+h))
                expected = source.crop(tuple(bone["sourceCrop"])).getchannel("A")
                self.assertEqual(actual.tobytes(), expected.tobytes())
                self.assertFalse(occupied.crop((x-4, y-4, x+w+4, y+h+4)).getbbox())
                occupied.paste(1, (x-4, y-4, x+w+4, y+h+4))
            self.assertEqual(alpha.getpixel((0, 0)), 0)
        self.assertEqual(self.art.read_bytes(), self.art_bytes)
        self.assertFalse(list(output.parent.glob(".es4-rig-pack-*")))
        arm = manifest["bones"][0]
        self.assertEqual(arm["parent"], 1)
        self.assertEqual(arm["authoredPixels"], [93, 89])
        self.assertEqual(arm["origin"], [284.8, 96.25])
        self.assertEqual(arm["drawSize"], [111.6, 111.25])
        self.assertNotIn("rect", manifest["bones"][2])

    def test_isolated_optional_png_deletion_and_determinism(self):
        first, a = self.invoke(out="a")
        second, b = self.invoke(out="b", delete=False)
        self.check_output(first, a)
        self.check_output(second, b)
        for name in ("manifest.json", "hero-rig-atlas.webp"):
            self.assertEqual((a / name).read_bytes(), (b / name).read_bytes())
        repeat, _ = self.invoke(out="a")
        self.assertNotEqual(repeat.returncode, 0)
        self.assertIn("output already exists", repeat.stderr)

    def test_reject_wrong_alpha_without_publishing(self):
        result, output = self.invoke(corrupt=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("does not preserve source alpha", result.stderr)
        self.assertFalse(output.exists())
        self.assertEqual(self.art.read_bytes(), self.art_bytes)

    def test_reject_promotion_undersampling_fake_canvas_and_bad_hierarchy(self):
        cases = [
            ("only writes QA_PENDING", lambda s: s.update(approval="APPROVED")),
            ("display must match", lambda s: s.update(display=[1, 1])),
            ("drawSize exceeds native 3×", lambda s: s["bones"][0].update(drawSize=[140, 120])),
            ("visible body is", lambda s: s["bones"][1].update(crop=[3, 5, 250, 350])),
            ("parent cycle", lambda s: s["bones"][1].update(parent="arm")),
            ("canonicalSource must be", lambda s: s.update(canonicalSource="src/assets/wizard.webp")),
        ]
        for expected, modify in cases:
            with self.subTest(expected=expected):
                spec = copy.deepcopy(self.spec)
                modify(spec)
                result, output = self.invoke(spec)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(expected, result.stderr)
                self.assertFalse(output.exists())

    def test_packs_mixed_aspect_native_fragments_within_review_budget(self):
        spec = importlib.util.spec_from_file_location("hero_rig_packer", SCRIPT)
        packer = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(packer)
        sizes = [(409, 442), (218, 431), (181, 439), (168, 297), (298, 371),
                 (120, 351), (283, 421), (297, 366), (183, 311), (304, 376), (145, 327)]
        fragments = {i: Image.new("RGBA", size, (120, 25, 80, 255)) for i, size in enumerate(sizes)}
        atlas, rects = packer.pack(fragments)
        again, same = packer.pack(fragments)
        self.assertEqual(rects, same)
        self.assertEqual(atlas.tobytes(), again.tobytes())
        self.assertLessEqual(max(atlas.size), packer.ATLAS_SIZE)
        self.assertLessEqual(atlas.width * atlas.height * 4, packer.MAX_RGBA_BYTES)
        self.assertEqual([tuple(rects[i][2:]) for i in fragments], sizes)

    def test_explicit_layout_preserves_trimmed_rects_and_alpha(self):
        self.spec["atlasLayout"] = {"body": [4, 4], "arm": [347, 4]}
        first, a = self.invoke(out="a", real=bool(REAL_CONVERTER))
        self.check_output(first, a)
        manifest = json.loads((a / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["atlas"], [444, 453])
        self.assertEqual(manifest["provenance"]["atlasLayout"], "explicit")
        self.assertEqual([bone.get("rect") for bone in manifest["bones"]],
                         [[347, 4, 93, 89], [4, 4, 335, 445], None])
        self.spec["atlasLayout"] = dict(reversed(list(self.spec["atlasLayout"].items())))
        repeat, b = self.invoke(out="b", real=bool(REAL_CONVERTER))
        self.check_output(repeat, b)
        for name in ("manifest.json", "hero-rig-atlas.webp"):
            self.assertEqual((a / name).read_bytes(), (b / name).read_bytes())

    def test_explicit_layout_rejects_invalid_names_offsets_and_gutters(self):
        cases = [
            ({"body": [4, 4]}, "exactly all painted bone names"),
            ({"body": [4, 4], "arm": [347, 4], "contact": [440, 4]}, "exactly all painted bone names"),
            (None, "exactly all painted bone names"),
            ({"body": [4, 4], "arm": [347.5, 4]}, "expected two valid coordinates"),
            ({"body": [4, 4], "arm": [347, True]}, "expected two valid coordinates"),
            ({"body": [3, 4], "arm": [347, 4]}, "4px perimeter gutter"),
            ({"body": [4, 4], "arm": [346, 4]}, "8px separation"),
            ({"body": [4, 4], "arm": [338, 4]}, "8px separation"),
            ({"body": [814, 4], "arm": [4, 4]}, "1152×1152 limit"),
            ({"body": [4, 704], "arm": [4, 4]}, "1152×1152 limit"),
            ({"body": [813, 703], "arm": [4, 4]}, "5 MiB decoded RGBA budget"),
        ]
        for layout, expected in cases:
            with self.subTest(layout=layout):
                self.spec["atlasLayout"] = layout
                result, output = self.invoke()
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(expected, result.stderr)
                self.assertFalse(output.exists())

    def test_records_bounded_pose_tracks_without_modifying_crops_or_procedural_motion(self):
        self.spec["poses"] = ["idle", "attack", "special"]
        keys = {"idle": [[0, 0], [.5, .04], [1, 0]], "attack": [[0, -.4], [.2, .5], [1, .1]],
                "special": [[0, .1], [1, -.1]]}
        self.spec["bones"][0].update(angles=keys, motion=.17)
        result, output = self.invoke()
        self.assertEqual(result.returncode, 0, result.stderr)
        manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["poses"], self.spec["poses"])
        self.assertEqual(manifest["bones"][0]["angles"], keys)
        self.assertEqual(manifest["bones"][0]["motion"], .17)
        self.assertEqual(manifest["bones"][0]["authoredPixels"], [93, 89])
        self.assertNotIn("angles", manifest["bones"][1])

    def test_allows_open_windup_and_hold_on_the_same_normalized_bounds(self):
        self.spec["poses"] = ["idle", "windup", "hold"]
        tracks = {"windup": [[0, 0], [.5, .2], [1, .4]], "hold": [[0, .4], [1, .5]]}
        self.spec["bones"][0]["angles"] = tracks
        result, output = self.invoke()
        self.assertEqual(result.returncode, 0, result.stderr)
        manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["bones"][0]["angles"], tracks)

    def test_rejects_invalid_pose_tracks_before_packing(self):
        self.spec["poses"] = ["idle", "attack", "windup", "hold", "victory"]
        cases = [
            (None, "angles must map declared poses"),
            ({"run": [[0, 0], [1, 0]]}, "pose is not declared"),
            ({"attack": [[0, 0]]}, "expected 2–16 keyframes"),
            ({"attack": [[i / 16, 0] for i in range(17)]}, "expected 2–16 keyframes"),
            ({"attack": [[0, 0], [0, .1], [1, 0]]}, "phases must increase strictly"),
            ({"attack": [[0, 0], [1.2, 0]]}, "phases must increase strictly"),
            ({"attack": [[.1, 0], [1, 0]]}, "phases must be 0 and 1"),
            ({"attack": [[0, 0], [1, True]]}, "expected two valid coordinates"),
            ({"attack": [[0, 0], [1, float('inf')]]}, "expected two valid coordinates"),
            ({"attack": [[0, 0], [1, 0, 0]]}, "expected two valid coordinates"),
            ({"attack": [[0, 0], [1, 1.6]]}, "radians must be within"),
            ({"idle": [[0, 0], [1, .3]]}, "looping track must end at its starting angle"),
            ({"victory": [[0, 0], [1, .1]]}, "looping track must end at its starting angle"),
            ({"windup": [[0, 0], [0, .3], [1, .2]]}, "phases must increase strictly"),
            ({"hold": [[0, .4], [.9, .5]]}, "phases must be 0 and 1"),
        ]
        for angles, expected in cases:
            with self.subTest(angles=angles):
                self.spec["bones"][0]["angles"] = angles
                result, output = self.invoke()
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(expected, result.stderr)
                self.assertFalse(output.exists())

    @unittest.skipUnless(REAL_CONVERTER, "requires actual project towebp and cwebp on PATH")
    def test_actual_polytool_cli_and_exact_roundtrip(self):
        result, output = self.invoke(real=True)
        self.check_output(result, output)


if __name__ == "__main__":
    unittest.main()
