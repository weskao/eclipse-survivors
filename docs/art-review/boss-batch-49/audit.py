import hashlib, json, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent

def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()

def main(root: Path = ROOT):
    manifest = json.loads((root / 'manifest.json').read_text(encoding='utf-8'))
    for item in manifest['files']:
        file = root / item['file']
        if not file.exists():
            raise FileNotFoundError(file)
        if sha256(file) != item['sha256']:
            raise ValueError(f"{file.name}: sha256 mismatch")
        im = Image.open(file)
        if im.mode != 'RGBA':
            raise ValueError(f"{file.name}: expected RGBA")
        alpha = im.getchannel('A').getextrema()
        if alpha[0] != 0 or alpha[1] < 200:
            raise ValueError(f"{file.name}: alpha range invalid {alpha}")
    print(f'PASS batch-49 reference audit ({len(manifest["files"])} files)')

if __name__ == '__main__':
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT)
