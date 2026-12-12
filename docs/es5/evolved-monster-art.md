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

### Revised silhouettes

The legacy versus ES5 audit compared 80 distinct decoded faction cels to 164
existing frames, including ordinary combat and earlier faction poses. No
decoded, alpha-cropped cel was a direct match, but the shared costumes,
palettes and silhouettes were too similar for quick recognition in combat.
The replacement set gives each D2 role its own body and equipment from
movement through impact and grounded defeat:

| Identity | Visible distinction |
|---|---|
| Molten Bomber | Heavy kiln armor and an ember charge instead of an imp tail |
| Void Walker | Walking eclipse mask and split disk instead of a wispy hood |
| Frost Weaver | Crystalline crown, armored skirt, and ice spindle |
| Ragebreaker | Rust furnace hood and square maul instead of a halo and curved axe |
| Astral Artillery | Teal brass siege automaton instead of the purple crystal golem |
| Spellguard | Bronze tower helm and round jade ward shield |
| Phantom Hunter | Low reptilian outline with bird-bone mask and paired blades |
| Abyss Priest | Teal and ivory vestments with an amber void lantern |
| Night Sniper | Ivory crescent longbow and midnight-blue gear |
| Corruption Apostle | Upright censer cleric with copper crown and amber sac |

The `evolved-distinct` manifest pins the source sheet and each built body,
action atlas and portrait hash. Use `scripts/pack-es5-distinct-art.py` to reproduce
packing from the source sheets. Cutting uses transparent gaps or isolated shape
masks, with no upscaling. Each portrait is a lossless exact decode of the first
newly packed combat cel. The six living cels and two action cels retain the
same renderer phase order and 3× tile sizes; combat rules, spawn timings,
projectile mechanics, and warning geometry are unchanged. Original forms,
chapter bosses and the existing dedicated skill badges are not replaced.

Use `scripts/es5-evolved-motion-browser.mjs` against a localhost ES5 DEV launch
to verify that the real Canvas renderer selects each of the eight new cels and
matches its Bestiary portrait. This is a controlled state-coverage test, not an
assertion that all eight states were encountered in an ordinary run.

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
