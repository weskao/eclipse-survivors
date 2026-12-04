// @vitest-environment jsdom
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HERO_CANDIDATE_ATLASES } from './hero-candidate-atlas'
import { mountHeroCandidatePreview } from './hero-candidate-preview'

const previewFixture = '<p id="candidate-summary"></p><button id="pause"></button><button id="step-prev"></button><button id="step-next"></button><button id="background-toggle"></button><button id="scale-toggle"></button><output id="frame-status"></output><main id="grid"></main>'

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

describe('ES2 candidate review inventory', () => {
  it('preserves the uploaded NW WebP and does not waive the manifest review gate', () => {
    const dir = resolve(process.cwd(), 'src/assets/es2/production/heroes/spirit-summoner/candidates/nw-2026-11-24-batch-6')
    const m = JSON.parse(readFileSync(resolve(dir, 'manifest.json'), 'utf8'))
    const atlas = readFileSync(resolve(dir, 'run-nw-4frames@3x.webp'))
    expect(createHash('sha256').update(atlas).digest('hex')).toBe(m.webpSHA256)
    expect(atlas.length).toBe(m.bytes)
    expect(m.atlasPixels).toEqual([1536, 1536])
    expect(m.outputCellPixels).toEqual([768, 768])
    expect(m.frameCount).toBe(4)
    expect(m.eligibleForDevWiring).toBe(false)
    expect(m.qaGameplayApplied).toBe(false)
    expect(m.runtimeApplied).toBe(false)
    expect(m.status).toBe('QA_PENDING')
  })

  it('preserves Batch 23 recovery and Batch 24, 25 and 26 East run art as review-only assets', () => {
    for (const [hero, folder] of [
      ['shadowblade', 'run-e-2026-11-26-batch-24'],
      ['spirit-summoner', 'run-e-2026-11-26-batch-25'],
      ['shadowblade', 'run-e-2026-11-26-batch-26'],
      ['spirit-summoner', 'run-e-2026-11-26-batch-26'],
      ['crimson-paladin', 'run-e-2026-11-26-batch-26'],
      ['crimson-paladin', 'recovery-se-2026-11-26-batch-23'],
      ['spirit-summoner', 'recovery-se-2026-11-26-batch-23'],
      ['shadowblade', 'recovery-e-2026-11-26-batch-23'],
    ]) {
      const dir = resolve(process.cwd(), 'src/assets/es2/production/heroes', hero!, 'candidates', folder!)
      const m = JSON.parse(readFileSync(resolve(dir, 'manifest.json'), 'utf8'))
      const atlas = readFileSync(resolve(dir, folder!.replace(/-2026-.*$/, '') + '-4frames@3x.webp'))
      const source = readFileSync(resolve(dir, 'source.webp'))
      expect(createHash('sha256').update(atlas).digest('hex')).toBe(m.webpSHA256)
      expect(createHash('sha256').update(source).digest('hex')).toBe(m.sourceSHA256)
      expect(atlas.length).toBe(m.bytes)
      expect(m.atlasPixels).toEqual([1536, 1536])
      expect(m.frameCount).toBe(4)
      expect(m.status).toBe('QA_PENDING')
      expect(m.eligibleForDevWiring).toBe(false)
      expect(m.qaGameplayApplied).toBe(false)
      expect(m.runtimeApplied).toBe(false)
      expect(HERO_CANDIDATE_ATLASES.some(c => c.url.includes('/' + folder + '/'))).toBe(false)
    }
  })

  it.each([
    ['shadowblade', 'attack-e-keyframes-2026-11-26-batch-27', ['slash-key-a', 'recovery-key-a']],
    ['spirit-summoner', 'attack-e-keyframes-2026-11-26-batch-28', ['cast-release-key-a']],
    ['crimson-paladin', 'attack-e-keyframes-2026-11-26-batch-29', ['windup-key-a', 'strike-key-a', 'recovery-key-a']],
    ['spirit-summoner', 'attack-e-keyframes-2026-11-27-batch-31', ['cast-windup-identity-b']],
    ['shadowblade', 'attack-e-keyframes-2026-11-27-batch-32', ['windup-identity-a']],
    ['crimson-paladin', 'special-e-keyframes-2026-11-27-batch-33', ['barrier-guard-identity-a']],
    ['shadowblade', 'special-e-keyframes-2026-11-27-batch-34', ['stealth-prepare-identity-a']],
    ['spirit-summoner', 'special-e-keyframes-2026-11-27-batch-35', ['summon-recovery-identity-a']],
    ['shadowblade', 'special-e-keyframes-2026-11-27-batch-36', ['stealth-strike-identity-a', 'stealth-low-transition-identity-a', 'stealth-recovery-identity-a']],
    ['spirit-summoner', 'special-e-keyframes-2026-11-27-batch-36', ['summon-release-identity-a']],
    ['crimson-paladin', 'special-e-keyframes-2026-11-27-batch-36', ['barrier-counterstrike-identity-a']],
    ['shadowblade', 'special-s-keyframes-2026-11-27-batch-37', ['stealth-kneel-rise-identity-a']],
    ['shadowblade', 'idle-se-keyframes-2026-11-27-batch-37', ['ready-standing-identity-a']],
    ['spirit-summoner', 'special-e-keyframes-2026-11-27-batch-38', ['summon-forward-identity-b']],
    ['spirit-summoner', 'attack-w-keyframes-2026-11-27-batch-38', ['cast-forward-identity-b']],
    ['crimson-paladin', 'special-e-keyframes-2026-11-27-batch-39', ['barrier-release-identity-a']],
    ['crimson-paladin', 'special-w-keyframes-2026-11-27-batch-39', ['barrier-guard-identity-b']],
    ['crimson-paladin', 'special-s-keyframes-2026-11-27-batch-40', ['barrier-brace-identity-a']],
    ['crimson-paladin', 'run-se-keyframes-2026-11-27-batch-40', ['run-launch-identity-a']],
    ['spirit-summoner', 'run-w-keyframes-2026-11-28-batch-42', ['run-west-stride-identity-a']],
    ['spirit-summoner', 'run-nw-keyframes-2026-11-28-batch-42', ['run-northwest-stride-identity-a']],
    ['shadowblade', 'run-w-keyframes-2026-11-28-batch-43', ['run-west-lunge-identity-a', 'run-west-long-stride-identity-a']],
    ['shadowblade', 'run-nw-keyframes-2026-11-28-batch-43', ['run-northwest-stride-identity-a']],
    ['spirit-summoner', 'run-w-keyframes-2026-11-28-batch-43', ['run-west-long-stride-identity-b']],
    ['spirit-summoner', 'run-nw-keyframes-2026-11-28-batch-43', ['run-northwest-staff-back-identity-b']],
  ] as const)('preserves %s independent keyframes and their review-only gate', (hero, folder, expectedKeys) => {
    const dir = resolve(process.cwd(), 'src/assets/es2/production/heroes', hero, 'candidates', folder)
    const m = JSON.parse(readFileSync(resolve(dir, 'manifest.json'), 'utf8'))
    expect(m.status).toBe('QA_PENDING')
    expect(m.eligibleForDevWiring).toBe(false)
    expect(m.runtimeApplied).toBe(false)
    expect(m.qaGameplayApplied).toBe(false)
    expect(m.sequenceComplete).toBe(false)
    expect(m.continuousSequence).toBe(false)
    expect(m.frames.map((f: { id: string }) => f.id)).toEqual(expectedKeys)
    for (const f of m.frames) {
      const image = readFileSync(resolve(dir, f.file))
      const source = readFileSync(resolve(dir, f.sourceFile))
      expect(createHash('sha256').update(image).digest('hex')).toBe(f.webpSHA256)
      expect(createHash('sha256').update(source).digest('hex')).toBe(f.sourceSHA256)
      expect(f.outputCellPixels).toEqual([768, 768])
    }
    expect(HERO_CANDIDATE_ATLASES.some(c => c.url.includes('/' + folder + '/'))).toBe(false)
  })

  it('describes the real committed East/South candidate count in its accessible preview', () => {
    const html = readFileSync(resolve(process.cwd(), 'src/game/render/es2/hero-candidate-preview.html'), 'utf8')
    expect(html).toContain('id="candidate-summary"')
    expect(html).toContain('mountHeroCandidatePreview()')
    expect(html).not.toMatch(/Ten candidate|Nine panels|one Shadowblade panel/)

    document.body.innerHTML = previewFixture
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const requestFrame = vi.fn(() => 1)
    vi.stubGlobal('requestAnimationFrame', requestFrame)
    mountHeroCandidatePreview()

    const east = HERO_CANDIDATE_ATLASES.filter(asset => asset.direction === 'E').length
    const south = HERO_CANDIDATE_ATLASES.filter(asset => asset.direction === 'S').length
    const summary = document.querySelector('#candidate-summary')?.textContent ?? ''
    expect(summary).toContain(`${HERO_CANDIDATE_ATLASES.length} local WebP candidates`)
    expect(summary).toContain(`${east} East-facing`)
    expect(summary).toContain(`${south} South-facing`)
    expect(summary).toContain('6 diagonal four-frame strips')
    expect(summary).toContain('8 northern and 1 West four-frame strips')
    expect(summary).toContain('24 additional pending atlases')
    expect(document.querySelector('#grid')?.getAttribute('aria-label'))
      .toBe(`${HERO_CANDIDATE_ATLASES.length + 57} candidate review panels`)
    expect(document.querySelectorAll('#grid article')).toHaveLength(HERO_CANDIDATE_ATLASES.length + 57)
    expect(summary).toContain('31 independent keyframes')
    const keys = [...document.querySelectorAll<HTMLElement>('[data-review-kind="pending-keyframe"]')]
    expect(keys.map(article => article.dataset.keyframe)).toEqual(['slash-key-a', 'recovery-key-a', 'cast-release-key-a', 'windup-key-a', 'strike-key-a', 'recovery-key-a', 'cast-windup-identity-b', 'windup-identity-a', 'barrier-guard-identity-a', 'stealth-prepare-identity-a', 'summon-recovery-identity-a', 'stealth-strike-identity-a', 'stealth-low-transition-identity-a', 'stealth-recovery-identity-a', 'summon-release-identity-a', 'barrier-counterstrike-identity-a', 'stealth-kneel-rise-identity-a', 'ready-standing-identity-a', 'summon-forward-identity-b', 'cast-forward-identity-b', 'barrier-release-identity-a', 'barrier-guard-identity-b', 'barrier-brace-identity-a', 'run-launch-identity-a', 'run-west-stride-identity-a', 'run-northwest-stride-identity-a', 'run-west-lunge-identity-a', 'run-west-long-stride-identity-a', 'run-northwest-stride-identity-a', 'run-west-long-stride-identity-b', 'run-northwest-staff-back-identity-b'])
    for (const [folder, label] of [
      ['special-s-keyframes-2026-11-27-batch-37', 'shadowblade · SPECIAL · S'],
      ['idle-se-keyframes-2026-11-27-batch-37', 'shadowblade · IDLE · SE'],
    ] as const) {
      const panels = keys.filter(article => article.dataset.candidateFolder === folder)
      expect(panels).toHaveLength(1)
      expect(panels[0]?.querySelector('h2')?.textContent).toContain(label)
    }
    for (const [folder, label] of [
      ['special-e-keyframes-2026-11-27-batch-38', 'spirit-summoner · SPECIAL · E'],
      ['attack-w-keyframes-2026-11-27-batch-38', 'spirit-summoner · ATTACK · W'],
    ] as const) {
      const panels = keys.filter(article => article.dataset.candidateFolder === folder)
      expect(panels).toHaveLength(1)
      expect(panels[0]?.querySelector('h2')?.textContent).toContain(label)
    }
    for (const [folder, direction] of [
      ['special-e-keyframes-2026-11-27-batch-39', 'E'],
      ['special-w-keyframes-2026-11-27-batch-39', 'W'],
    ] as const) {
      const panels = keys.filter(article => article.dataset.candidateFolder === folder)
      expect(panels).toHaveLength(1)
      expect(panels[0]?.querySelector('h2')?.textContent).toContain('crimson-paladin · SPECIAL · ' + direction)
      expect(panels[0]?.querySelector('canvas')?.dataset.mirrored).toBe('false')
    }
    for (const [folder, label] of [
      ['special-s-keyframes-2026-11-27-batch-40', 'crimson-paladin · SPECIAL · S'],
      ['run-se-keyframes-2026-11-27-batch-40', 'crimson-paladin · RUN · SE'],
    ] as const) {
      const panels = keys.filter(article => article.dataset.candidateFolder === folder)
      expect(panels).toHaveLength(1)
      expect(panels[0]?.querySelector('h2')?.textContent).toContain(label)
      expect(panels[0]?.querySelector('canvas')?.dataset.mirrored).toBe('false')
    }
    for (const [hero, folder, direction, count] of [
      ['spirit-summoner', 'run-w-keyframes-2026-11-28-batch-42', 'W', 1],
      ['spirit-summoner', 'run-nw-keyframes-2026-11-28-batch-42', 'NW', 1],
      ['shadowblade', 'run-w-keyframes-2026-11-28-batch-43', 'W', 2],
      ['shadowblade', 'run-nw-keyframes-2026-11-28-batch-43', 'NW', 1],
      ['spirit-summoner', 'run-w-keyframes-2026-11-28-batch-43', 'W', 1],
      ['spirit-summoner', 'run-nw-keyframes-2026-11-28-batch-43', 'NW', 1],
    ] as const) {
      const panels = keys.filter(article => article.dataset.candidateFolder === folder &&
        article.querySelector('h2')?.textContent?.startsWith(hero + ' · RUN · ' + direction))
      expect(panels).toHaveLength(count)
      expect(panels.every(article => article.querySelector('canvas')?.dataset.mirrored === 'false')).toBe(true)
    }
    const batch36 = keys.filter(article => article.dataset.candidateFolder === 'special-e-keyframes-2026-11-27-batch-36')
    expect(batch36).toHaveLength(5)
    for (const [hero, count] of [['shadowblade', 3], ['spirit-summoner', 1], ['crimson-paladin', 1]] as const) {
      expect(batch36.filter(article => article.querySelector('h2')?.textContent?.startsWith(hero + ' · SPECIAL · E'))).toHaveLength(count)
    }
    const summonRecovery = keys.filter(article => article.dataset.candidateFolder === 'special-e-keyframes-2026-11-27-batch-35')
    expect(summonRecovery).toHaveLength(1)
    expect(summonRecovery[0]?.querySelector('h2')?.textContent).toContain('spirit-summoner · SPECIAL · E')
    const stealth = keys.filter(article => article.dataset.candidateFolder === 'special-e-keyframes-2026-11-27-batch-34')
    expect(stealth).toHaveLength(1)
    expect(stealth[0]?.querySelector('h2')?.textContent).toContain('shadowblade · SPECIAL · E')
    const windup = keys.filter(article => article.dataset.candidateFolder === 'attack-e-keyframes-2026-11-27-batch-32')
    expect(windup).toHaveLength(1)
    expect(windup[0]?.querySelector('h2')?.textContent).toContain('shadowblade · ATTACK · E')
    const barrier = keys.filter(article => article.dataset.candidateFolder === 'special-e-keyframes-2026-11-27-batch-33')
    expect(barrier).toHaveLength(1)
    expect(barrier[0]?.querySelector('h2')?.textContent).toContain('crimson-paladin · SPECIAL · E')
    const identityReview = keys.filter(article => article.dataset.candidateFolder === 'attack-e-keyframes-2026-11-27-batch-31')
    expect(identityReview).toHaveLength(1)
    expect(identityReview[0]?.querySelector('h2')?.textContent).toContain('spirit-summoner · ATTACK · E')
    expect(keys[2]?.dataset.candidateFolder).toBe('attack-e-keyframes-2026-11-26-batch-28')
    expect(keys[2]?.querySelector('h2')?.textContent).toContain('spirit-summoner · ATTACK · E')
    const paladinKeys = keys.filter(article => article.dataset.candidateFolder === 'attack-e-keyframes-2026-11-26-batch-29')
    expect(paladinKeys).toHaveLength(3)
    expect(paladinKeys.every(article => article.querySelector('h2')?.textContent?.startsWith('crimson-paladin · ATTACK · E'))).toBe(true)
    expect(keys.every(article => article.querySelector('h2')?.textContent?.includes('1 frame'))).toBe(true)
    expect(keys.every(article => article.querySelector('canvas')?.dataset.mirrored === 'false')).toBe(true)
    const pending = [...document.querySelectorAll<HTMLElement>('[data-review-kind="pending-atlas"]')]
    expect(pending).toHaveLength(24)
    const expectedPending = ["spirit-summoner · RUN · W","spirit-summoner · RUN · NW","crimson-paladin · RUN · W","crimson-paladin · RUN · NW","crimson-paladin · RUN · NE","shadowblade · HURT · SE","shadowblade · DEATH · SE","shadowblade · VICTORY · SE","spirit-summoner · HURT · SE","spirit-summoner · DEATH · SE","spirit-summoner · VICTORY · SE","crimson-paladin · HURT · SE","crimson-paladin · DEATH · SE","crimson-paladin · VICTORY · SE","crimson-paladin · SPECIAL · SE","spirit-summoner · IDLE · NW","shadowblade · RUN · E","spirit-summoner · RUN · E","crimson-paladin · RUN · E","crimson-paladin · RECOVERY · SE","spirit-summoner · RECOVERY · SE","shadowblade · RECOVERY · E"]
    for (const name of expectedPending) {
      expect(pending.some(article => article.querySelector('h2')?.textContent?.startsWith(name))).toBe(true)
    }
    const batch26 = pending.filter(article => article.dataset.candidateFolder === 'run-e-2026-11-26-batch-26')
    expect(batch26).toHaveLength(3)
    for (const hero of ['shadowblade', 'spirit-summoner', 'crimson-paladin']) {
      expect(batch26.some(article => article.querySelector('h2')?.textContent?.startsWith(hero + ' · RUN · E'))).toBe(true)
    }
    expect(pending.every(article => article.querySelector('canvas')?.dataset.mirrored === 'false')).toBe(true)
    const authored = document.querySelector<HTMLElement>('[data-review-kind="batch-6-nw"]')
    const reflected = document.querySelector<HTMLElement>('[data-review-kind="ne-reflected-nw"]')
    expect(authored?.textContent).toContain('NW')
    expect(reflected?.textContent).toContain('NW')
    expect(authored?.querySelector('canvas')?.dataset.mirrored).toBe('false')
    expect(reflected?.querySelector('canvas')?.dataset.mirrored).toBe('true')
    expect(HERO_CANDIDATE_ATLASES.some(c => c.url.includes('/nw-2026-11-24-batch-6/'))).toBe(false)
    // Reduced-motion QA must stay paused without an infinite 60fps redraw loop.
    expect(requestFrame).not.toHaveBeenCalled()
    expect(document.querySelector('#frame-status')?.textContent).toBe('Frame 1 / 4')
    document.querySelector<HTMLButtonElement>('#step-next')!.click()
    expect(document.querySelector('#frame-status')?.textContent).toBe('Frame 2 / 4')
    expect(document.querySelector('#pause')?.getAttribute('aria-pressed')).toBe('true')
    document.querySelector<HTMLButtonElement>('#step-prev')!.click()
    expect(document.querySelector('#frame-status')?.textContent).toBe('Frame 1 / 4')
    document.querySelector<HTMLButtonElement>('#background-toggle')!.click()
    expect(document.querySelector('#grid')?.getAttribute('data-contrast')).toBe('light')
    document.querySelector<HTMLButtonElement>('#scale-toggle')!.click()
    expect(document.querySelector('#grid')?.getAttribute('data-scale')).toBe('1x')
    expect([...document.querySelectorAll<HTMLCanvasElement>('#grid canvas')].every(c => c.width === 147 && c.height === 147)).toBe(true)
    expect(requestFrame).not.toHaveBeenCalled()
  })

  it('mounts independent review fixtures without leaking panels into the next fixture', () => {
    const previousUrl = window.location.href
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const requestFrame = vi.fn(() => 1)
    vi.stubGlobal('requestAnimationFrame', requestFrame)
    try {
      for (const group of ['shadowblade-SW', 'spirit-summoner-SW']) {
        window.history.replaceState(null, '', '?runReview=' + group)
        document.body.innerHTML = previewFixture
        mountHeroCandidatePreview()
        const panels = [...document.querySelectorAll<HTMLElement>('#grid article')]
        expect(panels.length).toBeGreaterThan(0)
        expect(panels.every(panel => panel.querySelector('h2')?.textContent?.startsWith(group.replace('-SW', ' · RUN · SW')))).toBe(true)
        expect(document.querySelector('#grid')?.getAttribute('aria-label')).toBe(`${panels.length} candidate review panels`)
      }
      expect(requestFrame).not.toHaveBeenCalled()
    } finally {
      window.history.replaceState(null, '', previousUrl)
    }
  })

  it.each([
    ['shadowblade-SW', 'shadowblade · RUN · SW', 10],
    ['spirit-summoner-SW', 'spirit-summoner · RUN · SW', 16],
    ['crimson-paladin-SW', 'crimson-paladin · RUN · SW', 10],
    ['crimson-paladin-N', 'crimson-paladin · RUN · N', 12],
  ] as const)('opens %s independent candidates without mixing in runtime atlases', (group, label, minimum) => {
    const previousUrl = window.location.href
    window.history.replaceState(null, '', '?runReview=' + group)
    document.body.innerHTML = previewFixture
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const requestFrame = vi.fn(() => 1)
    vi.stubGlobal('requestAnimationFrame', requestFrame)
    try {
      mountHeroCandidatePreview()
      const panels = [...document.querySelectorAll<HTMLElement>('#grid article')]
      expect(panels.length).toBeGreaterThanOrEqual(minimum)
      expect(panels.every(p => p.dataset.reviewKind === 'pending-keyframe')).toBe(true)
      expect(panels.every(p => p.querySelector('h2')?.textContent?.startsWith(label))).toBe(true)
      expect(panels.every(p => p.querySelector('canvas')?.dataset.mirrored === 'false')).toBe(true)
      expect(document.querySelector('#candidate-summary')?.textContent).toContain('QA_PENDING')
      expect(document.querySelector('#grid')?.getAttribute('aria-label')).toBe(`${panels.length} candidate review panels`)
      expect(requestFrame).not.toHaveBeenCalled()
      if (group === 'crimson-paladin-SW') {
        for (const id of ['a08', 'a09', 'a10'])
          expect(panels.some(p => p.dataset.keyframe?.endsWith(id))).toBe(true)
      }
    } finally {
      window.history.replaceState(null, '', previousUrl)
    }
  })

})
