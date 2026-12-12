# ES5 non-boss art integration

Scope: ten existing D2 evolved enemies, never chapter or legacy bosses.
Keep the six original movement, anticipation, attack, recovery and special
cels from each exact manifest in `batch-05` or `stage-05-review`.
Add a unique warning/skill mark, a separately decoded portrait from the exact
first Battle cel, and two newly drawn hit/grounded-defeat poses per identity.
No other creature is used as an evolved warning, standalone portrait or
additional action source. Original faction art and mechanics are unchanged.

| Identity | Dedicated ability mark | Added action art |
|---|---|---|
| Molten Bomber | Flame and blast | Recoil and crouched landing |
| Void Walker | Crescent and void slash | Spectral recoil and settled cloak |
| Frost Weaver | Snowflake | Icy recoil and collapsed shroud |
| Ragebreaker | Axe and slash | Stagger and axe-grounded defeat |
| Astral Artillery | Faceted crystal | Heavy stagger and braced collapse |
| Spellguard | Arcane kite shield | Shielded recoil and kneeling fall |
| Phantom Hunter | Crossed blades | Recoil and low hooded defeat |
| Abyss Priest | Orb sigil | Staff recoil and grounded robe |
| Night Sniper | Bow and arrow | Bow recoil and low kneel |
| Corruption Apostle | Toxic spore | Hunched recoil and settled spores |

The release check admits the exact bytes for the explicit local ES5 build
only. Their presence does not change the default public build, authorize
deployment, or alter the existing campaign unlock rules. The D2 route
remains the intended way to fight all ten and record them in the Bestiary.

Generated action sheets were inspected and cropped without upscaling; the
runtime uses their exact-size cells with the faction foot pivot. The
manifest records source sheet and output hashes, raw crop sizes, sprites and
bounds. Portraits are pixel-identical standalone crops. Decorative marks
do not replace the real attack warning geometry. The original attacker
poses are retained while winding up or releasing an attack; injury art
appears when it does not obscure those tells. Reduced Motion preserves
the static/suppressed path. Browser coverage and physical handset/art
acceptance are distinct; the action art does not carry over ES4 approvals.

## Bestiary identity review (2026-12-12)

The existing ten ES5 portraits were checked against the original manifest
and their own first Battle cells. They already depict ten distinct evolved
identities; generating replacements would unnecessarily diverge from their
in-game appearances. Original creatures still belong in the encyclopedia,
but are no longer mixed ahead of the ES5 variants in the ES5 edition or its
integrated developer launcher. The first collection is now **ES5 Evolved**,
followed by **Original Creatures** and **Bosses**, with independent counts.

`make dev` is the unlocked, read-only archive preview: it shows the ten
ES5 portraits without manufacturing defeats. `make preview-es5` is the
standalone edition: a fresh profile retains undiscovered silhouettes and
only records real settled discoveries. The collection caption explains the
D2 evolved-enemy route. Each discovered grid card and its dossier share the
same exact portrait; a reused portrait component cannot keep the prior
monster's image after its identity changes.

Regression evidence: three new cases failed before the change (two ES5
collection modes and evolved-to-original portrait reuse); all four focused
catalog/portrait/native-art suites pass (27 cases). Production browser and
responsive evidence are reported separately from physical-device acceptance.

`node scripts/es5-bestiary-browser.mjs` verifies both local servers (defaults:
standalone edition `http://127.0.0.1:4181/`, integrated preview
`http://127.0.0.1:5181/`; override `EDITION_URL` / `DEV_URL`). On Chromium it
verified ten locked entries on a fresh edition profile, all ten distinct
portraits and ability images in grid/dossiers in the unlocked preview and
an isolated discovered-edition fixture, plus 375 px layout with reachable
48 px category controls and no horizontal page overflow. The fixture is
solely a UI test, not a claim of ten naturally completed encounters.
