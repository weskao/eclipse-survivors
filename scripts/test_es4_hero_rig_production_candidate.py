"""Focused tests for no-resampling production-size hero atlas candidates."""
from copy import deepcopy
from importlib.util import module_from_spec, spec_from_file_location
from io import BytesIO
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from PIL import Image

SPEC = spec_from_file_location("production_candidate", Path(__file__).with_name(
    "es4-hero-rig-production-candidate.py"))
assert SPEC is not None and SPEC.loader is not None
CANDIDATE = module_from_spec(SPEC)
sys.modules[SPEC.name] = CANDIDATE
SPEC.loader.exec_module(CANDIDATE)


class ProductionCandidateTests(unittest.TestCase):
    def setUp(self):
        workspace = TemporaryDirectory()
        self.addCleanup(workspace.cleanup)
        self.root = Path(workspace.name)
        self.source = self.root / "source"
        self.source.mkdir()
        self.manifest = self.source / "manifest.json"
        self.asset = self.source / "hero-rig-atlas.webp"

    def write_source(self, size, crops, extras=()):
        atlas = Image.new("RGBA", size)
        bones = [{"name": "root", "pivot": [0, 0], "angles": {"run": [[0, 0], [1, 0]]}}]
        for i, (x, y, w, h, color) in enumerate(crops):
            atlas.paste(color, (x, y, x+w, y+h))
            # Even color data at zero alpha in the tile should remain exactly intact.
            atlas.putpixel((x, y), (147, 33, 99, 0))
            bones.append({"name": str(i), "parent": 0, "pivot": [i, i+2], "drawSize": [10, 20],
                          "rect": [x, y, w, h], "sourceCrop": [2, 4, w+2, h+4]})
        for point, color in extras:
            atlas.putpixel(point, color)
        buffer = BytesIO()
        atlas.save(buffer, "WEBP", lossless=True, exact=True)
        data = buffer.getvalue()
        self.asset.write_bytes(data)
        alpha = Image.open(BytesIO(data)).getchannel("A")
        manifest = {"hero": "knight", "direction": 3, "approval": "QA_PENDING", "native3x": True,
                    "asset": self.asset.name, "atlas": list(size), "bones": bones,
                    "provenance": {"gutter": 4, "atlasLayout": "explicit", "historical": "evidence"},
                    "integrity": {"webpBytes": len(data), "webpSha256": CANDIDATE.digest(data),
                                  "decodedAlphaSha256": CANDIDATE.digest(alpha.tobytes())}}
        self.manifest.write_text(json.dumps(manifest), encoding="utf-8")
        return manifest

    def test_repack_is_deterministic_exact_and_keeps_pose_metadata(self):
        original = self.write_source((1040, 64), [(4, 4, 31, 31, (190, 90, 10, 211)),
                                                   (80, 4, 31, 31, (190, 90, 10, 211)),
                                                   (128, 4, 31, 31, (30, 160, 230, 177))])
        original_data = self.asset.read_bytes()
        plan = CANDIDATE.audit(self.manifest)
        self.assertEqual(plan.report()["status"], "repack")
        self.assertEqual(plan.report()["distinctTiles"], 2)
        output = self.root / "out"
        result = CANDIDATE.materialize(plan, output)
        CANDIDATE.materialize(CANDIDATE.audit(self.manifest), self.root / "again")
        self.assertEqual((output / self.asset.name).read_bytes(), (self.root / "again" / self.asset.name).read_bytes())
        self.assertEqual((output / self.manifest.name).read_bytes(), (self.root / "again" / self.manifest.name).read_bytes())
        with Image.open(output / self.asset.name) as candidate, Image.open(self.asset) as old:
            self.assertLessEqual(max(candidate.size), 1024)
            self.assertEqual(result["integrity"]["decodedRgbaSha256"], CANDIDATE.digest(candidate.tobytes()))
            for before, after in zip(original["bones"], result["bones"]):
                unchanged = deepcopy(after)
                if "rect" in before:
                    self.assertEqual(old.crop(CANDIDATE.bounds(before["rect"])).tobytes(),
                                     candidate.crop(CANDIDATE.bounds(after["rect"])).tobytes())
                    unchanged["rect"] = before["rect"]
                self.assertEqual(unchanged, before)
        self.assertEqual(result["bones"][1]["rect"], result["bones"][2]["rect"])
        self.assertEqual(result["approval"], "QA_PENDING")
        self.assertEqual(result["provenance"]["atlasRepack"]["sourceIntegrity"], original["integrity"])
        self.assertEqual(result["provenance"]["historical"], "evidence")
        self.assertEqual(self.asset.read_bytes(), original_data)
        self.assertEqual(json.loads(self.manifest.read_text()), original)
        with self.assertRaisesRegex(ValueError, "already exists"):
            CANDIDATE.materialize(plan, output)

    def test_existing_texture_is_reused_without_reencoding_or_metadata_edits(self):
        original = self.write_source((64, 64), [(4, 4, 31, 31, (190, 90, 10, 211))])
        plan = CANDIDATE.audit(self.manifest)
        self.assertEqual(plan.status, "reuse")
        output = self.root / "out"
        self.assertEqual(CANDIDATE.materialize(plan, output), original)
        self.assertEqual((output / self.asset.name).read_bytes(), self.asset.read_bytes())

    def test_mathematical_area_failure_does_not_create_an_output(self):
        original = self.write_source((1030, 1030), [(4, 4, 505, 1021, (190, 90, 10, 211)),
                                                      (517, 4, 505, 1021, (30, 160, 230, 177))])
        plan = CANDIDATE.audit(self.manifest)
        self.assertEqual(plan.status, "area-blocked")
        self.assertGreater(plan.padded_area, CANDIDATE.LIMIT**2)
        self.assertLess(plan.bare_area, CANDIDATE.LIMIT**2)
        self.assertIsNone(plan.report()["proposedTwoPageAtlases"])
        with self.assertRaisesRegex(ValueError, "no proven single-atlas"):
            CANDIDATE.materialize(plan, self.root / "out")
        self.assertFalse((self.root / "out").exists())
        self.assertEqual(json.loads(self.manifest.read_text()), original)

    def test_reports_two_page_feasibility_without_enabling_page_outputs(self):
        self.write_source((1060, 1010), [(4, 4, 520, 1000, (190, 90, 10, 211)),
                                        (532, 4, 520, 1000, (30, 160, 230, 177))])
        plan = CANDIDATE.audit(self.manifest)
        report = plan.report()
        self.assertEqual(report["status"], "area-blocked")
        self.assertEqual(report["proposedTwoPageAtlases"], [[528, 1008], [528, 1008]])
        self.assertEqual(report["proposedTwoPageDecodedBytes"], 2 * 528 * 1008 * 4)
        with self.assertRaisesRegex(ValueError, "no proven single-atlas"):
            CANDIDATE.materialize(plan, self.root / "out")

    def test_explicit_two_page_stage_keeps_all_pixels_and_is_atomic(self):
        original = self.write_source((1060, 1010), [(4, 4, 520, 1000, (190, 90, 10, 211)),
                                                     (532, 4, 520, 1000, (30, 160, 230, 177))])
        plan = CANDIDATE.audit(self.manifest)
        output = self.root / "out"
        real_encode = CANDIDATE.encode_page
        calls = []
        def fail_second(*args):
            calls.append(args)
            if len(calls) == 2:
                raise ValueError("second page validation failed")
            return real_encode(*args)
        with patch.object(CANDIDATE, "encode_page", side_effect=fail_second):
            with self.assertRaisesRegex(ValueError, "second page validation failed"):
                CANDIDATE.materialize(plan, output, allow_two_pages=True)
        self.assertFalse(output.exists())
        self.assertEqual(len(calls), 2)

        result = CANDIDATE.materialize(plan, output, allow_two_pages=True)
        self.assertEqual(set(p.name for p in output.iterdir()),
                         {"manifest.json", "hero-rig-atlas.webp", "hero-rig-atlas-p2.webp"})
        self.assertEqual(result["approval"], "QA_PENDING")
        self.assertEqual(result["provenance"]["atlasRepack"]["sourceIntegrity"], original["integrity"])
        self.assertEqual(result["provenance"]["historical"], "evidence")
        self.assertEqual(result["bones"][0], original["bones"][0])
        secondary, = result["additionalAtlases"]
        self.assertEqual(secondary["asset"], "hero-rig-atlas-p2.webp")
        page_metadata = (result, secondary)
        self.assertEqual({bone["atlasPage"] for bone in result["bones"][1:]}, {0, 1})
        with Image.open(self.asset) as old:
            for before, after in zip(original["bones"][1:], result["bones"][1:]):
                page = page_metadata[after["atlasPage"]]
                data = (output / page["asset"]).read_bytes()
                self.assertEqual(CANDIDATE.digest(data), page["integrity"]["webpSha256"])
                with Image.open(BytesIO(data)) as image:
                    self.assertEqual(list(image.size), page["atlas"])
                    self.assertEqual(CANDIDATE.digest(image.tobytes()), page["integrity"]["decodedRgbaSha256"])
                    self.assertEqual(old.crop(CANDIDATE.bounds(before["rect"])).tobytes(),
                                     image.crop(CANDIDATE.bounds(after["rect"])).tobytes())
                unchanged = {**after, "rect": before["rect"]}
                unchanged.pop("atlasPage")
                self.assertEqual(unchanged, before)

    def test_rejects_source_hash_mismatch_and_visible_neighbor_pixels(self):
        crop = (4, 4, 31, 31, (190, 90, 10, 211))
        self.write_source((64, 64), [crop])
        with self.asset.open("ab") as output:
            output.write(b"changed")
        with self.assertRaisesRegex(ValueError, "SHA-256 mismatch"):
            CANDIDATE.audit(self.manifest)
        self.write_source((64, 64), [crop], [((35, 5), (30, 160, 230, 1))])
        with self.assertRaisesRegex(ValueError, "visible neighboring pixels"):
            CANDIDATE.audit(self.manifest)


if __name__ == "__main__":
    unittest.main()
