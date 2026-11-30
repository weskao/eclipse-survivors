# Hero Batch 50 — QA-only audit

Inspected HEAD: `ebba30f6a88812bad6518f27b5742f0db4251294`.

New eligible artwork: **0**. Generation returned promotional/QA graphics rather than standalone sprites. Rejected outputs are intentionally not committed. No runtime bindings or approvals changed.

Checks below are file-level only; they do not establish native detail, identity, handedness, foot anchors, animation continuity or production readiness.

| Batch | Candidate manifest | Declared frames | Status |
|---|---|---:|---|
| 44 | `src/assets/es2/production/heroes/crimson-paladin/candidates/run-w-keyframes-2026-11-28-batch-44/manifest.json` | 5 | QA_PENDING |
| 45 | `src/assets/es2/production/heroes/crimson-paladin/candidates/run-nw-keyframes-2026-11-28-batch-45/manifest.json` | 4 | QA_PENDING |
| 46 | Not found | — | MISSING |
| 47 | `src/assets/es2/production/heroes/spirit-summoner/candidates/run-n-keyframes-2026-11-28-batch-47/manifest.json` | 4 | QA_PENDING |
| 48 | `src/assets/es2/production/heroes/shadowblade/candidates/run-ne-keyframes-2026-11-28-batch-48/manifest.json` | 1 | QA_PENDING |

Batch 49 review archive: present. This archive is not eligible runtime art.

## File inspection results

### `src/assets/es2/production/heroes/crimson-paladin/candidates/run-w-keyframes-2026-11-28-batch-44/manifest.json`

- `native3x`: `unverified`; `runtimeApplied`: `False`; `sequenceComplete`: `False`.
- `run-west-battle-a01@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-west-battle-a01-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-west-battle-a02@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-west-battle-a02-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-west-battle-a03@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-west-battle-a03-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-west-battle-a04@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-west-battle-a04-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-west-battle-b01@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-west-battle-b01-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.

### `src/assets/es2/production/heroes/crimson-paladin/candidates/run-nw-keyframes-2026-11-28-batch-45/manifest.json`

- `native3x`: `unverified`; `runtimeApplied`: `False`; `sequenceComplete`: `False`.
- `run-northwest-battle-a01@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-northwest-battle-a01-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-northwest-battle-a02@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-northwest-battle-a02-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-northwest-battle-a03@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-northwest-battle-a03-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-northwest-battle-a04@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-northwest-battle-a04-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.

### `src/assets/es2/production/heroes/spirit-summoner/candidates/run-n-keyframes-2026-11-28-batch-47/manifest.json`

- `native3x`: `unverified`; `runtimeApplied`: `False`; `sequenceComplete`: `False`.
- `run-north-battle-a01@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-north-battle-a01-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-north-battle-a02@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-north-battle-a02-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-north-battle-a03@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-north-battle-a03-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-north-battle-a04@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-north-battle-a04-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.

### `src/assets/es2/production/heroes/shadowblade/candidates/run-ne-keyframes-2026-11-28-batch-48/manifest.json`

- `native3x`: `unverified`; `runtimeApplied`: `False`; `sequenceComplete`: `False`.
- `run-northeast-battle-a01@3x.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.
- `run-northeast-battle-a01-source.webp`: PASS: decoded WebP, alpha, SHA-256, dimensions.

## Remaining work

- Spirit Summoner NE: independently authored high-detail transparent keyframes; no upscaling.
- Crimson Paladin NE and other unfinished directions: inspect and replace only unsuitable candidates.
- Keep QA_PENDING until actual 1× gameplay, anchors, handedness, timing and continuity are validated.
- Runtime integration and relevant TDD/CI remain pending.

