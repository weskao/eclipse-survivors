# ES5 planning package / 文件索引

Snapshot: 2026-11-28, ES4 HEAD `e561550c3473d175661d5c7d4552020c830a282f`. Documentation only, no gameplay changes. Owner decisions C/C/半開放章節 recorded; tuning proposals not measured or approved.

Current [integrated local playtest and campaign candidate evidence](evidence/integrated-campaign-local.md) records implementation without changing any public release gates.

## Play and release ES5

On `feature/es5-integrated`:

```sh
make dev           # full ES5 edition with real local progression
make dev-es5-qa    # unlocked playtest with test Embers and dossier preview
make preview       # compile and serve the production ES5 artifact
make verify        # tests, types, build and release asset guard
```

The expedition lobby exposes campaign, difficulty progression, evolved
enemies, mastery, hero trials, build training, endgame, Apex and Chapter III/IV
rehearsals. Campaign chapters still unlock from valid victories; rehearsals do
not count toward campaign progress. The production edition uses browser-local
progression and does not require a cloud account. Saves are scoped by browser
origin and do not replace existing wallet saves.

The regular `main` Pages release publishes the checked `dist-es5/` output
after the normal version bump and changelog entry. Feature branches only verify;
they do not publish. Legacy tooling can still use explicit `pnpm build`
(`dist/`), which excludes ES5-only content.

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

This planning package is stored in the repository; [root TODO.md](../../TODO.md) is the authoritative work tracker. The candidate TODO file is retained for provenance, not a second live tracker. The links above include historical planning documents; they do not activate or publish the current implementation.

## Terrain drawing comparison

The formal ES5 builds were compared in Chromium from a fresh Chapter II
(Celestial Outpost) at rest, with reduced motion and matching cameras.
The baseline was `8b4fe00`. The table counts only the terrain layer's
ground paint plus neutral collision rims; prop sprites and the live contact
cue still paint as before.

| Viewport | Ground paints before → after | Neutral rim strokes before → after | Visible obstacle bases |
|---|---:|---:|---:|
| 1440×900, DPR 1 | 16 → 1 | 13 → 1 | 13 → 13 |
| 390×844, DPR 3 | 8 → 1 | 5 → 1 | 5 → 5 |

The six cached base buffers went from **3.375 MiB** to **2.004 MiB** of raw
RGBA by trimming transparent margins, with the same texel scale and
world-space placement. The repeating ground pattern reuses the source
texture; it is not a new screen-sized backing buffer. The test also walks
into a real obstacle at desktop size on both builds. These are Canvas API
counts and buffer dimensions, not GPU draw calls, process memory or handset FPS.
