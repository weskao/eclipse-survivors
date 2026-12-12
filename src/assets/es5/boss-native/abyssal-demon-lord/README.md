# Abyssal Demon Lord — legacy boss

This is the same canonical character as src/assets/boss.webp
(stag-horned obsidian armor, amber chest cracks, ragged maroon cape and
hooked poleaxe), not the separate Abyss Monarch. The original remains the
decode and compatibility fallback. A frontal three-quarter direction is
deliberate: this legacy actor never used eight directional body sheets,
and reflecting the flattened weapon would swap its hand.

Twelve individually authored transparent cels are cropped without
resampling into lossless WebP. The manifest pins source and packed hashes,
source crops, visible bounds, anchors and 1× display box. Distinct falling and
settled defeat cels stay grounded within the existing visual lifetime.
Movement alternates authored steps by actual displacement; windup,
strike and cast come from the original enemy brain, not another combat
timer. A dedicated recovery returns to the ready cell. Real hurt selects its own pose
without erasing the committed attack tell. Reduced Motion uses the same
high-density ready still.

A legacy spawn asks the current renderer to preload. At most two cels
decode together. Supporting browsers retain textures sized just above 3×
actual game size from the higher-density sources; older decoders use the
same original WebP. The source is never upscaled to meet the gate.
A later decode cannot replace the pose during an already-started death.
The encyclopedia shares the ready cel.

Ordinary ES5 campaign and rehearsals select the named or chapter
controllers. The historical legacy fallback is wired and exercised via
its actual spawn and AI in a controlled browser test; that is not a claim
that it spawns in a routine formal campaign. This is feature-branch
evidence, pending human art acceptance.
