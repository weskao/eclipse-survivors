# Dawnsteel Knight West basic — authored candidate

The direct drawing reference is the original authored West ordinary
Battle body (idle-w). Canonical src/assets/knight.webp is bound in the
manifest. These are twelve distinct full-body cels, no copied or mirrored
East or South attack. All retain the original ash-blond profile, blue
cape, silver and brass plates and the same sword in the anatomical right
hand. The near left arm is empty. No ribbon, light, enemy impact or other gameplay effect is painted
in the actor. The game engine still owns timing, the area hit and the
ribbon.

- Cels 1–4: anticipation only; the body shifts around planted boots and
  the sword draws back without crossing the contact line.
- Cel 5 (index 4): the first committed contact drawing. Use the stock
  prep-to-strike transition, not the elapsed artwork clock, to begin it.
- Cels 6–12: follow-through and settling toward the original idle.
  They do not trigger a second hit.

One calibrated scale, independently measured support anchors, and the
unchanged transparent sources can be replayed without resampling.
Candidate status remains QA_PENDING. Static QA does not verify live
timing, ribbon alignment, or desktop/portrait motion. After registration
test ordinary Battle with ES4_CANVAS_BASIC_HERO=knight and
ES4_CANVAS_BASIC_DIRECTION=w.
