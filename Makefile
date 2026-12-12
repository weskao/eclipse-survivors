# Eclipse Survivors shortcuts. Run from the repository root.
.DEFAULT_GOAL := dev

PNPM ?= pnpm
PORT ?= 5173

# Vite loads the tracked .env in every mode (dev, test and production build).
# Do not export or hardcode VITE_ES4_HALL here; Vite also honors local/mode overrides.

# Desktop emulator targets run against disposable Auth/Firestore projects.
# Distinct demo projects and ports prevent accidental reuse of Skyline Rush or live data.
JAVA21_HOME := $(shell /usr/libexec/java_home -v 21+ 2>/dev/null)
WITH_EMULATORS := $(if $(JAVA21_HOME),PATH="$(JAVA21_HOME)/bin:$$PATH" )VITE_ES2_FIREBASE_EMULATOR=1 $(PNPM) dlx firebase-tools@15.34.1 emulators:exec --only auth,firestore
# A second dev server reuses emulators already listening on firebase.json's ports (auth 9199, firestore 8180)
# instead of failing on them; the client still picks its own demo project, and Vite moves off a taken PORT itself.
# Vite 8.4+ explicitly allows parallel local dev/QA servers with --bypass-lock; never use strictPort here.
EMULATORS_UP = $(shell lsof -nPt -iTCP:9199 -sTCP:LISTEN >/dev/null && lsof -nPt -iTCP:8180 -sTCP:LISTEN >/dev/null && echo 1)
DEV_RUN = $(if $(EMULATORS_UP),VITE_ES2_FIREBASE_EMULATOR=1 sh -c,$(WITH_EMULATORS) --project $(1))

# embers=N overrides the local Twilight Embers (暮光餘燼) balance for supported playtests.
# Applied only by the Vite dev server (vite.config.ts devEmbers); builds never include it.
# Dev-server targets only: Vite inlines any exported VITE_* var into a build's import.meta.env.
ifdef embers
dev-es5-qa dev-rig dev-pixi dev-unlocked phone phone-unlocked phone-rig: export VITE_ES2_EMBERS := $(embers)
endif

.PHONY: setup dev dev-es5-qa dev-rig dev-pixi dev-art dev-result dev-hero-skills dev-unlocked test-unlocked phone phone-unlocked phone-rig build build-es5 preview preview-es5 run test typecheck check-release verify deploy deploy-pages deploy-netlify brand-icons help

# Install the exact locked dependencies on first use or after a manifest/lockfile change.
node_modules: package.json pnpm-lock.yaml
	$(PNPM) install --frozen-lockfile
	@touch node_modules

setup: node_modules ## Install dependencies from pnpm-lock.yaml

dev: node_modules ## Open the full ES5 edition with normal progression; PORT=5174 to override
	$(PNPM) dev:es5 --edition --host localhost --port $(PORT) --bypass-lock --open

dev-es5-qa: node_modules ## Open unlocked ES5 and inspect all dossiers with a disposable save; embers=N
	VITE_ES5_ARCHIVE_PREVIEW=1 $(PNPM) dev:es5 --host localhost --port $(PORT) --bypass-lock --open

dev-rig: node_modules ## Start DEV Battle rig QA for heroes, bosses and enemies; supports PORT and embers overrides
	$(call DEV_RUN,demo-eclipse-survivors) '$(PNPM) dev --host localhost --port $(PORT) --bypass-lock --open "/?es4HeroRigQa=1"'

dev-pixi: node_modules ## Preview DEV Battle rigs and PixiJS weather lighting together
	$(call DEV_RUN,demo-eclipse-survivors) '$(PNPM) dev --host localhost --port $(PORT) --bypass-lock --open "/?es4HeroRigQa=1&es4PixiSceneQa=1"'

dev-art: node_modules ## Open categorized UI art QA (DEV only, no game save)
	$(PNPM) exec vite --host localhost --port $(PORT) --bypass-lock --open /tests/es2/art-review/index.html

# Standalone, read-only QA entry: no engine, save, emulator or production entry.
dev-result: node_modules ## Open the real victory/defeat result animation preview with replay
	$(PNPM) exec vite --host localhost --port $(PORT) --bypass-lock --open /tests/es2/result-preview/index.html

dev-hero-skills: node_modules ## Preview all six heroes, mastery ranks, level-up stages and Q HUD (DEV only)
	$(PNPM) exec vite --host localhost --port $(PORT) --bypass-lock --open /tests/es2/hero-skill-preview/index.html

# Never use the unlocked flag for a production build. Engine guards it with import.meta.env.DEV.
dev-unlocked phone-unlocked: export VITE_ES5_ARCHIVE_PREVIEW := 1

dev-unlocked: node_modules ## Local playtest with unlocked progression, cosmetics and discoveries (disposable save); embers=N
	VITE_ES2_UNLOCKED=1 $(call DEV_RUN,demo-eclipse-survivors-unlocked) '$(PNPM) dev --host localhost --port $(PORT) --bypass-lock --open'

