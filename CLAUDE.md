# Eclipse Survivors — Repository Development Rules

Stack: **Vue 3, TypeScript, Vite, pnpm, Vitest, Canvas 2D**, Node 24. PixiJS 8 draws boss projectile and release VFX only, composited into the Canvas frame (`docs/boss-pixijs-vfx.md`); warnings, hazards, other combat effects and UI stay Canvas-owned. Preserve the stack, existing game art, combat mechanics, accessibility and mobile support, and follow the existing architecture.

**Branches:** work on a dedicated `feature/**` or `fix/**` branch and commit there. `develop` is the integration branch (`--no-ff` merges); a push to `main` deploys GitHub Pages and tags a release. Do not create a PR, merge, or modify `develop` or `main` unless asked.


## Monster Encyclopedia coverage

Every distinct enemy, evolved variant and boss introduced into a playable Battle Scene must have its own Monster Encyclopedia entry in the same change. Use the actual combat identity and canonical Battle art, not the base creature or a substitute boss portrait. Link dossier stats and phases to their combat definitions, add English and Traditional Chinese copy, and test the existing undiscovered/discovered behavior, defeat attribution, persistence, and rendered dossier. Keep any campaign or sandbox discovery in its own intended save scope; never grant ordinary progression from a DEV sandbox. The explicit `make dev-unlocked`, `make test-unlocked`, and `make phone-unlocked` preview must expose the full ES5 dossiers exclusively in the Monster Encyclopedia without fabricating defeat counts or writing saves.

## ES4 inbound merge rule

The remote target `origin/feature/es4-adventurer-hall-skill-ecosystem` may receive merges only from these two upstream branches:

- `origin/develop`
- `origin/feature/es3-combat-juice-power-pacing-rewards`

This is a strict allowlist. Do not merge any other branch directly into ES4, including `main`, `feature/es2-release-readiness-integration`, or other feature/fix branches. Integrate those changes through an authorized upstream branch first, subject to that branch's own rules. Fetch `origin` and verify the source and target HEADs before merging; preserve ES4-specific changes and resolve conflicts without dropping either branch's required behavior. Do not bypass the allowlist using an alternate ref, squash merge, or synthetic merge commit. Do not force-push, create a PR, or modify the upstream branches without explicit authorization. Normal ES4 development commits remain permitted.

**ES4 retirement checklist (mandatory after integration into `develop`):** Once `feature/es4-adventurer-hall-skill-ecosystem` has been successfully merged into `origin/develop`, fetch `origin` and verify that the final ES4 HEAD is an ancestor of `origin/develop`, with no unmerged commits. Remind the maintainer explicitly to (1) remove this entire temporary `ES4 inbound merge rule` section, including this checklist, from `CLAUDE.md` on `develop`, and (2) delete `origin/feature/es4-adventurer-hall-skill-ecosystem` and any corresponding local branch when safe. Do not remove the rule or delete the branch before successful integration and verification; perform cleanup only with explicit authorization. Preserve unrelated permanent project rules and never force-delete a branch with unmerged work.

**No personal paths in files.** This repo is public: never write a user-specific absolute path (`/Users/<name>/…`, `/home/<name>/…`, `C:\Users\<name>\…`) into any committed file (code, docs, specs, configs, tests, logs). Use repo-relative paths, `$HOME`/`~`, or a placeholder such as `<repo>`.

## ES4 rollout switch (temporary until permanent release)

Use the single Vite flag `VITE_ES4_HALL` (`1` enables, `0` disables). The tracked root `.env` and `.env.example` default to `1` on this ES4 branch. Vite loads `.env` natively for development, tests, CI and production; do not hardcode/export the flag in Makefile or release workflows. Keep secrets out of tracked `.env`; use ignored `.env.local` or `.env.<mode>.local` for local overrides. The composition policy is `src/game/content/meta/hall-feature.ts`: UI entry, V3/V4 store selection, run snapshot, commands and new treasure controls all use it. Do not read this env variable anywhere else or add per-frame/skill flag branches. Disabled mode renders only the five original research nodes, keeps legacy progression and never installs an ES4 run snapshot or allows ES4 transactions. Enabled production builds expose preview only until approved release; actual purchases/effects are isolated to existing unlocked DEV mode, with the wallet adapter disabled even under the emulator. No test funds enter a real save. When ES4 is permanently released, remove the flag, preview/legacy routing and the temporary policy after verifying the V4 migration, cloud safety and rollback plan. Preserve the normal ES2 unlock DEV guard and legacy research.

```sh
pnpm dev            # ES4 preview
make dev-unlocked   # ES4 isolated purchase/combat
make phone-unlocked # ES4 mobile playtest
make build          # production build with ES4 preview
VITE_ES4_HALL=0 make build # optional one-off legacy build
```

