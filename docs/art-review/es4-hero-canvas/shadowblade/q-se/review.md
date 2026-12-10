# Shadowblade Southeast Q · candidate

Twelve original whole-body cels keep the existing three-quarter
Southeast hood, charcoal armor, violet shoulder clasp and separate
short daggers with their original arms. The first cel begins in a
crossed-blade guard at Q activation. The shoulders compress and
open into a low two-dagger cut, followed by a planted recoil and
return to guard. The active pose is not a teleport, movement impulse
or new hit source. No sword trails, impacts, emitters, extra bodies
or shadow layers are baked into these drawings.

The ordinary Q applies nearby damage and stealth/invulnerability
when activated. Its 0.56-second body animation and the separately
timed three cut accents are owned by the existing engine and
renderer, not by the art. Play this Southeast clip only when that
exact real cast facing was accepted at its initial ready tick.

Three 1254×1254 RGBA originals preserve native pixel coordinates.
The recovery source uses a 610px transparent horizontal split
instead of a geometric midpoint so adjacent crowntops cannot leak
into the upper row. No interpolation or painted margin removal. One
0.226 scale gives 122.04–133.79 CSS px opaque height through the
authored crouch and release, versus 133.2–134.1 CSS px for the
Southeast idle. The lowest planted sole sets height and preserves
the original −13.5 CSS px horizontal contact offset.

`QA_PENDING`: exact source replay, pixel/gutter audit and 1× art
review passed. Verify all 12 cels in ordinary desktop and portrait
Battle, trusted Q activation, correct cooldown, retained Southeast
direction, matching gameplay effects and safe late-decode fallback.
