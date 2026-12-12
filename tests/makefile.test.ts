import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const cwd = process.cwd()
const make = (...args: string[]) =>
  execFileSync('make', ['--no-print-directory', '-n', ...args], { cwd, encoding: 'utf8' })

describe('Makefile development and release shortcuts', () => {
  it('starts the unlocked Firebase emulator playtest through its own targets', () => {
    expect(make('dev-unlocked')).toContain('VITE_ES2_UNLOCKED=1')
    expect(make('dev-unlocked')).toContain('pnpm dev')
    expect(make('test-unlocked')).toContain('VITE_ES2_UNLOCKED=1')
  })

  it('opens the formal ES5 edition by default and keeps the unlocked archive opt-in', () => {
    const command = make('dev', 'PORT=5174', 'PNPM=preview-pnpm')
    expect(command).toContain('preview-pnpm dev:es5 --edition --host localhost --port 5174 --bypass-lock --open')
    expect(command).not.toMatch(/emulators:exec|VITE_ES2_FIREBASE_EMULATOR=1|VITE_ES5_ARCHIVE_PREVIEW|VITE_ES2_UNLOCKED/)
    expect(make('dev-es5-qa', 'PORT=5174')).toContain('VITE_ES5_ARCHIVE_PREVIEW=1 pnpm dev:es5 --host localhost --port 5174 --bypass-lock --open')
    expect(make('PORT=5174', 'PNPM=preview-pnpm')).toBe(command)
    for (const target of ['dev-unlocked', 'build', 'deploy']) {
      expect(make(target)).not.toMatch(/dev:es5|VITE_ES5_INTEGRATED/)
    }
  })

  it('opens the rig QA URL in the dedicated desktop development target', () => {
    const command = make('dev-rig', 'PORT=5174')
    expect(command).toContain('pnpm dev --host localhost --port 5174 --bypass-lock --open "/?es4HeroRigQa=1"')
    expect(command).toContain('VITE_ES2_FIREBASE_EMULATOR=1')
    expect(command).not.toContain('VITE_ES2_UNLOCKED')
    for (const target of ['dev', 'dev-unlocked', 'build']) {
      expect(make(target)).not.toContain('es4HeroRigQa')
    }
  })

  it('opens Pixi scene QA alongside rigs without changing the other entry points', () => {
    const command = make('dev-pixi', 'PORT=5174', 'embers=5000')
    expect(command).toContain('pnpm dev --host localhost --port 5174 --bypass-lock --open "/?es4HeroRigQa=1&es4PixiSceneQa=1"')
    expect(command).toContain('VITE_ES2_FIREBASE_EMULATOR=1')
    expect(command).not.toContain('VITE_ES2_UNLOCKED')
    for (const target of ['dev', 'dev-rig', 'dev-unlocked', 'build', 'phone-rig']) {
      expect(make(target)).not.toContain('es4PixiSceneQa')
    }
  })

  it('opens the isolated result animation harness without unlocking or running emulators', () => {
    const command = make('dev-result', 'PORT=5174')
    expect(command).toContain('pnpm exec vite --host localhost --port 5174 --bypass-lock --open /tests/es2/result-preview/index.html')
    expect(command).not.toMatch(/VITE_ES2_UNLOCKED|emulators:exec/)
    expect(make('build')).not.toContain('result-preview')
    expect(readFileSync(resolve(cwd, 'scripts/check-release.mjs'), 'utf8')).toContain('data-result-preview-replay')
  })

  it('opens the standalone development art review without changing normal game startup', () => {
    const command = make('dev-art', 'PORT=5174')
    expect(command).toContain('pnpm exec vite --host localhost --port 5174 --bypass-lock --open /tests/es2/art-review/index.html')
    expect(command).not.toMatch(/VITE_ES2_UNLOCKED|emulators:exec/)
    expect(make('dev')).not.toContain('art-review/index.html')
    expect(make('build')).not.toContain('art-review/index.html')
  })

  it('serves the phone over the LAN, with an unlocked variant', () => {
    const phone = make('phone')
    expect(phone).toContain('0.0.0.0')
    expect(phone).toContain('phone_dev.py')
    const unlocked = readFileSync(resolve(cwd, 'Makefile'), 'utf8')
    expect(unlocked).toMatch(/phone-unlocked: export VITE_ES2_UNLOCKED := 1/)
  })

  it('serves the rig phone preview on a fixed LAN port with isolated progression', () => {
    const command = make('phone-rig', 'PORT=5191', 'PNPM=preview-pnpm')
    expect(command).toContain('?es4HeroRigQa=1')
    expect(command).toContain('VITE_ES2_FIREBASE_EMULATOR=1 VITE_ES2_UNLOCKED=1 preview-pnpm dev --host 0.0.0.0 --port 5191 --strictPort --bypass-lock')
    expect(command).not.toMatch(/--open|phone_dev\.py|emulators:exec/)
    expect(make('build')).not.toMatch(/es4HeroRigQa|VITE_ES2_UNLOCKED/)
  })

  it('passes embers=N to the Vite dev server only', () => {
    const makefile = readFileSync(resolve(cwd, 'Makefile'), 'utf8')
    const targets = makefile
      .match(/ifdef embers\n([^:\n]+): export VITE_ES2_EMBERS := \$\(embers\)\nendif/)?.[1]
      ?.split(/\s+/).sort()
    expect(targets).toEqual(['dev-es5-qa', 'dev-pixi', 'dev-rig', 'dev-unlocked', 'phone', 'phone-rig', 'phone-unlocked'])
    const config = readFileSync(resolve(cwd, 'vite.config.ts'), 'utf8')
    expect(config).toMatch(/command === 'serve' && raw !== undefined && process.env.VITE_ES5_EDITION !== '1'/)
    expect(config).toContain('node_modules/.vite-es5-edition')
    expect(config).toContain('node_modules/.vite-es5-qa')
  })

  it('builds, previews and verifies the same ES5 artifact used by release', () => {
    expect(make('build')).toContain('pnpm build:es5')
    expect(make('preview')).toContain('pnpm preview:es5')
    expect(make('check-release')).toContain('pnpm check-release --es5-edition')
    expect(make('verify')).toMatch(/pnpm build:es5[\s\S]*pnpm check-release --es5-edition/)
  })

  it('dispatches the existing locked main-branch Pages release workflow', () => {
    expect(make('deploy')).toContain('gh workflow run release.yml --ref main')
    expect(make('deploy')).not.toContain('VITE_ES2_UNLOCKED')
  })

  it('deploys the local build to Netlify behind the gate; skip_tests=1 skips only unit tests', () => {
    const full = make('deploy-netlify')
    expect(full).toContain('pnpm test')
    expect(full).toContain('netlify deploy --prod --dir dist-es5')
    expect(full).not.toContain('VITE_ES2_UNLOCKED')
    const skipped = make('deploy-netlify', 'skip_tests=1')
    expect(skipped).not.toContain('pnpm test')
    for (const step of ['pnpm typecheck', 'pnpm build:es5', 'pnpm check-release --es5-edition']) {
      expect(skipped.indexOf(step)).toBeGreaterThan(-1)
      expect(skipped.indexOf(step)).toBeLessThan(skipped.indexOf('netlify deploy'))
    }
    expect(make('deploy-netlify', 'skip_tests=0')).toContain('pnpm test')
  })
})
