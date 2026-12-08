# Knight South victory · DEV candidate

Eight newly painted native cels: steady breathing, sword raised in a short salute,
then returned to its original hand and rest angle. The chosen front boot stays
on the same ground point; the sword tip is not used to measure body height.

The reference is original Knight art actually painted in ordinary Battle, not
another Canvas candidate. `visual-preflight.json` records the checked-out
revision, canonical asset hash, and independently measured stock draw bounds.
A single .229 drawing scale compares 131.7–136.1 CSS px from crown to sole
against 134 stock CSS px. No cell is resized during export.

The `sources/` directory contains the two full-sized alpha PNG sheets used for
packing, and `source-recipe.json` binds the chosen cells and their native foot
anchors. Sprite extraction kept the connected body and its existing edge pixels;
the four packed WebPs are decoded and checked pixel-for-pixel.

This asset is `QA_PENDING` and registered only for exact South in ordinary DEV.
Pixel and scale checks do not certify an ordinary Battle win or approve the art
for release. Other hero/facing results and production fallbacks are unchanged.
