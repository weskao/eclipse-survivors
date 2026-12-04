# Enemy source-density and death-art census (2026-12-03)

This census measures decoded source assets at the actual Canvas destination
rectangles used by the current branch, not the older smaller sizes inherited by
the ES2 manifest. The 1× reference sheets show a canonical first living frame
and all four death cells on a neutral background. They are a still-art audit,
not a replacement for actual Battle Scene validation, visual approval or
physical-device testing.

| Enemy | Living draw (px) | Current source cell (px) | 3× target (px) | Death source / draw (px) |
| --- | ---: | ---: | ---: | ---: |
| Slime | 87 × 75 | 340 × 350 | 261 × 225 | 420 / 75 |
| Bat | 114 × 92 | 340 × 280 | 342 × 276 | 420 / 92 |
| Goblin | 92 × 108 | 333 × 359 | 276 × 324 | 420 / 92 |
| Golem | 139 × 134 | 340 × 315 | 417 × 402 | 420 / 134 |
| Warlock | 105 × 127 | 327 × 390 (existing tinted Wizard source) | 315 × 381 | 420 / 105 |
| Shadow Assassin | 146 | 512 | 438 | 627 / 146 |
| Necromancer | 168 | 276 | 504 | 627 / 168 |
| Dark Archer | 154 | 228 | 462 | 627 / 154 |
| Plague Carrier | 176 | 288 | 528 | 627 / 176 |
| Shield Guardian | 198 | 336 | 594 | 627 / 198 |
| Phantom | 152 | 210 | 456 | 627 / 152 |
| Fire Imp | 142 | 210 | 426 | 627 / 142 |
| Frost Wraith | 166 | 512 | 498 | 627 / 166 |
| Berserker | 172 | 264 | 516 | 627 / 172 |
| Crystal Sentinel | 198 | 324 | 594 | 627 / 198 |

Single sizes are square. For Faction living cells, Shadow Assassin and Frost
Wraith already select the 512px authentic master and the smaller strip is a
decode fallback. The six archival 362 × 724 sources have insufficient
horizontal resolution at the current draw size. The other two archival masters
have 512px cells; even those do not meet Berserker's 516px or Crystal Sentinel's
594px nominal target. The Bat's current living source is 2px below the
horizontal contract, and Golem falls below both axes. The table is a dimension
check, not a declaration of provenance for every living bitmap. It does not
count resizing or skin deformation as authored detail.

All 15 committed four-frame death atlases decoded, matched their manifest
SHA-256, and had four distinct non-empty alpha cells. The legacy renderer
samples 420px inside each 436px cell; minimum alpha-above-4 clearance from raw
cell edges is Slime 24px, Bat 23px, Goblin 16px, Golem 16px and Warlock 8px.
The living forms remain individually recognizable in the fatal and collapse
frames, but the death art is still subject to its existing visual review flags.

The 10 Faction Batch 02 candidate atlases have four 627px cells and nominally
cover their destination sizes. Batch 02 has not been approved for production
and the current manifest marks all ten `native3xAccepted: false`. Specific
review findings:

- Crystal Sentinel: the fatal and collapse poses show empty black head
  cavities instead of the angular faceted face preserved in the living atlas.
- Phantom and Frost Wraith: the first two death frames read almost exclusively
  as dark hoods with points of light. Keep the spectral identity but recover a
  readable face form. Frost Wraith's fatal cell has 39 pixels with alpha > 4 on
  its top edge, so its crop also needs a source-level check.
- Shadow Assassin and Necromancer: head geometry in the first two death frames
  is obscured in the dark hoods at 1×. Confirm the anatomy under actual biome
  lighting before accepting either.
- Dark Archer: bow and quiver stay recognizable, but the fatal cell's
  alpha-above-4 bounds are only 1px from the top edge.
- Plague Carrier, Shield Guardian, Fire Imp and Berserker retain distinctive
  materials and equipment in still frames. Still review is not an approval
  of weapon motion, timing, continuity or performance across gameplay.

The original Frost Wraith PNG is preserved only as an archival provenance
source. The decoded pixels of the lossless WebP used in Battle and DEV preview
are byte-for-byte identical; see
[`FROST_2026-11-24_QA.md`](../../../src/assets/es2/production/enemies/FROST_2026-11-24_QA.md).

## Crystal Sentinel face-repair candidate

The original Batch 02 atlas remains unchanged. The
[`faction-death-crystal-face-repair-2026-12-03` manifest](../../../src/assets/es3/production/enemies/candidates/faction-death-crystal-face-repair-2026-12-03/manifest.json)
records an isolated same-identity derivative: carved slate/amethyst faces
remain visible in the fatal and collapse poses, then visibly fragment in the
breakup. The original fourth dissolution cell remains byte-identical after
RGBA decode. The replacement's authored source cells are 887px (fatal,
collapse) and 1254px (breakup); all were fit down to the fixed 627px render
cells, with at least 8px clear alpha gutter and unchanged fall anchor scale.
The normal Battle switch already used for Faction review prefers the derivative
only when it decodes with the correct geometry, otherwise retains original
Batch 02. No production admission or full character-quality approval changed.

Live Battle QA, with the standard rig URL and the ordinary enemy coverage
fixture, verified the actual preferred URL, decoded dimensions, four
row-major source rectangles, 198px destination size, and closed QA panel in
Chromium desktop (1000 × 720) and WebKit portrait (390 × 844).
Chromium landscape (640 × 320) re-ran all four crops against original Batch 02
after deliberately failing the derivative asset request. The same sessions
also observed the lossless Frost Wraith runtime WebP painting at 1536 × 1024
decoded dimensions. This is browser coverage, not physical-device validation.
