import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.request import urlopen
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("brand", ROOT / "scripts/export-brand-assets.py")
brand = importlib.util.module_from_spec(spec)
spec.loader.exec_module(brand)

class BrandAssetTests(unittest.TestCase):
    def test_loads_actual_game_art_from_src_assets(self):
        images = brand.get_game_images()
        expected = {"knight", "ranger", "wizard", "slime", "bat", "goblin",
                    "golem", "boss", "ground", "courtyard"}
        self.assertTrue(expected | {"shadowblade", "spirit-summoner", "crimson-paladin", "celestial-rift"} <= set(images))
        self.assertEqual(images["knight"].mode, "RGBA")
        self.assertGreater(images["knight"].size[0], 300)

    def test_missing_art_raises_clear_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaisesRegex(ValueError, "Missing real in-game sprites"):
                brand.get_game_images(Path(tmp))

    def test_serve_dir_serves_files_over_http_then_shuts_down(self):
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / "index.html").write_text("<p>hi</p>")
            servers = []
            real = brand.ThreadingHTTPServer
            def capture(*args, **kwargs):
                servers.append(real(*args, **kwargs))
                return servers[-1]
            with patch.object(brand, "ThreadingHTTPServer", capture):
                with brand.serve_dir(Path(tmp)) as base:
                    self.assertTrue(base.startswith("http://127.0.0.1:"))
                    with urlopen(base + "/index.html", timeout=5) as response:
                        self.assertEqual(response.read(), b"<p>hi</p>")
            # Check the socket itself, not the port: the OS may hand the freed port to someone else.
            self.assertEqual(servers[0].socket.fileno(), -1)

    def test_capture_requires_built_dist(self):
        with tempfile.TemporaryDirectory() as tmp:
            with patch.object(brand, "DIST", Path(tmp) / "dist"):
                with self.assertRaisesRegex(FileNotFoundError, "pnpm build"):
                    brand.capture_game(None, Path(tmp) / "shot.png")

    def test_social_cover_displays_all_six_playable_classes(self):
        """The promotional cover must include all six existing playable heroes."""
        heroes = {
            key: Image.new("RGBA", (240, 320), color)
            for key, color in (
                ("knight", "#3765a1"), ("ranger", "#357c62"), ("wizard", "#8165b1"),
                ("shadowblade", "#39224d"), ("spirit-summoner", "#8baae2"), ("crimson-paladin", "#b34a40"),
                ("celestial-rift", "#39244f")
            )
        }
        with tempfile.TemporaryDirectory() as tmp:
            screenshot = Path(tmp) / "gameplay.png"
            Image.new("RGB", (1280, 800), "#273944").save(screenshot)
            with patch.object(brand, "add_sprite", wraps=brand.add_sprite) as drawn:
                cover = brand.social_cover(heroes, screenshot)
            self.assertEqual(cover.size, (1200, 630))
            self.assertEqual(
                {id(call.args[1]) for call in drawn.call_args_list},
                {id(heroes[key]) for key in ("knight", "ranger", "wizard", "shadowblade", "spirit-summoner", "crimson-paladin")},
            )
            self.assertEqual(len(drawn.call_args_list), 6)
            for call in drawn.call_args_list:
                x, y, w, h = call.args[2]
                self.assertGreater(w, 150)
                self.assertGreater(h, 250)
                self.assertGreaterEqual(x, 0)
                self.assertGreaterEqual(y, 0)
                self.assertLessEqual(x + w, 1200)
                self.assertLessEqual(y + h, 630)

    def test_install_icons_preserve_the_approved_master(self):
        """The exporter must never redraw or replace the approved app icon."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            master = root / "icon-512.png"
            master.write_bytes((ROOT / "assets/icon-512.png").read_bytes())
            original = master.read_bytes()
            brand.render_install_icons(root, master_path=master)
            self.assertEqual(master.read_bytes(), original)
            with Image.open(master) as source:
                self.assertEqual(source.size, (512, 512))
                self.assertEqual(source.mode, "RGB")
                for name, size in (("favicon-32.png", 32), ("apple-touch-icon.png", 180), ("icon-192.png", 192)):
                    with self.subTest(asset=name), Image.open(root / name) as output:
                        self.assertEqual(output.tobytes(), source.resize((size, size), brand.RESAMPLE).tobytes())
                with Image.open(root / "icon-maskable-512.png") as output:
                    self.assertEqual(output.size, (512, 512))
                    self.assertEqual(output.mode, "RGB")
                    # The central safe area contains the same approved artwork.
                    self.assertEqual(output.crop((128, 128, 384, 384)).tobytes(),
                                     source.resize((384, 384), brand.RESAMPLE).crop((64, 64, 320, 320)).tobytes())

    def test_outputs_branded_icons_and_social_preview_from_game_art(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            Image.new("RGB", (1280, 800), "#64763e").save(root / "live.png")
            brand.render_brand_images(root / "live.png", root)
            sizes = {"icon-192.png": (192, 192), "icon-512.png": (512, 512),
                     "apple-touch-icon.png": (180, 180), "og-cover.png": (1200, 630),
                     "icon-maskable-512.png": (512, 512), "favicon-32.png": (32, 32)}
            for name, size in sizes.items():
                with self.subTest(asset=name):
                    with Image.open(root / name) as picture:
                        self.assertEqual(picture.size, size)
                    self.assertGreater((root / name).stat().st_size, 500 if name == "favicon-32.png" else 5000)
                    self.assertEqual(picture.mode, "RGB")
                    if name == "og-cover.png":
                        self.assertLessEqual((root / name).stat().st_size, 950_000)

if __name__ == "__main__":
    unittest.main()
