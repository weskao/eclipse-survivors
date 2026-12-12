// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

describe('release metadata', () => {
  const latest = read('CHANGELOG.md').match(/^## \[([0-9]+\.[0-9]+\.[0-9]+)\]/m)?.[1]
  it('package.json version equals the newest CHANGELOG release (rendered as #gameVersion)', () => {
    expect(latest).toBeTruthy()
    expect((JSON.parse(read('package.json')) as { version: string }).version).toBe(latest)
    expect(__APP_VERSION__).toBe(latest)
  })
  it('the Vite entry keeps the share/install metadata and mounts the app', () => {
    const html = read('index.html')
    expect(html).toMatch(/<title>暮境遠征｜ECLIPSE SURVIVORS<\/title>/)
    expect(html).toMatch(/property="og:image"/)
    expect(html).toMatch(/rel="manifest" href="manifest\.webmanifest(?:\?v=\d+)?"/)
    expect(html).toMatch(/<div id="app"><\/div>/)
  })
  it('waits for indexed Pages artifacts and tags only after successful deployment', () => {
    const workflow = read('.github/workflows/release.yml')
    expect(workflow).not.toMatch(/^\s+workflow_run:\s*$/m)
    expect(workflow).toContain('Wait for Pages artifact indexing')
    expect(workflow).toContain('actions: read')
    expect(workflow).toMatch(/needs:\s*deploy/)
    expect(workflow).toContain('gh release create')
  })
  it('publishes only the exact checked ES5 artifact from main, including on manual dispatch', () => {
    const workflow = read('.github/workflows/release.yml')
    const deploy = workflow.split(/^  release:$/m)[0] ?? ''
    expect(deploy).toContain("if: github.ref == 'refs/heads/main'")
    expect(deploy).toContain('run: pnpm build:es5')
    expect(deploy).toContain('run: pnpm check-release --es5-edition')
    expect(deploy).toContain('path: dist-es5')
    expect(deploy).toContain('dist-es5/.nojekyll')
    expect(deploy.indexOf('node scripts/es5-release-browser.mjs')).toBeGreaterThan(deploy.indexOf('run: pnpm check-release --es5-edition'))
    expect(deploy.indexOf('node scripts/es5-release-browser.mjs')).toBeLessThan(deploy.indexOf('uses: actions/upload-pages-artifact'))
    expect(deploy).toContain('cmp -s')
    expect(deploy).not.toContain('VITE_ES2_FIREBASE_CONFIG')
  })
  it('merges the released main commit back into develop and stops on conflicts', () => {
    const job = read('.github/workflows/release.yml').split(/^  sync-develop:$/m)[1] ?? ''
    expect(job).toMatch(/needs:\s*release/)
    expect(job).toContain("if: github.event_name == 'push'")
    expect(job).toContain('contents: write')
    expect(job).toMatch(/git merge --no-ff .*"\$GITHUB_SHA"/)
    expect(job).toContain('git merge --abort')
    expect(job).toContain('git push origin HEAD:refs/heads/develop')
    // Conflicts must reach a human; never pick a side automatically.
    expect(job).not.toMatch(/-X\s*(ours|theirs)|--strategy-option|checkout --(ours|theirs)|--force/)
  })

})

describe('development-only art inspection does not enter release builds', () => {
  it('isolates all archive inspection UI and developer showcase at compile time', () => {
    const archive = read('src/components/es2/menu/Es2Archive.vue')
    // Inspection is isolated from the player archive even in DEV.
    expect(archive).not.toContain('Es2DevArtGallery')
    expect(archive).not.toContain('data-es2-ui-art-category')
    const review = read('tests/es2/art-review/main.ts')
    expect(review).toContain("import Es2DevArtGallery from")
    expect(review).toContain('if (import.meta.env.DEV)')
    expect(read('Makefile')).toContain('--open /tests/es2/art-review/index.html')
    expect(archive).not.toContain('data-es2-c104-gallery')
    expect(archive).not.toContain('data-es2-world-ui')
    expect(archive).toContain('data-es2-achievement-badge')
    expect(read('src/App.vue')).toContain("import.meta.env.DEV ? defineAsyncComponent(() => import('./components/ContentShowcase.vue')) : null")
    // Hero migration is now a build-time public feature flag, not archive UI.
    expect(read('src/game/render/es2/production-heroes.ts')).toContain('VITE_HERO_DIRECTIONAL_ANIMATIONS')
  })
  it('checks raw and hashed review-only assets and gallery code in dist before deployment', () => {
    const checker = read('scripts/check-release.mjs')
    expect(checker).toContain('recursive: true')
    expect(checker).toContain('QA-only asset must not ship')
    expect(checker).toContain('data-es2-c104-gallery')
    expect(checker).toContain('data-es2-world-ui')
    expect(checker).not.toContain('C104 display WebP')
    expect(read('vite.config.ts')).toContain('png|webp')
  })
})
