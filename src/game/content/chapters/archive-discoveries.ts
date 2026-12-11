import { ES5_MONSTER_IDS, ES5_CHAPTER_BOSS_IDS, validMonsterKills, mergeMonsterKills, type MonsterKills } from '../../monster-catalog'
import type { MetaState } from '../meta/state'

const key = 'eclipse-survivors.es5.sandbox-archive.v1'
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>

function es5Only(kills: MonsterKills): MonsterKills {
  return Object.fromEntries(ES5_MONSTER_IDS.flatMap(id => (kills[id] ?? 0) > 0 ? [[id, kills[id]]] : []))
}

/** These encounter records are never written to Profile, MetaState, or a wallet. */
export function createEs5SandboxArchive(storage: StoragePort | null) {
  let memory: MonsterKills = {}
  const read = () => {
    try {
      const raw: unknown = JSON.parse(storage?.getItem(key) ?? 'null')
      if (validMonsterKills(raw)) return es5Only(raw)
    } catch { /* Blocked or malformed storage is not fatal. */ }
    return memory
  }
  return {
    read,
    record(kills: MonsterKills): boolean {
      const additions = es5Only(kills)
      if (!Object.keys(additions).length) return true
      memory = mergeMonsterKills(read(), additions)
      try {
        if (!storage) return false
        storage.setItem(key, JSON.stringify(memory))
        return true
      } catch { return false }
    },
  }
}

/** Older campaign saves did not have separate kill counters for these bosses. */
export function es5CampaignArchive(state: MetaState | null): MonsterKills {
  if (!state) return {}
  const exact = es5Only(state.monsterKills ?? {})
  for (const id of ES5_CHAPTER_BOSS_IDS)
    if (!exact[id] && state.discoveries.bosses.includes('bosses:' + id)) exact[id] = 1
  return exact
}
