#!/usr/bin/env python3
"""Render the ES5 evolution ability marks at 3x. No base-enemy art is used."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import cairosvg
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / 'src/assets/es5/evolved-cues'
# Name, core palette, silhouette. Each silhouette reads without relying on hue.
MARKS = {
    'molten-bomber': ('#ff8a31', '<path d="M28 153C33 111 79 84 126 60C119 88 132 96 151 74C152 101 176 123 170 157C166 191 136 214 101 212C68 210 33 193 28 153Z"/><path d="M77 157L104 125L115 153L152 150L118 169L132 201L96 176L68 195Z" fill="url(#metal)"/>'),
    'void-walker': ('#875ef3', '<path d="M185 63C94 21 22 92 58 167C87 224 143 212 183 178C107 195 82 149 99 114C112 87 149 77 185 63Z"/><path d="M76 91L160 113L211 147L158 140Z" fill="url(#metal)"/>'),
    'frost-weaver': ('#60dfff', '<path d="M120 35L137 82L189 70L165 115L203 155L151 159L120 207L90 159L37 155L76 115L52 70L103 82Z"/><path d="M120 52V187M58 83L181 152M181 83L58 152" fill="none" stroke="#ecfeff" stroke-width="6"/>'),
    'ragebreaker': ('#f74b43', '<path d="M147 32L168 46L120 225L100 211Z"/><path d="M137 61C97 57 78 37 66 29C47 56 54 103 77 128L132 104L152 110L195 128C204 103 206 79 196 61C179 72 152 79 137 61Z" fill="url(#metal)"/><path d="M70 145L42 173L80 163L41 206L95 188" fill="none" stroke="#ffce99" stroke-width="6"/>'),
    'astral-artillery': ('#bb77ff', '<path d="M120 28L171 104L120 169L69 104Z"/><path d="M41 166L89 129L120 174L151 129L199 166L120 208Z"/><path d="M120 30L121 169M70 104H170M36 167H204" fill="none" stroke="#f6dcff" stroke-width="5"/>'),
    'spellguard': ('#72aaff', '<path d="M120 35L187 64L180 143Q166 185 120 209Q72 185 60 143L52 64Z"/><path d="M120 62L160 82L155 137Q145 160 120 180Q95 160 85 137L80 82Z" fill="url(#metal)"/><path d="M120 82L139 116L120 151L101 116Z" fill="#d7f4ff"/>'),
    'phantom-hunter': ('#ce8af8', '<path d="M47 190L66 179L93 120Q113 72 181 39Q166 100 120 131L78 192L62 206Z"/><path d="M194 192L175 180L147 118Q123 72 54 44Q72 103 119 132L162 192L177 207Z" fill="url(#metal)"/>'),
    'abyss-priest': ('#d481ff', '<path d="M120 35L147 74L190 67L169 110L190 153L147 147L120 199L93 147L50 153L71 110L50 67L93 74Z"/><circle cx="120" cy="112" r="28" fill="url(#metal)"/><path d="M120 83L136 113L120 142L104 113Z" fill="#f9ddff"/>'),
    'night-sniper': ('#ae7bfc', '<path d="M55 70Q222 120 55 172Q158 118 55 70Z"/><path d="M50 70Q75 119 50 173M33 119H175" fill="none" stroke="#e6d5ff" stroke-width="6"/><path d="M163 96L207 119L163 143L170 120Z" fill="url(#metal)"/>'),
    'corruption-apostle': ('#a6d154', '<path d="M120 36Q143 82 165 112Q188 143 159 174Q130 201 101 185Q66 164 78 133Q93 99 120 36Z"/><circle cx="164" cy="80" r="17"/><circle cx="76" cy="96" r="12"/><path d="M81 188Q60 203 34 183M145 187Q182 188 203 155" fill="none" stroke-width="6" stroke="#cfeb81"/>'),
}
OUT.mkdir(parents=True, exist_ok=True)
entries = {}
for id, (color, mark) in MARKS.items():
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
      <defs><linearGradient id="body" x1="0%" y1="0%" x2="85%" y2="100%"><stop stop-color="#fff5e2"/><stop offset=".45" stop-color="{color}"/><stop offset="1" stop-color="#211936"/></linearGradient>
      <linearGradient id="metal" x1="0%" y1="0%" x2="100%" y2="90%"><stop stop-color="#fbf0da"/><stop offset=".55" stop-color="{color}"/><stop offset="1" stop-color="#45213f"/></linearGradient></defs>
      <path d="M120 19L185 46L219 120L187 185L120 220L51 185L21 120L53 46Z" fill="#14101f" stroke="#06040c" stroke-width="10"/>
      <path d="M120 24L181 50L211 120L182 181L120 211L57 181L29 120L57 52Z" fill="none" stroke="{color}" stroke-width="4"/>
      <circle cx="120" cy="120" r="81" fill="none" stroke="{color}" stroke-opacity=".45" stroke-width="2"/>
      <g fill="url(#body)" stroke="#211220" stroke-width="3" stroke-linejoin="round">{mark}</g>
      </svg>'''
    raw = cairosvg.svg2png(bytestring=svg.encode())
    image = Image.open(BytesIO(raw)).convert('RGBA')
    path = OUT / f'{id}-ability@3x.webp'
    image.save(path, 'WEBP', lossless=True, method=6, exact=True)
    entries[id] = {'file': path.name, 'sha256': sha256(path.read_bytes()).hexdigest(), 'pixelSize': [240, 240]}
(OUT / 'manifest.json').write_text(json.dumps({'purpose':'ES5 Battle warning and monster encyclopedia skill mark','assets':entries}, indent=2)+'\n')
