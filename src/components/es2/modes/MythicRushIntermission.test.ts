import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { getLocale, setLocale } from '../../../i18n'
import MythicRushIntermission from './MythicRushIntermission.vue'

const wrappers: VueWrapper[] = []
const originalLocale = getLocale()
afterEach(() => { for (const w of wrappers.splice(0)) w.unmount(); setLocale(originalLocale) })
const find = (selector: string) => document.body.querySelector<HTMLElement>(selector)!
describe('M02 intermission shared dialog', () => {
  it('projects the actual ordered clears, next boss, and missing-health eligibility in both languages', async () => {
    const w = mount(MythicRushIntermission, { props: { clears: 1, hpPct: 100, choose: () => false }, attachTo: document.body })
    wrappers.push(w)
    setLocale('en'); await nextTick()
    expect(find('[data-rush-intermission]').closest('[role="dialog"]')).not.toBeNull()
    expect(find('[data-rush-boss="abyss-monarch"]').getAttribute('data-status')).toBe('cleared')
    expect(find('[data-rush-boss="frost-sovereign"]').getAttribute('data-status')).toBe('next')
    expect(find('[data-rush-boss="infernal-titan"]').getAttribute('data-status')).toBe('pending')
    expect(find('[data-rush-next]').textContent).toContain('Frost Sovereign')
    expect((find('[data-rush-choice="heal"]') as HTMLButtonElement).disabled).toBe(true)
    setLocale('zh-TW'); await w.setProps({ hpPct: 50, clears: 2 })
    expect(find('[data-rush-next]').textContent).toContain('煉獄泰坦')
    expect((find('[data-rush-choice="heal"]') as HTMLButtonElement).disabled).toBe(false)
  })
  it('displays a rejected transaction, retains the dialog, and emits leave only on its explicit action', async () => {
    const choose = vi.fn(() => false)
    const w = mount(MythicRushIntermission, { props: { clears: 1, hpPct: 50, choose }, attachTo: document.body })
    wrappers.push(w)
    find('[data-rush-choice="upgrade"]').click(); await nextTick()
    expect(choose).toHaveBeenCalledExactlyOnceWith('upgrade')
    expect(find('[data-rush-intermission] [role="alert"]').textContent).toBeTruthy()
    expect(w.emitted('leave')).toBeUndefined()
    find('[data-rush-leave]').click(); expect(w.emitted('leave')).toHaveLength(1)
  })
})
