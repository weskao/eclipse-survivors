# Release Process and Repository About

This project is a Vue 3 + TypeScript + Vite application built with pnpm as a multi-file static site in `dist/`. Its release process follows the core principle used by [Skyline Rush](https://github.com/weskao/skyline-rush): **verify first, deploy second, and finally confirm that the public URL loads the game**. GitHub Actions publishes the verified build to the selected host. Vercel is the default.

## GitHub repository information

- **Repository**: <https://github.com/weskao/eclipse-survivors>
- **Current visibility**: Public
- **Default branch**: `main`
- **Website URL**: <https://weskao.github.io/eclipse-survivors/>
- **Game entry point**: `index.html` (Vite entry point) → `src/main.ts`; build output is `dist/`

### Suggested GitHub About content

Use the following information in **About → Edit (gear icon)** on the right side of the repository homepage. **This document does not automatically update the GitHub About fields.**

**Description**

> A fantasy survival-action browser game with auto combat, evolving skills, dynamic weather, boss encounters, original music, and desktop/mobile controls.

**Website**

`https://weskao.github.io/eclipse-survivors/`

**Topics**

`survivor-game`, `browser-game`, `html5-game`, `javascript`, `canvas`, `fantasy-game`, `action-game`, `roguelite`, `offline-game`, `mobile-friendly`

## Production publishing

Use `/release` to select **Vercel (Recommended)**, **GitHub Pages** or **Netlify** before publishing a version. `--yes` selects Vercel.

- `make publish-vercel` (also `make deploy`) publishes remote `main` to Vercel.
- `make publish-github` publishes remote `main` to GitHub Pages.
- Add `PUBLISH_RELEASE=true` to either command to also create the versioned GitHub Release and sync `develop`. Select Netlify in the Actions workflow for a CI-gated Netlify release. The existing `make deploy-netlify` publishes the local checkout.
- The [release workflow](../.github/workflows/release.yml) checks out the dispatched `main` commit. It installs frozen dependencies, runs typecheck and unit tests, builds, validates the artifact, deploys to the selected platform and verifies the exact entry bundle on the public URL.
- For a versioned release, the workflow validates the version before deployment. After a successful deploy, it creates the tag and GitHub Release, then merges that commit back into `develop` with `--no-ff`. If `main` has advanced, a new release stops. A back-merge conflict fails the sync job with repair commands in its summary.
- Vercel requires Actions secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`, and an Actions variable `VERCEL_PRODUCTION_URL`. Netlify CI requires `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID`. GitHub Pages uses Actions as its publishing source. For a failed Pages attempt, dispatch a fresh run to avoid duplicate artifacts.

## ES4 branch build configuration

The tracked root `.env` sets `VITE_ES4_HALL=1` on the ES4 feature branch. Vite loads it for `pnpm build`, `make build`, `make verify`, `make deploy-netlify` and GitHub Actions builds of that checkout. Do not duplicate the flag in workflow environment settings. A production build shows the read-only ES4 preview; unlocked gameplay remains DEV-only. The `make publish-vercel` and `make publish-github` targets dispatch remote `main` and use its own configuration. Review the default before merging to develop.

## Development-only QA surfaces

- `pnpm dev` / `make dev` keep C104 reference boards, enemy/boss/biome and UI art inspection galleries, content showcase and explicitly enabled candidate previews available for review.
- `pnpm build` / `make build` exclude QA-only UI components, styles, original PNG/WebP contact sheets, and isolated review-only assets from `dist/`. Real compendium, achievements, canonical gameplay art, music and platform icons remain.
- QA galleries are tested against Vite DEV, not production preview. `pnpm check-release` rejects both copied and hashed review-only assets and QA UI code/styles before deployment. Never use query strings or CSS hiding as a substitute for excluding development modules from the release artifact.

## Versioned release

**Version progression (mandatory):** Each new published release advances one patch step from the latest published GitHub Release. Use `MAJOR.MINOR.PATCH`, with PATCH limited to 0–99. When PATCH is 99, increment MINOR by one and reset PATCH to 0. A release may instead step MINOR by one (`1.2.0 → 1.3.0`, PATCH reset to 0) when the owner chooses a feature release. Do not skip further versions, roll back, or automatically increment MAJOR. For example: `1.2.3 → 1.2.4 → … → 1.2.98 → 1.2.99 → 1.3.0 → 1.3.1`. Existing historical releases are not rewritten. The same version may be redeployed without creating a duplicate Release.

The release workflow verifies this rule against the latest published GitHub Release before building or deploying a versioned release. If the previous Release cannot be retrieved, the check fails rather than guessing. To check locally, run `node scripts/check-release-version.mjs v1.2.99 1.3.0`. The boundary and rejection cases run as part of `pnpm test`.

1. Confirm that the game features being announced are actually implemented in `src/`.
2. Update `CHANGELOG.md` to describe only features players can currently experience, in both Traditional Chinese and English.
   - Set the `version` in `package.json` to the upcoming release version (for example, `1.2.1` after `1.2.0`), following the mandatory progression above. Vite's `define` (`__APP_VERSION__`) displays this value in the version bar on the character selection screen.
   - The `version` in `package.json` must match the latest `## [x.y.z]` entry in `CHANGELOG.md`. A Vitest test enforces this, and `pnpm check-release` checks the built output in `dist/`.
   - Before committing, run `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm check-release` locally in that order, and ensure they all pass.
3. After the full checks pass, commit the version and changelog updates to `main` when authorized. Dispatch the release workflow on that pushed commit through `/release`.
4. For a new version, confirm that **Verify and publish Eclipse Survivors** deployed the selected platform, verified its live bundle and created the expected tag.
5. Confirm the new GitHub Release and tag point to the deployed commit. A skipped existing Release still belongs to the commit originally tagged for that version. See [GitHub Releases](https://github.com/weskao/eclipse-survivors/releases).
6. Confirm the sync-develop job merged the release into `develop`. If it failed on conflicts, merge `origin/main` into `develop` locally as its job summary shows.
7. On desktop and mobile, confirm starting an adventure, movement, the upgrade menu, sound effects, and pause work correctly.

## Deferred checks (re-check on the next release)

- **Hero production-art approval — skipped for the current release only.** The v1.3.0 release set `src/assets/es2/production/heroes/manifest.json` and its three hero entries to `approved` (see its `approvalNote`) without manual visual review. Before publishing the next version, confirm that approval is backed by real manual visual review (identity vs. canonical portrait, native 3× detail, all required facings/actions per `.claude/rules/character-art-3x.md`). If it is not, revert that status to `incomplete` / `pending-visual-review`. Do not carry this skip forward.
  - Owner deferred this check again for v1.3.1 and v1.3.2 (2026-11-29). Manual review is still outstanding; the next release must close or revert it.

## Troubleshooting

- The public URL returns 404: check that the Pages source is GitHub Actions, the latest deployment succeeded, and that workflow uploaded `dist/`.
- An Actions workflow fails: inspect the actual error logs in [Actions](https://github.com/weskao/eclipse-survivors/actions); do not claim the site is live.
- No background music: browsers usually require user interaction first. Click anywhere on the character selection screen to start the music, then select “Start Adventure” to switch to the battle music. Confirm that both the background music and sound effects toggles are set as expected.
- Important visual principle: design concept images must not be presented as real screenshots of the finished game.
