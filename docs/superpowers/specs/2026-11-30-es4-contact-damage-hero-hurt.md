# ES4 contact damage and hero hurt feedback

Retain active attack telegraphs and introduce independent physical body contact, using the existing damage owner rather than a parallel health system. Every catalog identity has its own base value, with role-based tuning and existing elite/difficulty progression. Base values in enemies.json are initial design estimates, not playtest-validated. Dossiers read those values directly.

- [x] Add tests for contact overlap, one strongest hit, immunity, nonliving/phase exclusions, catalog data, and normal hero impact.
- [x] Integrate a single post-attack contact resolver across legacy, faction and named boss actors.
- [x] Show contact damage in existing bilingual detail panels and responsive stat strip.
- [x] Reuse existing damage event and renderer for six-hero body recoil, contrast brackets, optional tint and existing severity-specific cues.
- [ ] Observe failing regression on baseline, passing full test/CI, and confirm real-device presentation and performance. No local Git/network execution was available in the authoring environment.

Deliberate choices: body contact uses the strongest overlapping actor in one tick; active attacks take priority. Named boss transformation and poise break are safe windows. Stealth cancels targeting, not physical contact; existing dash/mitigation protects damage. Normal damage does not shake the camera. Reduced motion/flashing uses a static local marker.
