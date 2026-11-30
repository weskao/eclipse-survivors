# Stage 11 — candidate unlock and invasion capacity

- Stage IV unlock depends on the committed Chapter III clear contract. No public selection or save schema change.
- Shared wave adapter now counts externally owned living actors and pending reservations before and after actual spawns. Test-first extracted active-count expression: RED 1/3, GREEN 3/3; actual adapter Vitest covers cap and retry.
- No numeric tuning. Actual invasion, Chapter IV map/mechanics, B06, art, final achievements, host integration and release gates remain open. Exact-head full CI pending.

## Hall CI process isolation

Original HEAD `ed40c794df3c1241d55af23fc520c334e28a53bf`, ES4 run #46478900587 attempt 3, job #142108317807: WebKit portrait-390 page crashed while waiting for the Hall element. Earlier attempts failed at different viewports. Candidate diagnostic/containment: separate Chromium, WebKit portrait, WebKit landscape, WebKit large, and gameplay on distinct GitHub runners; fail-fast false; unique evidence artifacts; unchanged 14 Hall viewport assertions and gameplay controls/result/contact coverage. No retry, timeout inflation, skipped viewport or changed game code. Local Node selection test RED 2 failed / 1 passed (baseline unconditional matrix), GREEN 3/3. Full actual browser validation and physical-device root cause remain pending; this does not establish a memory leak or a fix.
