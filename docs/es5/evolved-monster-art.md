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