test-unlocked: dev-unlocked ## Alias for the unlocked local playtest

# Reuse Skyline Rush's personal phone-dev skill where installed (branch menu, off and y=1).
# Without that skill, normal phone playtesting still works over the local Wi-Fi network.
PHONE_DEV := $(HOME)/.claude/skills/phone-dev/scripts/phone_dev.py
PHONE_BRANCH := $(filter-out phone phone-unlocked,$(MAKECMDGOALS))
ifneq ($(filter phone phone-unlocked,$(MAKECMDGOALS)),)
ifneq ($(PHONE_BRANCH),)
$(eval $(PHONE_BRANCH):;@:)
endif
endif

phone: export VITE_ES2_FIREBASE_EMULATOR := 0
phone: node_modules ## Phone LAN server; with phone-dev skill: make phone [branch|off] [y=1] [embers=N]
	@if [ -f "$(PHONE_DEV)" ]; then \
	  python3 "$(PHONE_DEV)" $(if $(filter off,$(PHONE_BRANCH)),--off,--interactive $(if $(y),--yes) $(if $(PHONE_BRANCH),--branch "$(PHONE_BRANCH)")); \
	elif [ -n "$(PHONE_BRANCH)" ]; then \
	  echo "make phone $(PHONE_BRANCH) requires $(PHONE_DEV); plain make phone works without it."; exit 1; \
	else \
	  echo "Serving Eclipse Survivors on this computer's LAN (Ctrl+C to stop; trusted Wi-Fi only)."; \
	  $(PNPM) dev --host 0.0.0.0 --port $(PORT) --bypass-lock; \
	fi

phone-unlocked: export VITE_ES2_UNLOCKED := 1
phone-unlocked: phone ## Phone LAN playtest with disposable unlocked progression; supports [branch|off] [y=1]

# Force local/disposable progression and bypass the optional branch-switching helper.
# Emulator mode deliberately leaves Firebase unavailable on LAN IPs.
phone-rig: node_modules ## Serve the unlocked DEV rig on trusted Wi-Fi; use the Network URL plus ?es4HeroRigQa=1
	@echo 'Trusted Wi-Fi only. On the phone, open the Network URL below and append ?es4HeroRigQa=1 (Ctrl+C to stop).'
	VITE_ES2_FIREBASE_EMULATOR=1 VITE_ES2_UNLOCKED=1 $(PNPM) dev --host 0.0.0.0 --port $(PORT) --strictPort --bypass-lock

build: build-es5 ## Build the production ES5 site into dist-es5/

build-es5: node_modules ## Build the production ES5 site without publishing
	$(PNPM) build:es5

preview: preview-es5 ## Build and preview the same ES5 artifact that ships

preview-es5: build-es5 ## Play the built ES5 edition locally without signing in
	$(PNPM) preview:es5 --host localhost --port 4173 --open

test: node_modules ## Run Vitest unit tests
	$(PNPM) test

typecheck: node_modules ## Run TypeScript checks
	$(PNPM) typecheck

check-release: node_modules ## Validate the release artifact
	$(PNPM) check-release --es5-edition

verify: node_modules ## Run unit tests, type checks, build, and release checks
	$(PNPM) test
	$(PNPM) typecheck
	$(PNPM) build:es5
	$(PNPM) check-release --es5-edition

run: verify ## Alias for the complete local verification gate

# Reuse the existing main-only Pages workflow. This does not publish the current feature branch.
# Requires an authenticated GitHub CLI (gh auth login); calling this is an explicit deploy action.
deploy: ## Dispatch the existing GitHub Pages verification/deployment workflow on remote main
	gh workflow run release.yml --ref main

deploy-pages: deploy ## Alias for make deploy

# Deploys the local working tree (any branch) after the full gate; auth comes from `netlify login`.
NETLIFY_SITE ?= eclipse-survivors.netlify.app
# skip_tests=1 drops only the unit tests (e.g. a pending manual art gate); typecheck, build and
# check-release still run before publishing.
NETLIFY_GATE := $(if $(filter 1,$(skip_tests)),typecheck build check-release,verify)
deploy-netlify: $(NETLIFY_GATE) ## Verify, then deploy local dist-es5/ to Netlify production; skip_tests=1
	$(PNPM) --package=netlify-cli@27.19.0 dlx netlify deploy --prod --dir dist-es5 --site $(NETLIFY_SITE) --message "$$(git rev-parse --short HEAD)"

brand-icons: ## Regenerate all platform icons
	uv run --no-project --with Pillow==11.1.0 python -c 'import runpy; from pathlib import Path; runpy.run_path("scripts/export-brand-assets.py")["render_install_icons"](Path("assets"))'

help: ## List available commands
	@awk -F':.*## ' '/^[a-z-]+:.*## /{printf "  %-16s %s\n", $$1, $$2}' $(MAKEFILE_LIST)
