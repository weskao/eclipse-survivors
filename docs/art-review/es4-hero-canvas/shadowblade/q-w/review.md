# Shadowblade West Q · candidate

Twelve separately illustrated West full-body cels match the exact
West-ready Battle source (row 2, column 1 of the split idle sheet).
The dagger grips remain distinct and stay with their own arms. The
first cels take a planted crossed-blade guard; the near bracer
controls the low blade while the far arm opens a higher blade.
The two hands then drop and return to guard. This two-blade sweep is
distinct from the single near-hand West basic thrust. No mirroring,
ghost bodies, teleport, swipes, weapon trails, particles or floor
pixels are part of the body drawings.

The Q engine applies damage and stealth/invulnerability at confirmed
activation. Its 0.56-second visual clock advances the body cels;
the cut accents are separate effects. Launch only at the real West
cast facing and keep ordinary fallback if that clip was not ready
on the first tick.

Three retained original RGBA sheets provide unresampled source
pixels. The opening cut was redrawn from the exact same loaded
West guard to preserve crouch and dagger spacing rather than using
the rejected straighter first draft. One 0.232 draw scale gives
120.64–134.56 CSS px throughout the crouch and recovery against
132.85 CSS px upright stock West. Real leading sole marks preserve
the West contact about 21.1 CSS px left of actor center and there is
no vertical clearance below the boot.

`QA_PENDING`: native source replay, exact pixels, gutters and 1× art
review passed. In ordinary desktop and portrait Battle, verify all
12 West cels from a trusted Q, real cooldown, separate effects,
facing lock and whole-cast fallback.
