"""Guard actual QA art scale across all eight facings, not the padded canvas."""

import json
from pathlib import Path
from statistics import median
import unittest

from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "docs/art-review/es4-hero-rig"
HEROES = {
    "shadowblade": 106, "knight": 127.5, "ranger": 134.5, "wizard": 141,
    "crimson-paladin": 127, "spirit-summoner": 133.5,
}


def read_meta(path):
    return json.loads(path.read_text(encoding="utf8"))


def alpha_extent(image, rect):
    x, y, width, height = rect
    bounds = image.crop((x, y, x + width, y + height)).point(
        lambda alpha: 255 if alpha >= 72 else 0
    ).getbbox()
    if not bounds:
        raise ValueError(f"empty painted crop {rect}")
    return bounds[1], bounds[3]


def bone_extent(image, bone):
    high, low = alpha_extent(image, bone["rect"])
    height = bone["rect"][3]
    vertical = bone.get("drawSize", [0, height])[1] / height
    top = bone["origin"][1]
    return top + vertical * high, top + vertical * low


def native_landmarks(path, clip):
    with Image.open(path.with_name(clip["asset"])) as image:
        alpha = image.getchannel("A")
    painted = [bone for bone in clip["bones"] if "rect" in bone]
    crowns = [bone for bone in painted if bone["role"] == "head"]
    # Shadowblade's rear 3/4 hood is painted into the body piece.
    if not crowns and clip["hero"] == "shadowblade" and clip["direction"] in (5, 7):
        crowns = [bone for bone in painted if bone["name"] == "body"]
    boots = [bone for bone in painted if bone["role"] == "foot"]
    if not boots:
        boots = [bone for bone in painted if bone["role"] == "shin" or bone["name"].endswith("-boot")]
    hat = min(bone_extent(alpha, bone)[0] for bone in crowns)
    sole = max(bone_extent(alpha, bone)[1] for bone in boots)
    vertical = clip["display"][1] / clip["reference"][1]
    return (sole - hat) * vertical, (sole - clip["anchor"][1]) * vertical


class HeroDirectionFit(unittest.TestCase):
    def test_native_body_scale_and_ground_contact_in_all_facings(self):
        for hero, stature in HEROES.items():
            with self.subTest(hero=hero):
                clips = {}
                for path in sorted((ROOT / hero).glob("*/manifest.json")) + [ROOT / hero / "manifest.json"]:
                    clip = read_meta(path)
                    self.assertNotIn(clip["direction"], clips)
                    clips[clip["direction"]] = native_landmarks(path, clip)
                self.assertEqual(set(clips), set(range(8)))
                heights = [height for height, _ in clips.values()]
                self.assertLessEqual(max(heights) - min(heights), 2.8, clips)
                self.assertLessEqual(abs(median(heights) - stature), 1.0, clips)
                for _, floor in clips.values():
                    self.assertLessEqual(abs(floor), 2.25, clips)

    def test_shadowblade_run_and_side_strike_fit_the_same_sprite_scale(self):
        folder = ROOT / "shadowblade"
        with Image.open(folder / "run-stage/shadowblade-run-stage.webp") as image:
            alpha = image.getchannel("A")
        tracks = read_meta(folder / "run-stage/stride.json")["tracks"]
        self.assertEqual(set(tracks), {"0", "1", "2", "3", "5", "6", "7"})
        for direction, frames in tracks.items():
            self.assertEqual(len(frames), 4)
            extents = [alpha_extent(alpha, frame["rect"]) for frame in frames]
            heights = [(bottom - top) / 3 for top, bottom in extents]
            # Agility keys intentionally crouch or tuck their knees; check
            # typical stature and sole registration without stretching them.
            self.assertAlmostEqual(median(heights), 105, delta=1.8, msg=direction)
            for (_, bottom), frame in zip(extents, frames):
                foot = frame["floor"] + (bottom - frame["anchor"][1]) / 3
                self.assertTrue(0 <= foot <= 4.5, (direction, foot))
        with Image.open(folder / "side-stage/shadowblade-side-stage.webp") as image:
            alpha = image.getchannel("A")
        frames = read_meta(folder / "side-stage/frames.json")["frames"]
        for index in (0, 1, 2, 3, 4, 5, 6, 7):
            top, bottom = alpha_extent(alpha, frames[index]["rect"])
            # Windup/extended cuts bend both knees, but must not shrink the
            # standing-sized body to a different sprite size.
            self.assertTrue(93 <= (bottom - top) / 3 <= 106, index)
        _, sole = alpha_extent(alpha, frames[7]["rect"])
        self.assertAlmostEqual(frames[7]["floor"] + (sole - frames[7]["anchor"][1]) / 3, 0, delta=1)


if __name__ == "__main__":
    unittest.main()
