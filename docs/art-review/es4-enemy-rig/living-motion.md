# ES4 living-enemy motion and Canvas budget

Scope: the five ordinary and ten Faction enemy bodies in `make dev-rig`.
The established artwork, atlas indices, collision/attack clocks, release
effects, reward flow, and existing reduced-motion routing still have their
original owners. This change adjusts the DEV mesh's handling of original art,
not gameplay or production promotion. The legacy boss fallback retains its
previous geometry; the playable heroes and boss-specific rigs are unchanged.

## Motion contracts

- Grounded steps alternate an articulated foot lift against a planted opposite
  foot. Light enemies stride further; the Shield Guardian and Crystal Sentinel
  brace with restrained shoulders, while the Berserker commits his weight.
- Slime windup compresses into the ground before extending its body; the feet
  anchor is not moved. The Bat and Fire Imp have different wing frequencies,
  amplitudes and body float. Warlock, Necromancer, Phantom and Frost Wraith use
  independent float and trailing cloth/ethereal motion, not a shared gait.
- The Dark Archer's release focuses on a shoulder movement rather than a
  forward lunge. Cast hold, quick release, recovery and rebound have different
  easing. Ordinary horizontal attacks bend toward the existing AI aim; Faction
  attacks use the existing local facing convention. No weapons or limbs are
  painted as detached sprites and no baked handedness is flipped by the mesh.
- Each visible actor gets a deterministic idle phase, then keeps it over a
  culling gap. Returning mid-attack draws the active state rather than a
  neutral first pose; stale stride is cleared. History is weakly keyed; it
  cannot keep old enemies alive. Missing or malformed draw input still
  returns control to the established caller fallback.

## Cost

The fixed six frame crops are precomputed; each live source rectangle is
calculated once for the two triangles in its cell. The twelve screen vertices
are projected once per body, avoiding the prior 36 repeated triangle-vertex
projections. The renderer shares six exact exponential coefficients at the
same world-clock delta rather than recalculating three coefficients for every
visible enemy. In the deterministic 130-actor regression, this path reduced
390 coefficient evaluations to 6 while retaining all 1,560 body image draws.
Culling remains in the existing renderer owners before material/mesh work and
does not disable simulation or telegraphs.

Reproduce the browser Canvas diagnostic after installing the isolated
Playwright tools used by the existing browser QA scripts:

```sh
node scripts/es4-enemy-motion-canvas-benchmark.mjs
ENEMY_RIG_BROWSER=webkit node scripts/es4-enemy-motion-canvas-benchmark.mjs
```

The benchmark defaults to baseline `8401e3676a220dca63f5e2a4294a3ecdd1932e06`
and compares its renderer with the current file. It holds 130 bodies of the
same 15 enemy identities and predecoded sprite frames, same Canvas dimensions,
direction input, motion clocks and simulated state changes; 3 alternating
runs × 12 measured frames per variant and viewport. It deliberately excludes
asset decode, game simulation, browser compositing, GPU profiling, and the
time waiting for animation frames. This is a CPU Canvas submission diagnostic,
**not** whole-game FPS or a physical-device result.

| Virtual viewport | Chromium baseline → candidate median / p95 | WebKit baseline → candidate median / p95 |
|---|---:|---:|
| Desktop 1080×720 | 4.4 / 7.6 → 4.0 / 5.3 ms | 5 / 6 → 4 / 5 ms |
| Portrait 390×844 | 3.3 / 4.8 → 3.4 / 5.7 ms | 4 / 6 → 4 / 5 ms |
| Landscape 740×390 | 3.4 / 4.7 → 3.2 / 4.7 ms | 4 / 5 → 4 / 5 ms |

Each full sample retained 1,560 Canvas `drawImage`, `clip`, and
`transform` calls. Sampled in headless Chromium 158.0.8127.0 and WebKit
27.2 at DPR 1. Chromium portrait tails were higher, so the comparison
does not establish an across-device speedup. Real iOS/Android frame, heap and
thermal profiling remain QA_PENDING.
