# Dawnsteel Knight South death — authored candidate

Eight complete, unmirrored native cels lead from standing through a stumble,
kneeling, left-hand brace, and a non-graphic collapse. The original exposed
ash-blond face, silver/brass armor, navy cloak and right-hand sword follow the
South Battle design. No extra body layer, scene shadow or scripted effect is
encoded.

The reference is `src/assets/knight.webp` at the SHA-256 in the manifest and
the already-wired South idle pose. At the fixed 0.232 scale the standing cel
is approximately 134 CSS px tall, in line with the stock Knight's 134 CSS px
actor slot. Stance anchor x is fixed; y tracks the boots, then palm and
forearm contact rather than the sword tip. The closest blade tip may extend
forward in screen projection. The head descends across the fall, not by
resizing individual cels. The 1× review checked the nine contact transitions
(including the ordinary stance into the first cel and the final hold)
visually on a neutral backdrop; no in-game playback is claimed.

The two native 1254×1254 RGBA sheets are preserved unchanged under
`sources/`. `source-recipe.json` contains each crop and the measured contact
anchor. The four packed WebP pages are lossless and pixel-replay auditable.
This is `QA_PENDING`: not yet registered, and no desktop, portrait or
physical-device terminal evidence has been recorded for the candidate.
