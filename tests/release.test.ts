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
    expect(html).toMatch(/rel="manifest" href="manifest\.webmanifest"/)
    expect(html).toMatch(/<div id="app"><\/div>/)
  })
  it('waits for indexed Pages artifacts and tags only after successful deployment', () => {
    const workflow = read('.github/workflows/release.yml')
    expect(workflow).not.toMatch(/^\s+workflow_run:\s*$/m)
    expect(workflow).toContain('Wait for Pages artifact indexing')
    expect(workflow).toContain('actions: read')
    expect(workflow).toMatch(/needs:\s*deploy\n\s+if: inputs\.publish_release/)
    expect(workflow).toMatch(/options: \[vercel, github-pages, netlify\]\n\s+default: vercel/)
    expect(workflow).not.toMatch(/^  push:/m)
    expect(workflow).toContain("github.ref == 'refs/heads/main'")
    expect(workflow).toContain('vercel@68 deploy --prebuilt --prod')
    expect(workflow).toContain('gh release create')
  })
  it('merges the released main commit back into develop and stops on conflicts', () => {
    const job = read('.github/workflows/release.yml').split(/^  sync-develop:$/m)[1] ?? ''
    expect(job).toMatch(/needs:\s*release/)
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
    expect(read('src/game/render/es2/production-heroes.ts')).toContain('if (import.meta.env.DEV && enableSouthRunQA)')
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
