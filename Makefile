# Eclipse Survivors shortcuts. Run from the repository root.
.DEFAULT_GOAL := dev

PNPM ?= pnpm
NPM ?= npm
PIXI_DIR := experiments/pixijs-knight
PORT ?= 5173

.PHONY: setup-pixi dev-pixi dev-pixi-unlocked phone-pixi phone-pixi-unlocked test-pixi
# Vite loads the tracked .env in every mode (dev, test and production build).
# Do not export or hardcode VITE_ES4_HALL here; Vite also honors local/mode overrides.

# Like Skyline Rush, desktop dev runs against disposable Auth/Firestore emulators.
# Distinct demo projects and ports prevent accidental reuse of Skyline Rush or live data.
JAVA21_HOME := $(shell /usr/libexec/java_home -v 21+ 2>/dev/null)
WITH_EMULATORS := $(if $(JAVA21_HOME),PATH="$(JAVA21_HOME)/bin:$$PATH" )VITE_ES2_FIREBASE_EMULATOR=1 $(PNPM) dlx firebase-tools@15.34.1 emulators:exec --only auth,firestore
# A second dev server reuses emulators already listening on firebase.json's ports (auth 9199, firestore 8180)
# instead of failing on them; the client still picks its own demo project, and Vite moves off a taken PORT itself.
EMULATORS_UP = $(shell lsof -nPt -iTCP:9199 -sTCP:LISTEN >/dev/null && lsof -nPt -iTCP:8180 -sTCP:LISTEN >/dev/null && echo 1)
DEV_RUN = $(if $(EMULATORS_UP),VITE_ES2_FIREBASE_EMULATOR=1 sh -c,$(WITH_EMULATORS) --project $(1))

# embers=N pins the Twilight Embers (暮光餘燼) wallet on every page load: make dev embers=5000.
# Applied only by the Vite dev server (vite.config.ts devEmbers); builds never include it.
# Dev-server targets only: Vite inlines any exported VITE_* var into a build's import.meta.env.
ifdef embers
dev dev-unlocked phone phone-unlocked: export VITE_ES2_EMBERS := $(embers)
endif

.PHONY: setup dev dev-art dev-result dev-unlocked test-unlocked phone phone-unlocked build preview run test typecheck check-release verify deploy deploy-pages deploy-netlify help

# Install the exact locked dependencies on first use or after a manifest/lockfile change.
node_modules: package.json pnpm-lock.yaml
	$(PNPM) install --frozen-lockfile
	@touch node_modules

setup: node_modules ## Install dependencies from pnpm-lock.yaml

$(PIXI_DIR)/node_modules/.installed: $(PIXI_DIR)/package.json $(PIXI_DIR)/package-lock.json
	$(NPM) ci --prefix $(PIXI_DIR)
	@touch $@

setup-pixi: node_modules $(PIXI_DIR)/node_modules/.installed ## Install locked game and PixiJS dependencies

# Candidate directional art is explicitly enabled only for these DEV targets.
dev-pixi: setup-pixi ## Play Knight with PixiJS and eight-direction candidate art (opens browser)
	VITE_ES2_KNIGHT_PIXI=directional $(PNPM) dev --host localhost --port $(PORT) --open

dev-pixi-unlocked: export VITE_ES2_UNLOCKED := 1
dev-pixi-unlocked: dev-pixi ## PixiJS Knight with disposable unlocked progression

phone-pixi: setup-pixi ## Play PixiJS Knight over trusted LAN (open computer IP and PORT)
	VITE_ES2_KNIGHT_PIXI=directional $(PNPM) dev --host 0.0.0.0 --port $(PORT)

phone-pixi-unlocked: export VITE_ES2_UNLOCKED := 1
phone-pixi-unlocked: phone-pixi ## Phone PixiJS playtest with disposable unlocked progression

test-pixi: ## Run isolated rig, motion and frame-policy regression tests
	node --test $(PIXI_DIR)/pose.test.mjs $(PIXI_DIR)/motion.test.mjs $(PIXI_DIR)/rig.test.mjs $(PIXI_DIR)/frame-policy.test.mjs $(PIXI_DIR)/human-motion.test.mjs

dev: node_modules ## Start the game at localhost (auto-opens your browser; next free port if taken); PORT=5174, embers=N to override
	$(call DEV_RUN,demo-eclipse-survivors) '$(PNPM) dev --host localhost --port $(PORT) --open'

dev-art: node_modules ## Open categorized UI art QA (DEV only, no game save)
	$(PNPM) exec vite --host localhost --port $(PORT) --open /tests/es2/art-review/index.html

# Standalone, read-only QA entry: no engine, save, emulator or production entry.
dev-result: node_modules ## Open the real victory/defeat result animation preview with replay
	$(PNPM) exec vite --host localhost --port $(PORT) --open /tests/es2/result-preview/index.html

# Never use the unlocked flag for a production build. Engine guards it with import.meta.env.DEV.
dev-unlocked: node_modules ## Local playtest with unlocked progression, cosmetics and discoveries (disposable save); embers=N
	VITE_ES2_UNLOCKED=1 $(call DEV_RUN,demo-eclipse-survivors-unlocked) '$(PNPM) dev --host localhost --port $(PORT) --open'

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
	  $(PNPM) dev --host 0.0.0.0 --port $(PORT); \
	fi

phone-unlocked: export VITE_ES2_UNLOCKED := 1
phone-unlocked: phone ## Phone LAN playtest with disposable unlocked progression; supports [branch|off] [y=1]

build: node_modules ## Build the production site into dist/
	$(PNPM) build

preview: build ## Build and preview the production site locally
	$(PNPM) preview --host localhost --port 4173 --open

test: node_modules ## Run Vitest unit tests
	$(PNPM) test

typecheck: node_modules ## Run TypeScript checks
	$(PNPM) typecheck

check-release: node_modules ## Validate the release artifact
	$(PNPM) check-release

verify: node_modules ## Run unit tests, type checks, build, and release checks
	$(PNPM) test
	$(PNPM) typecheck
	$(PNPM) build
	$(PNPM) check-release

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
deploy-netlify: $(NETLIFY_GATE) ## Verify, then deploy local dist/ to Netlify production; skip_tests=1
	$(PNPM) --package=netlify-cli@27.19.0 dlx netlify deploy --prod --dir dist --site $(NETLIFY_SITE) --message "$$(git rev-parse --short HEAD)"

help: ## List available commands
	@awk -F':.*## ' '/^[a-z-]+:.*## /{printf "  %-16s %s\n", $$1, $$2}' $(MAKEFILE_LIST)
