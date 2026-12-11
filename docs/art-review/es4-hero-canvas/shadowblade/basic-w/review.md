# Shadowblade West basic attack · candidate

Twelve independently authored whole-body West cels follow the original
West Battle illustration, not an East reflection. Cels 0–3 wind up the
near silver-bracer arm, adding a small planted knee bend. Cel 4 is
the first contact artwork: a short lead thrust to the left. Cels 5–11
follow through, retract the near forearm and bring both weapons to
guard. The original downward far dagger remains separate throughout.
No extra weapon, afterimage, shadow, hit effect or movement is baked
into the body.

Three original RGBA sheets supply exact native source cells without
interpolation. The chosen contact sheet was repainted after the first
pass extended the knees too far. At the same 0.268 draw scale, opaque
crown-to-sole heights range from 125.69 CSS px at the lowest knee load
to 134.00 CSS px upright, against 132.85 CSS px for the committed
West-ready cell. The near boot contact stays roughly 21.1 CSS px left
of the actor origin and the lower sole stays on the original ground.

`QA_PENDING`: exact authored-source replay and pixel audit passed.
Ordinary desktop and portrait Battle playback must still prove the
exact West planted windup, cel 4 at the real attack, and uninterrupted
recovery. Keep movement, retargeting, and late-decode fallbacks.
