import { expect, it, vi } from 'vitest'
import { ES5_UI_CUES, attachUiFeedback, es5UiIndex, renderEs5UiFoley, resolveUiControl } from './es5-interface'
import { readFileSync } from 'node:fs'
const button = (attrs: string, inner = '<span>icon</span>') => {
  const box = document.createElement('div')
  box.innerHTML = `<button ${attrs}>${inner}</button>`
  return box.firstElementChild as HTMLButtonElement
}
it('uses a bounded original PCM palette with distinct envelopes and headroom at common sample rates', () => {
  for (const rate of [44100, 48000]) {
    const checks = ES5_UI_CUES.map(cue => {
      const pcm = renderEs5UiFoley(cue, rate)
      let peak = 0, energy = 0
      for (const v of pcm) { expect(Number.isFinite(v)).toBe(true); peak = Math.max(peak, Math.abs(v)); energy += v * v }
      expect(pcm.length / rate).toBeLessThan(.53)
      expect(peak).toBeGreaterThan(.10); expect(peak).toBeLessThan(.75)
      expect(Math.sqrt(energy / pcm.length)).toBeGreaterThan(.009)
      expect(Math.abs(pcm[0]!)).toBeLessThan(.001); expect(Math.abs(pcm.at(-1)!)).toBeLessThan(.001)
      expect(renderEs5UiFoley(cue, rate)).toEqual(pcm)
      return `${pcm.length}:${peak}`
    })
    expect(new Set(checks).size).toBe(ES5_UI_CUES.length)
  }
})
it('uses semantic states and keeps managed, disabled, no-op and background inputs from double playing', () => {
  expect(resolveUiControl(button(''), true)).toEqual(['es5-ui', es5UiIndex('tap')])
  expect(resolveUiControl(button('role="tab" aria-selected="false"'), true)).toEqual(['es5-ui', es5UiIndex('tab')])
  expect(resolveUiControl(button('data-ui-sfx="select" aria-current="page"'), true)).toBeNull()
  expect(resolveUiControl(button('data-ui-sfx="tab" aria-pressed="true"'), true)).toBeNull()
  expect(resolveUiControl(button('role="switch" aria-checked="true"'), true)).toEqual(['es5-ui', es5UiIndex('change')])
  expect(resolveUiControl(button('data-ui-sfx="managed"'), true)).toBeNull()
  expect(resolveUiControl(button('disabled'), true)).toBeNull()
  expect(resolveUiControl(button('data-ui-sfx="hall-inspect"'), true)).toEqual(['select', 1])
  expect(resolveUiControl(button('data-ui-sfx="back"'), false)).toEqual(['ui'])
})
it('wakes once on completed input, scopes detached controls, and disposes its listener', () => {
  const root = document.createElement('section')
  const inside = button('data-ui-sfx="tab"')
  const locked = button('aria-disabled="true"')
  const managed = button('data-ui-sfx="managed"')
  root.append(inside, locked, managed)
  const outside = button('')
  document.body.append(root, outside)
  const wake = vi.fn(), play = vi.fn()
  const dispose = attachUiFeedback(document, { wake, play, es5: true, scope: element => root.contains(element) })
  try {
    inside.querySelector('span')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    outside.click(); locked.click(); managed.click()
    expect(wake).toHaveBeenCalledTimes(2)
    expect(play.mock.calls).toEqual([['es5-ui', es5UiIndex('tab')]])
    dispose()
    inside.click()
    expect(play).toHaveBeenCalledTimes(1)
  } finally { dispose(); root.remove(); outside.remove() }
})
it('uses a back cue on collapse of an inspectable native disclosure but not on an ordinary button', () => {
  const details = document.createElement('details')
  details.innerHTML = '<summary data-ui-sfx="inspect">Metrics</summary>'
  const summary = details.querySelector('summary')!
  expect(resolveUiControl(summary, true)).toEqual(['es5-ui', es5UiIndex('inspect')])
  details.open = true
  expect(resolveUiControl(summary, true)).toEqual(['es5-ui', es5UiIndex('back')])
  expect(resolveUiControl(button('data-ui-sfx="inspect"'), true)).toEqual(['es5-ui', es5UiIndex('inspect')])
})
it('keeps launch and outcome owners explicit in each ES5 surface', () => {
  const file = (name: string) => readFileSync(new URL('../../components/'+name, import.meta.url), 'utf8')
  expect(file('es5/Es5IntegratedPlaytest.vue')).toMatch(/data-es5-integrated-mode[^\n]+data-ui-sfx="managed"/)
  expect(file('es5/ApexPlaytest.vue')).toMatch(/data-apex-launch[^\n]+data-ui-sfx="managed"/)
  expect(file('es5/Es5MasteryPlaytest.vue')).toMatch(/data-es5-mastery-launch[^\n]+data-ui-sfx="managed"/)
  expect(file('BuildLabControls.vue')).toMatch(/data-lab-target[^\n]+@click|data-ui-sfx="managed"[^\n]+data-lab-target/)
})
