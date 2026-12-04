# Shadowblade running in DEV Battle

The eight es4HeroRigQa run facings use the original Canvas stride key art,
registered to the same approximately 105 CSS-pixel body stature as the native
Shadowblade and its action art. The seven source clips retain their own body,
weapons, perspective, cape and weight shifts. W deliberately uses the original
twin-dagger side run reflected, not the idle/twist of an articulated side pose.
The atlas has transparent gutters and the actor-space registration uses the
belt and opaque foot. Its four contact keys advance from the actual movement
phase, not an attack clock, and the renderer paints one body per frame.
Specials, dash, hit reactions, defeat and victory retain their own artwork and
priority. Plain Vite DEV and release builds do not use this review atlas.

Run python3 scripts/es4-shadowblade-run-pack.py from the project using Pillow
to reproduce the clips from the pinned Canvas source images. The stride.json
file records the source byte hashes, crops and actor-relative registration.
