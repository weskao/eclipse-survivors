import type { RunBest } from './types'
import type { createDailyApexChallenge, createHeroApexChallenge, createMythicApexChallenge, createFairApexChallenge } from '../game/content/difficulty/apex'

type Challenge = NonNullable<ReturnType<typeof createDailyApexChallenge | typeof createHeroApexChallenge | typeof createMythicApexChallenge | typeof createFairApexChallenge>>
export interface ApexRecordLocks {
  request<T>(name: string, operation: () => T): Promise<T>
}
type RecordStorage = Pick<Storage, 'getItem' | 'setItem'>
type WriteResult = { status: 'saved' | 'unchanged' | 'invalid' | 'unavailable'; best: RunBest | null }
const keyFor = (challenge: Challenge) => 'eclipse-survivors.apex-local.v1:' + challenge.recordKey

function parseBest(value: unknown): RunBest | null {
  if (!value || typeof value !== 'object') return null
  const { seconds, kills, level, victory } = value as RunBest
  if (!Number.isFinite(seconds) || seconds < 0 || !Number.isSafeInteger(kills) || kills < 0 ||
      !Number.isSafeInteger(level) || level < 1 || typeof victory !== 'boolean') return null
  return { seconds, kills, level, victory }
}

function decodeBest(raw: string | null): RunBest | null {
  try { return raw === null ? null : parseBest(JSON.parse(raw)) } catch { return null }
}

/** Local only: the caller supplies the active guest/account storage scope. */
export function readApexPersonalBest(storage: Pick<Storage, 'getItem'>, challenge: Challenge): RunBest | null {
  try { return decodeBest(storage.getItem(keyFor(challenge))) } catch { return null }
}

function writeBest(storage: RecordStorage, key: string, ruleset: Challenge['ruleset'], candidate: RunBest | null): WriteResult {
  let best: RunBest | null
  try { best = decodeBest(storage.getItem(key)) } catch { return { status: 'unavailable', best: null } }
  if (!candidate) return { status: 'invalid', best }
  // A named duel is a speed-clear challenge, not an ordinary survival leaderboard.
  if (best) {
    const improves = ruleset === 'apex-mythic-v1' && (candidate.victory || best.victory)
      ? candidate.victory && (!best.victory || candidate.seconds < best.seconds)
      : candidate.kills > best.kills || (candidate.kills === best.kills && candidate.seconds > best.seconds)
    if (!improves) return { status: 'unchanged', best }
  }
  try {
    const bytes = JSON.stringify(candidate)
    storage.setItem(key, bytes)
    if (storage.getItem(key) !== bytes) return { status: 'unavailable', best }
    return { status: 'saved', best: candidate }
  } catch { return { status: 'unavailable', best } }
}

function browserLocks(): ApexRecordLocks | null {
  try {
    const manager = typeof navigator === 'undefined' ? undefined : navigator.locks
    return manager ? {
      request: (name, operation) => manager.request(name, { mode: 'exclusive' }, lock => {
        if (!lock) throw Error('Apex record lock not granted')
        return operation()
      }),
    } : null
  } catch { return null }
}

/** Compare against the latest scoped best only after acquiring the same-origin record lock. */
export async function recordApexPersonalBest(
  storage: RecordStorage, challenge: Challenge, result: unknown, locks: ApexRecordLocks | null = browserLocks(),
): Promise<WriteResult> {
  try {
    const key = keyFor(challenge)
    const { ruleset } = challenge
    const candidate = parseBest(result)
    if (locks) return await locks.request(key, () => writeBest(storage, key, ruleset, candidate))
  } catch { /* No unlocked fallback: a failed lock must not replace a confirmed record. */ }
  return { status: 'unavailable', best: readApexPersonalBest(storage, challenge) }
}
