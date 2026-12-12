import type { BossBodyMotion } from '../../content/bosses/controller'
import type { BossId } from '../../content/bosses/definitions'
import type { NamedBossArt } from './named-boss-native'

/** A real nonlethal contact recoils only between committed tells/strikes. */
export function namedBossContactMotion(body: BossBodyMotion | undefined, hit: number): BossBodyMotion | undefined {
  if (!body || !(hit > 0) || !['idle', 'move', 'recover'].includes(body.pose)) return body
  return { ...body, pose: 'hurt', progress: Math.max(0, Math.min(1, 1 - hit / .16)) }
}

/** Keep the high-resolution rig code and art out of the homepage entry chunk. */
export function createDeferredNamedBossArt(
  load = async () => (await import('./named-boss-native')).createNamedBossArt(),
): NamedBossArt {
  let art: NamedBossArt | undefined
  let pending: Promise<NamedBossArt | undefined> | undefined
  let wanted: BossId | undefined
  let disposed = false
  return {
    async ready(id) {
      if (disposed) return
      wanted = id
      if (!art) {
        pending ??= load().then(value => {
          pending = undefined
          if (disposed) { value.dispose(); return undefined }
          return art = value
        }).catch(() => {
          pending = undefined
          return undefined
        })
        await pending
      }
      if (!disposed && wanted === id) await art?.ready(id)
    },
    select(actor, snapshot, clock, pursuing) {
      return disposed ? undefined : art?.select(actor, snapshot, clock, pursuing)
    },
    dispose() {
      if (disposed) return
      disposed = true; wanted = undefined
      art?.dispose(); art = undefined
    },
  }
}
