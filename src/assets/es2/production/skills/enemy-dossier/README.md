# Ordinary and Faction enemy skill illustrations

These illustrations describe the enemies' **current** attacks in the Monster
Dossier. They do not replace the battle actors, cast telegraphs, damage,
projectiles, or source portraits. Legacy attack stems are pounce (Slime), dive
(Bat), jab (Goblin), slam (Golem), and bolt (Warlock). The ten Faction artworks
use each enemy's stable ID. The Warlock drawing references the lavender-robed
living world art actually used by that enemy; it is not an existing Hero skill
icon. Its new artwork is a separate enemy illustration.

Three original 1536 × 1024 transparent RGBA action sheets were generated against
current canonical character/weapon artwork and action references; five
separate crops per sheet were extracted. The manifest records the original PNG
master hashes, exact crop coordinates and visible dimensions, in-repo reference
hashes, native size and delivered asset hashes. Crop bounds were reviewed to
leave neighboring actions outside each export. Each illustration is downsampled
without enlargement to a transparent 256 × 256 WebP, with at least 10 pixels of
outer clear margin. A 44 CSS-pixel skill image requires at least 132 authored
pixels per dimension at the 3× threshold. The native visible source crop, not
merely the 256-pixel delivery canvas, exceeds that threshold.

The static files were encoded from isolated temporary RGBA PNGs with Polytool
6.1.0 `towebp -c -q 94` (libwebp 1.5.0). Optional animation files use libwebp's
animated encoder because `towebp` only encodes still PNGs; the movement is
localized to the shot, beam, soul, or embers, not a new body pose or a flashing
full image. The static icon is the reduced-motion and failed-animation fallback.
No PNG staging files or preview reports are on the runtime import path.

Decoded files were checked for matching dimensions, transparent gutters,
nonempty opaque bodies, distinct content, complete animation frames, and
consistent 1×/native-size artwork. The assets total 650,476 bytes on disk, of
which 181,400 bytes are optional animation files. This batch remains **QA_PENDING for owner
visual acceptance**, not an approval of the world sprites or physical-device
performance. The dossier can consume these assets without a DEV switch.
