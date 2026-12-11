import { createEs5SandboxArchive } from './archive-discoveries'
import { es5EditionProgression } from '../es5-edition'
import type { MonsterKills } from '../../monster-catalog'

export const ES5_ARCHIVE_SAVE_LOCK = 'eclipse-survivors.es5.edition.archive.v1'

/** The archive is separate from run rewards, campaign progression, and all
 * legacy/cloud wallets. Only its short read/merge/write needs a browser lock. */
export function openEs5EditionArchive() {
  const { storage, durable } = es5EditionProgression('archive')
  const archive = createEs5SandboxArchive(storage)
  return {
    read: archive.read,
    async record(kills: MonsterKills): Promise<boolean> {
      if (!durable) return archive.record(kills)
      try {
        return await navigator.locks.request(ES5_ARCHIVE_SAVE_LOCK, { mode: 'exclusive' }, lock => {
          if (!lock) return false
          return archive.record(kills)
        })
      } catch { return false }
    },
  }
}
