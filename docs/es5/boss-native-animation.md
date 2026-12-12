# ES5 Boss art and motion coverage

This branch starts at the real ES4 → ES5 merge (1f37329). Identity, HP,
collision, attack choices and hit/warning timing stay with the original
encounter controllers. New artwork is enabled in the formal ES5 edition
on this feature branch; this is technical/browser evidence, not a
physical handset measurement or final human art acceptance.

| Boss | Formal artwork | State source |
|---|---|---|
| Abyss Monarch | Native layered rigs per phase; original same-species atlas as decode fallback | Named boss controller |
| Frost Sovereign | Native layered rigs per phase; original same-species atlas as decode fallback | Named boss controller |
| Infernal Titan | Native layered rigs per phase; original same-species atlas as decode fallback | Named boss controller |
| Eclipse Seraph | Native layered rigs per phase; original same-species atlas as decode fallback | Named boss controller |
| Celestial Archon | Existing 12 native parts; retained Stage10 WebPs pinned by output SHA | Chapter III actor, on the main Canvas |
| Eclipse Devourer | Existing 15 native parts; output SHA and original crops preserved | Chapter IV actor, on the main Canvas |
| Abyssal Demon Lord (legacy) | Twelve individually authored native WebPs; original demon lord still as fallback | The legacy spawn/AI, not a new campaign encounter |

The named and chapter rigs reuse authored joints/parts instead of storing
a full raster atlas for every move. The chapter actors keep their six
actual attack IDs and select the corresponding gesture without inventing
alternate hit timings. The legacy actor keeps the historical frontal
three-quarter view (no mirrored equipment or false eight-direction
coverage). It uses actual travel for left/right step accents, existing
windups and release events for attack/cast, the existing hurt clock, and
a native fall-to-grounded settle through the existing defeat lifetime. Boss portrait
selection is separate from discovery; locked entries do not request art.

Native density is assessed from actual source cells or visible rig
parts against the maximum Canvas draw transform, not the name of a
WebP, the size of an entire atlas, padding, or device DPR. Preserving an
older decode fallback does not count that fallback as native art.
Chapter art goes directly to the existing main Canvas, avoiding a
previous intermediate image downsample. New legacy masters are cropped
only, hash-pinned, and lazily decoded at ≥3× game size when supported.
The formal release guard verifies exact emitted bytes for all three
families.

## Repeatable checks

- `scripts/es5-boss-edition-browser.mjs`: compiled ES5 official Mythic
  routes for the four named bosses, measuring main Canvas dimensions at
  DPR1; Chapters III/IV formal rehearsal asset readiness.
- `scripts/es5-named-boss-browser.mjs`: controller-driven coverage and
  density checks under source-served ES5. This is a controlled scenario,
  not four naturally completed campaign runs.
- `scripts/es5-legacy-boss-browser.mjs`: genuine historical spawn and
  AI in a controlled state; all twelve native images must actually submit
  to Canvas at ≥3×. The ordinary named controller is not bypassed in the
  released ES5 menus.
- The chapter rig tests check all phases, state seams, actual attack-ID
  gestures, hit reaction and settled death without changing simulation.

No new art is presented as a signed-off replacement for a public release.
