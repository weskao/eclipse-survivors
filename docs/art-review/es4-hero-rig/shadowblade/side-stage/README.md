# Shadowblade side-stage artwork · DEV review, not approved for release

The East-facing reference is the Battle sprite from the original four-frame
`east-2026-11-23/run-east-4frames@3x.webp`, plus its original attack and special
strips. The new full-body illustrations use that adult silhouette, violet
short daggers, layered charcoal armor, hood and torn cloak. The entirely new
atlas contains four rows of four cells: brake/load/basic contact/recover;
crossed guard/double cut/follow-through/ready; dash/flinch/knee/slump;
salute ready/lift/hold/return. It is not the run sheet. East/west travel
continues to use the exact original run art and step timing.

Each tightly trimmed tile uses a separately authored pelvis anchor and floor
offset. The body is painted at native 3× density and stays separate from
damage, movement, battle effects and collision. This single body is used in
place of, not over, the side-facing skeleton during an owned action. The
matching west profile mirrors only this symmetrical twin-dagger kit. Other
facings retain their own original-derived bone art and recalibrated strike
curves. Reduced Motion uses the existing alternative.

`frames.json` pins the final atlas's dimensions, frame crops and SHA-256.
The Battle test distinguishes the full-body WebP from independently painted
bones. The release checker rejects this artwork in production.
