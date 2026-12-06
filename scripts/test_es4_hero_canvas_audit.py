from PIL import Image, ImageDraw
import unittest

from es4_hero_canvas_audit import audit_sheet


def sample():
    """Two intact, nonidentical transparent-source frames, no pixel resampling."""
    art = Image.new("RGBA", (96, 48))
    draw = ImageDraw.Draw(art)
    draw.rectangle((5, 4, 42, 42), fill=(60, 80, 95, 255))
    draw.rectangle((53, 4, 90, 42), fill=(60, 80, 95, 255))
    draw.point((60, 18), fill=(160, 180, 200, 255))
    return art


def audit(art):
    return audit_sheet(art, columns=2, rows=1, frame_count=2,
                       display_size=(12, 13), gutter=4, gutter_alpha_max=5)


class CanvasSheetAuditTest(unittest.TestCase):
    def test_accepts_intact_distinct_candidate_but_does_not_approve_visuals(self):
        result = audit(sample())
        assert result["status"] == "QA_PENDING"
        assert result["passesPixelChecks"] is True
        assert [frame["coreBounds"] for frame in result["frames"]] == [[5, 4, 43, 43]] * 2


    def test_rejects_edge_touch_and_bright_fog_even_outside_opaque_core(self):
        art = sample()
        art.putpixel((47, 25), (190, 170, 80, 79))
        result = audit(art)
        assert result["passesPixelChecks"] is False
        assert "gutter" in result["frames"][0]["blockers"]


    def test_ignores_invisible_rgb_when_checking_duplicate_frames(self):
        art = sample()
        art.putpixel((60, 18), (60, 80, 95, 255))
        art.putpixel((48, 0), (255, 0, 0, 0))
        result = audit(art)
        assert result["passesPixelChecks"] is False
        assert "duplicate" in result["frames"][1]["blockers"]


    def test_rejects_display_sizes_exceeding_measured_source_pixel_density(self):
        art = sample()
        art.paste((0, 0, 0, 0), (37, 0, 48, 48))
        assert "density" in audit(art)["frames"][0]["blockers"]


    def test_rejects_nonempty_reserved_cell_and_nonintegral_grid(self):
        art = sample()
        result = audit_sheet(art, columns=2, rows=1, frame_count=1,
                             display_size=(12, 13), gutter=4, gutter_alpha_max=5)
        assert result["sheetBlockers"] == ["unused cell 1 contains art"]
        with self.assertRaisesRegex(ValueError, "divide"):
            audit(Image.new("RGBA", (95, 48)))
