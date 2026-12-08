import { expect, it, vi } from 'vitest'
import { createEs5SandboxArchive, es5CampaignArchive } from './archive-discoveries'
import { createMetaState } from '../meta/state'

it('persists only the ES5 defeats inside the sandbox archive key', () => {
  const backing = new Map<string, string>()
  const storage = { getItem: (key: string) => backing.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => { backing.set(key, value) }) }
  createEs5SandboxArchive(storage).record({ slime: 8, 'night-sniper': 2, 'eclipse-devourer': 1 })
  expect(createEs5SandboxArchive(storage).read()).toEqual({ 'night-sniper': 2, 'eclipse-devourer': 1 })
  expect(storage.setItem).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('es5.sandbox-archive'), expect.any(String))
})
it('preserves older committed chapter discoveries without double counting the new exact defeats', () => {
  const state = createMetaState()
  state.discoveries.bosses = ['bosses:celestial-archon', 'bosses:eclipse-devourer']
  state.monsterKills = { 'celestial-archon': 4, boss: 5 }
  expect(es5CampaignArchive(state)).toEqual({ 'celestial-archon': 4, 'eclipse-devourer': 1 })
})
