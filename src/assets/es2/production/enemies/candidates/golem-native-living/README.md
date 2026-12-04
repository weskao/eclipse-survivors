# Golem living art: forward-idle candidate

**QA_PENDING for production. Active only in living DEV Battle rig review.**
Start `make dev-rig` (or use `/?es4HeroRigQa=1` in DEV) and enter Battle:
the first visible living Golem loads this source automatically. Its existing
mesh drives movement and combat. The original Golem stays visible while the
image decodes or if it fails. The Monster Catalog, normal Battle, Reduced
Motion and production keep their original paths. Authored death art has priority.

The canonical source is 340×315 against the current nominal 139×134 Battle
draw (417×402 source pixels at 3× minimum). Its alpha-128 body is only 338×311.
The independently generated frame is 1278×1230 with a 1225×1186 alpha-128 body;
no resize or interpolation was applied to the generated PNG. The candidate was
drawn against the exact canonical transparent Golem and inspected alongside the
same actor in the 1000×720 actual Battle capture. Its recessed stone face, two
small cyan eyes, hunched asymmetric moss-covered granite, heavy fists, leading
foot and foreshortened hind leg are intentionally kept. The redraw's open carved
mouth is more pronounced; identity sign-off remains separate from native density.

Polytool converted the staging source at quality 96, preserving the decoded
alpha bytes exactly. The half-opacity body has 15px or more of margin; the outer
8px contain only zero alpha or trace alpha 1. At the same 1× destination, the
ground-contact sample is roughly 4.5px right and 0.9px up versus the canonical
front foot. The DEV renderer uses this measured offset to align the visible foot
without changing the actor's position, radius or hit geometry.
The SHA-256 values, frame rectangle, alpha bound and foot contact are in the
paired manifest. The generated PNG is staging provenance, not a duplicate
runtime asset.

- [x] Preserve the original, author one new forward-idle art candidate, and
  record verified native dimensions and WebP/alpha fingerprints.
- [x] Both Chromium and WebKit drew the 1278×1230 image on the connected
  Battle canvas; forcing a 404 kept the 340×315 canonical body. Each page
  attempted the image once. Killing the staged Golem switched to the authored
  872×872 death atlas in both cases.
- [x] Real renderer pose replays (idle, walk, windup, attack, recovery and
  hurt) placed the front foot on the same pixel row as the old body in
  Chromium and one row higher in WebKit. Reduced Motion kept the old
  source: the complete RGBA frames had identical SHA-256 within each engine.
- [ ] Production identity approval, additional authored facings/poses if
  required, and extended memory/physical device review are separate gates.
- [x] Bind this art to the opt-in DEV living mesh only. Production requires
  separate visual release approval. Do not treat the still candidate as a complete Golem animation set.

To reproduce, start `make dev-rig`, then run
`node scripts/es4-golem-living-browser-qa.mjs` and
`ES4_ENEMY_QA_ENGINE=webkit node scripts/es4-golem-living-browser-qa.mjs`
with the Playwright browsers installed. Set `PREVIEW_URL` if Vite selected
another port. Output includes real Battle screenshots, seven-pose comparison
strips and per-engine JSON pixel hashes. The coverage fixture stages ordinary
actors only for capture; it is not required to see the Golem in regular DEV play.
