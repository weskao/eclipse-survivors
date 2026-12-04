# Enemy runtime WebP migration

The 15 ordinary/faction attack releases and two generic hit fallbacks now use lossless WebP. The release registry feeds Battle release/zone rendering and the Monster Catalog fallback for retained legacy skill IDs. Contact fallback order, attack directions, timings, draw rectangles, opacity, culling and gameplay are unchanged. The six dedicated ES3 contact textures still have priority.

## Conversion and checks

The existing SVG artwork was rasterized directly from its original viewBox in Chromium Canvas, then encoded as exact lossless WebP. No source bitmap was enlarged. The conversion checked each decoded RGBA byte against the rasterized source before writing its manifest. The SHA-256 of the original vector and final WebP, dimensions and decoded alpha bounds/range are in:

- `src/assets/es2/production/skills/enemy-release/manifest.json`
- `src/assets/es2/production/skills/contact-fallback-webp.manifest.json`

Sizes cover at least 3× the current release/zone call-site rectangles. The Crystal Sentinel retains the original 3:1 intrinsic artwork ratio and its positive-X leading edge; its 1350 × 450 raster also covers an elite zone's height. Collision and warning bounds are not derived from the texture. Preloading remains once per application, not per enemy or render frame.

The pinned SVGs are retained as editable provenance only, not as in-scope runtime fallback. The six native contact images also cite the two original SVGs in their production asset manifest.

## Browser evidence

At the literal DEV Battle URL `/?es4HeroRigQa=1`, both Chromium 158 (1200 × 812) and WebKit 27.2 (390 × 844) decoded all 15 release textures with transparent pixels and visible artwork. Actual Battle canvas draw receipts with the QA panel closed included Dark Archer, Necromancer and Shadow Assassin on Chromium, and Bat Dive, Necromancer and Shadow Assassin on WebKit. These normal-encounter receipts are not a claim that all 15 attacks fired naturally in either short sample. The 17 migrated WebPs total 1,112,166 bytes on disk.

## Remaining SVG inventory under `src/assets/`

| Count | Scope and disposition |
| ---: | --- |
| 15 | `es2/production/skills/enemy-release/`: source-only originals for the 15 migrated attacks. |
| 2 | `es2/production/skills/hit-{contact,critical}.svg`: source-only originals for generic contact fallback WebPs; also provenance for native ES3 textures. |
| 4 | Shared enemy projectile registry: `enemy-hex` (ordinary/Faction and Abyss Monarch); `enemy-ember` (Faction, shared zones and Infernal Titan); `arcane-bolt` (Faction, player casting and Frost Sovereign); `spectral-arrow` (Faction and player weapons). Retained to leave excluded consumers untouched. Changing only an enemy mapping would require separate routing and duplicated asset residency; no second generic projectile preload cache is added here. |
| 7 | Other projectile vectors: `arcane-mine`, `bone-spear`, `gravity-core`, `holy-lance`, `ranger-arrow`, `ricochet-blade`, `shadow-dagger`. Player or Boss consumers only. |
| 7 | `es2/production/skills/boss-projectiles/`: excluded Boss-only source/fallback art. |
| 12 | `es2/production/skills/evolution-vfx/`: excluded player spell evolution effects. |
| 14 | Other `es2/production/skills/*.svg`: excluded player attacks, auras, beam, summons and Hero signature effects. |
| 2 | `ui/cursor-action.svg` and `ui/cursor-bronze.svg`: retained custom cursor vectors. Sprite decoding or CSS URL parsing does not prove a browser actually installs a native WebP cursor with the same hotspot at desktop device scale. Keep the existing 40px cursor artwork and (13,3)/(4,3) hotspots until native pointer parity is verified across engines. |

Counts include archival vectors and are not a deletion list. Embedded SVG interface icons are not raster texture dependencies.