Before merging ES4 into `develop`, review the tracked `.env` default: retain explicit opt-in or set it to `0` until release approval. `make deploy` / `make deploy-pages` still dispatch remote `main`; do not silently redirect the public Pages site to ES4.

**ES4 permanent talent art:** Use the 72 canonical 192×192 transparent WebP icons, with paths and generation briefs in `docs/es4/hall-art-manifest.md` and the catalog. Use the shared HallGrowthBoard and `vImageShimmer`; no temporary SVG fallback, duplicate image state, or duplicate animation CSS. Keep visual/device acceptance separate from activation.

## Mandatory rules — read the owning file before you start

Each requirement lives in exactly one file, never a copy here and in a rule. Rules without `paths:` frontmatter load automatically; open the others, and the skills, when the situation applies: work often starts before a scoped file is open.

| Situation | Read and follow |
|-----------|-----------------|
| Any player-facing UI on every device (desktop, mobile portrait/landscape, tablet, foldable, safe-area, no occlusion, player-perspective review) | `.claude/rules/ui-responsive-layout.md` |
| Mobile tap paint, including teleported monster/Boss skill rows | `.claude/rules/ui-responsive-layout.md` — Touch tap paint (all game surfaces) |
| Dynamic browser viewport, optional Chrome/Safari browser UI, safe-area insets, compact mobile landscape action bars | [`.claude/rules/ui-responsive-layout.md` — Dynamic browser viewport and safe-area contract](.claude/rules/ui-responsive-layout.md#dynamic-browser-viewport-and-safe-area-contract) |
| Numeric typography (HUD, countdowns, stats, damage, healing, costs, rewards, levels and numbers in mixed labels) | `.claude/rules/ui-responsive-layout.md` — Numeric typography |
| Combat HUD, information drawer, touch controls | `.claude/rules/hud-layout.md` |
| Settings, menus, dropdowns, dialogs, pickers (no native browser UI) | `.claude/rules/no-native-ui.md` |
| **Animated dialogs, reward/result reveals and input/focus changes** | [`.claude/rules/ui-responsive-layout.md` — Dialog animation regression gate](.claude/rules/ui-responsive-layout.md#dialog-animation-regression-gate) |
| **Adventurer Hall skill-tree motion, research/upgrade feedback, and merges affecting these paths** | [`.claude/rules/ui-responsive-layout.md` — Hall tree animation and merge regression gate](.claude/rules/ui-responsive-layout.md#hall-tree-animation-and-merge-regression-gate) |
| Visible text, ARIA/`alt` labels, reward names (`en` / `zh-TW`) | `.claude/rules/bilingual-copy.md` |
| Any audio-affecting UI, lobby / in-battle input, audio unlock / gesture recovery, BGM continuity, victory/defeat result music, performance, music transition, hero basic and active skill SFX | `.claude/rules/ui-audio.md` |
| Any gameplay number, including 「永久強化」/暮光餘燼 | `.claude/rules/game-balance-config.md` |
| Game logic, AI, combat, collisions, world, rendering, VFX, perf-critical UI | `.claude/rules/realtime-performance.md` |
| Terrain depth, chapter materials and physical blocking feedback | `.claude/rules/rendering-budget.md` — Terrain blocking readability |
| Any effect, projectile, particle, skill card, HUD treatment, character/BOSS visual (§8 VFX gate, §9 single-owner rendering) | `.claude/rules/rendering-budget.md` |
| Character CRUD: heroes, enemies, bosses, NPCs, summons, portraits, animations | `.claude/rules/character-art-3x.md` (§5 CRUD gate) |
| Directional or animated character art: facings, mirror reuse, atlases (§3, §4) | `.claude/rules/character-directions-atlas.md` |
| **Battle Scene hero Canvas animation:** whole-frame rendering, original 1× scale and foot contact, six-hero verification | `.claude/rules/hero-canvas-animation.md` |
| Knight/ranger/wizard sprites, rigid weapons, held projectiles, body atlas | `.claude/rules/hero-weapon-rendering.md` |
| Raster image generation or delivery (Polytool `towebp`, WebP only) | `.claude/rules/webp-assets.md` |
| New artwork: temporary SVG first, TODO production brief, shared asset binding, final WebP migration and cleanup | `.claude/rules/asset-workflow.md` |
| **Every homepage image** (including new image consumers): shared size/shape-matched shimmer, native load/error, no legacy expedition glyph | `.claude/rules/hero-lobby.md` — Shared homepage image loading |
| BOSS CRUD: original score, phase music, per-attack cinematic SFX, distinct per-BOSS death audio | `.claude/rules/boss-music-production.md` |
| BOSS arrival countdown UI, BOSS phase body size | `.claude/rules/boss-visuals.md` |
| Combat feedback, skill growth, encounters, reward experience and game-feel acceptance | `.claude/rules/game-feel.md` |
| Lobby, Adventurer Hall, hero selection panels, last expedition selection, hero cosmetic cards (every new or updated hero), **expedition mode CRUD and shared mode icon contract (every new or updated mode)** | `.claude/rules/hero-lobby.md` |
| ES4 Adventurer Hall skill trees, WebP-only talent art, hero talents, attunement, graph and audiovisual UX | `docs/es4/hall-ui-art-contract.md`, `docs/superpowers/specs/2026-11-27-es4-skill-ecosystem-design.md`, `docs/superpowers/plans/2026-11-27-es4-skill-ecosystem.md` |
| Post-ES4 endgame chapters, monster ecology, mode selection, difficulty and reward design | `docs/es4/deferred-endgame-scope.md` (separate future workstream; not part of skill-tree implementation) |
| Unlocked playtest (`make *-unlocked`, `VITE_ES2_UNLOCKED`), anything that could ship a test unlock | `.claude/rules/unlock-separation.md` |
| Version bump, `CHANGELOG.md`, release, GitHub Pages deploy, DEV-only QA surfaces | `docs/release-process.md` |
| Skill CRUD, ability option, projectile, enemy bullet, damage feedback, attack animation — read **before** implementation | `es2-combat-visual-fidelity` skill |
| Content pack or shared runtime integration | `es-content-integration` skill |
| Browser-facing change (menus, touch, a11y, Canvas art, audio, perf) | `es-browser-qa` skill |
| Adding or replacing sprites, animation, scenery, icons, VFX | `es-asset-runtime` skill |

## Feature acceptance

Verify new behavior from the real player entry point through the engine to the resulting state and visible feedback. Generated mockups and mocked Canvas timings are not runtime evidence; never claim QA/CI success without actual outputs. CI, manual visual confirmation and RED evidence are separate gates; one never proves another.

For the ES3 combat/juice/pacing/rewards branch only, follow the owner-approved manual-acceptance exception in `.claude/rules/game-feel.md` (ES3 owner-approved acceptance exception). It does not waive implementation, automated correctness, accessibility or performance work, or change other branches' release requirements.

## Mandatory TDD and measurable verification

Every gameplay or performance change follows **RED → GREEN → REFACTOR**: reproduce with a deterministic test that fails for the expected reason, make the smallest fix, rerun. Keep regression tests for boundaries, the boss, hitboxes, skills, offscreen objects, viewport resize, biome changes and long-running cache bounds. Benchmark and device-profiling rules: `.claude/rules/realtime-performance.md` §6.

- A bug fix ships with its prevention: the scoped rule that names the trap, the mechanism that removes it, and a guard test that is RED on the old code.
- Never delete or weaken tests to pass CI; report any check you could not run.
- Never commit RED tests (yours or another session's staged files) without the implementation that turns them green.
- Bug seen only on a phone → reproduce on that device class and orientation (`make phone`); a desktop viewport of the same size is not a reproduction.

Before claiming completion:

```sh
make verify   # pnpm test, pnpm typecheck, pnpm build, pnpm check-release, on the locked dependencies
```

`make help` lists every target; the `##` annotation on each Makefile target is the single source, so describe a new target there, not here.

## Mandatory hero basic-attack audio

Each hero has a distinct brief release cue in the shared audio mixer; a specialization may reuse its combat chassis but never its base hero's attack cue. Trigger once at successful normal attack release, not per target, impact, or multishot projectile. Keep separate cues for hit feedback, equipped weapons, and active skills. Use distinct Foley layers rather than pitch swaps, bounded cached one-shots, and the existing SFX gain, cooldown, and mute. Verify the audible result through ordinary Battle on desktop and portrait, including rapid repeats. Keyboard Space and the touch dash button share one short movement cue at successful dash activation; never play it on a denied or cooling-down dash.

## Mandatory active skill for every playable hero

Every current or newly added playable hero must define one distinct active skill from day one. Reuse `getHeroActiveDefinition`, engine `activateHeroSpecial`, shared hero selection card, detail surface and `HeroSpecialAction` (Q / touch / cooldown / ready and cast transitions). Keep identity and save compatibility; externalize balance values; validate normal and faction enemies via authoritative hit paths. Require a dedicated role-specific 3× WebP icon for final acceptance (new art begins with the temporary SVG workflow in `.claude/rules/asset-workflow.md`), bounded GPU choreography and Canvas fallback, reduced motion/flashing, one original reproducible cinematic SFX via the shared audio owner, bilingual descriptions, success/rejection/cooldown/pause/reset tests, and desktop/mobile gameplay visual/audio QA. Never mark art or audio QA complete without actual inspection. Do not duplicate UI or introduce a new audio/rendering loop.

## CI concurrency

Latest branch commit wins: `.github/workflows/ci.yml` cancels unfinished push/dispatch CI runs from older SHAs on the same branch across workflow files. Keep all current-SHA sibling workflows independent; use workflow + ref concurrency with cancellation enabled for new CI workflows (never a shared branch-only group across different workflows). Preserve other branches, PR refs, completed evidence, and the serialized release/deployment workflow. Capture evidence must identify its exact SHA; cancelled runs are not passing evidence.

## Shared character and monster dossiers

Hero, monster and boss information surfaces must use `Es2DetailSurface`, `Es2StatStrip` and `Es2SkillSummary` rather than duplicate their markup or styles. Keep desktop hover and the explicit info button on touch content-equivalent. Read monster and boss stats/attack phases from authoritative balance and encounter definitions; retain existing discovery semantics, identify unscaled values, and use the matching authored skill image (new artwork follows the temporary SVG and TODO workflow in `.claude/rules/asset-workflow.md`). Preserve bilingual content and add a regression test for both interaction modes and distinct boss attack artwork.

### Monster / Boss encyclopedia completeness (mandatory)
- Every playable combat enemy and Boss must be registered automatically from the authoritative legacy, faction and boss definitions. New IDs must ship with localized dossier text, real combat artwork/atlas frame, base stats, attacks, skill art and discovery regression coverage; no separate hand-maintained roster of expanded actors.
- Keep each identity locked (generic unknown placeholder, no image/name/stats/Info or hover) until its own recorded defeat. Use exact faction and Boss counters through the existing idempotent run settlement, profile migration and account-scoped storage. Do not infer specific Boss discoveries from historical aggregate counts. Preserve existing saves and isolated unlocked DEV testing.
- Reuse actual runtime artwork and first authored frame, not a full atlas or unrelated portrait. Warlock uses the same tinted wizard artwork as combat until a dedicated runtime asset is approved. Legacy boss.webp remains a combat fallback and is not an orphan; delete any superseded art only after all references are migrated. Center achievements and monster art in the shared archive slot.

## Mandatory uninterrupted soundtrack acceptance (lobby and combat)

Every change to UI, input, animation, rendering, combat or audio must satisfy the [audio continuity and mobile performance gate](.claude/rules/ui-audio.md#continuous-soundtrack-and-mobile-performance) before claiming completion. This includes ordinary encounters, Boss phases and reward selection. Use the [browser QA procedure](.claude/skills/es-browser-qa/SKILL.md) for physical-device evidence.

### Audio traps fixed on 2026-11-28 (index only; the requirement text lives in `ui-audio.md`)

Each symptom was fixed with a guard test in `src/game/audio/engine.test.ts` or `src/game/engine.test.ts`. Do not reintroduce the cause.

- **iOS lobby music stopped or restarted after a tap.** A suspended Web Audio (SFX) context or a pending `resume()` was treated as an interrupted HTML media BGM, so `wake()` paused and replayed a healthy track. Force a media restart only after an explicit lifecycle interruption or an actual WebKit `interrupted` state, at most once per pending resume. Rule: *Independent playback and idempotent recovery*.
- **Touch taps left the unlock waiting.** Touch/pen activation is granted on `pointerup`, not `pointerdown`. Waking on touch-down started a `resume()` without activation, and its pending promise blocked recovery. Wake on mouse `pointerdown`, touch/pen `pointerup` and every completed control click.
- **Battle/Boss/result samples restarted on a tap.** `cinematic.sync()` stopped a live sampled source whenever the context was not `running`. A suspended context freezes its own clock, so keep the source and pending phase intent until resume; stop only on `closed`, mute or scene change.
- **The menu audio-unlock button swallowed its own click.** Unlocking removes the button, so waking on pointerdown/keydown retargeted or suppressed the native click. Recover from that button's completed click only. Rule: *Explicit audio unlock button*.
- **Defeat result sounded silent, victory did not.** The defeat score was a 27–196 Hz pure-sine synth that phone and laptop speakers cannot reproduce. Defeat now plays the sampled `public/audio/eclipse-defeat.wav` (`scripts/generate-defeat-theme.mjs`) through the same cinematic path as victory, with the ES2 synth as load-failure fallback. Any result or terminal music keeps most energy above 200 Hz, asserted by the generator test. Rule: *Terminal soundtrack*.
- **Silent results could not be diagnosed.** In DEV, `?audioDiagnostics=1` logs `[Audio][Result]` bus peak/RMS, context and resume state. Rule: *DEV result audio diagnostics*.
