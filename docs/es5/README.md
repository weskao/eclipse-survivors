# ES5 planning package / 文件索引

Snapshot: 2026-11-28, ES4 HEAD `e561550c3473d175661d5c7d4552020c830a282f`. Documentation only, no gameplay changes. Owner decisions C/C/半開放章節 recorded; tuning proposals not measured or approved.

Current [integrated local playtest and campaign candidate evidence](evidence/integrated-campaign-local.md) records implementation without changing any public release gates.

## Play ES5 locally

On `feature/es5-integrated`:

```sh
make dev
# Start the standalone edition with its separate local progression:
pnpm dev:es5 --edition --open
# Produce and serve the standalone build without changing the default build:
make build-es5
pnpm preview:es5
node scripts/check-release.mjs --es5-edition
```

`make dev` opens the unlocked playtest. Adventurer Hall uses test Embers
for permanent skill purchases and attunements during the session, and the
Monster Encyclopedia displays all ES5 dossiers.

The expedition lobby exposes the campaign, difficulty progression, evolved
enemies, mastery, hero trials, build training, endgame, Apex and Chapter III/IV
rehearsals. Campaign chapters still unlock from valid victories. Rehearsals
remain separate from campaign progress. The standalone edition uses its own
local save scope. The default build still excludes ES5-only assets and entry
points.

The ten evolved enemies use their own original six-pose movement and attack
art in the D2 evolved-enemy expedition. Their individually drawn warning marks
and matching Monster Encyclopedia skill icons are separate from the canonical
hitbox warning geometry. The encyclopedia loads one exact portrait cel per
enemy instead of decoding the whole battle sheet. Ten new two-cell WebP
action strips provide original hurt and grounded defeat drawings without
upscaling. The renderer keeps the authored attack and wind-up images during
those actions, then uses the same actor’s hurt/defeat art when appropriate.
Reduced motion keeps the original still/suppressed path. No enemy stats,
damage or warning hitboxes were changed.

Read in order:
- [Independent release stages and Balance ownership](release-stages.md) — execution authority, supersedes old A/B/C batching.
- [Stage 01 implementation plan](../superpowers/plans/2026-11-28-es5-stage-01-combat-balance.md)
- [Master design spec](../superpowers/specs/2026-11-28-es5-eclipse-ascension-design.md)
- [Master orchestration plan](../superpowers/plans/2026-11-28-es5-00-master-plan.md)
- [Wave 00 balance foundation](../superpowers/plans/2026-11-28-es5-wave-00-balance-foundation.md)
- [Wave 01 hero and talents](../superpowers/plans/2026-11-28-es5-wave-01-hero-talent-balance.md)
- [Wave 02 monsters](../superpowers/plans/2026-11-28-es5-wave-02-monster-ecology.md)
- [Wave 03 bosses](../superpowers/plans/2026-11-28-es5-wave-03-boss-evolution.md)
- [Wave 04 difficulty and oaths](../superpowers/plans/2026-11-28-es5-wave-04-difficulty-oaths.md)
- [Wave 05 modes and Apex](../superpowers/plans/2026-11-28-es5-wave-05-endgame-modes.md)
- [Wave 06 new world](../superpowers/plans/2026-11-28-es5-wave-06-world-expansion.md)
- [Wave 07 economy](../superpowers/plans/2026-11-28-es5-wave-07-progression-economy.md)
- [Wave 08 QA](../superpowers/plans/2026-11-28-es5-wave-08-release-readiness.md)
- [TODO insert candidate](TODO-es5-proposed.md) — do not overwrite existing TODO.md.

This planning package is stored in the repository; [root TODO.md](../../TODO.md) is the authoritative work tracker. The candidate TODO file is retained for provenance, not a second live tracker. This bundle does not include game code or assets. Each future Stage branch requires accepted develop and authorization per ES4 scope; no umbrella branch required. `make verify` and CI only during implementation; no simulated results are claimed here.
