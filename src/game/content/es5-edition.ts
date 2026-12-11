import { accountStorage } from '../../cloud/account-storage'
import type { V4SaveLocks } from './meta/persistent-v4'

/** Statically selected local product, never a query parameter or unlocked DEV save. */
export function isEs5Edition(): boolean {
  return import.meta.env.VITE_ES5_EDITION === '1'
}

export function es5EditionSessionStorage(kind: 'progress' | 'campaign' | 'archive') {
  try { return accountStorage(sessionStorage, 'guest', 'es5.edition.' + kind) }
  catch { return null }
}

/** In browsers with Web Locks, use a dedicated durable namespace. Otherwise use
 * independent sessionStorage; an insecure LAN origin must not use unguarded
 * localStorage for shared V4 saves. */
export function es5EditionProgression(kind: 'progress' | 'campaign' | 'archive') {
  try {
    if (typeof navigator !== 'undefined' && navigator.locks) {
      return { storage: accountStorage(localStorage, 'guest', 'es5.edition.' + kind), durable: true as const }
    }
  } catch { /* Session storage is isolated from other tabs. */ }
  return { storage: es5EditionSessionStorage(kind), durable: false as const }
}

// Only used for per-tab sessionStorage. Every compound operation is serialized
// across local campaign owners, even if the previous operation failed.
let tabWrites: Promise<unknown> = Promise.resolve()
export const es5EditionTabLocks: V4SaveLocks = {
  request<T>(_name: string, operation: () => T | PromiseLike<T>): Promise<T> {
    const next = tabWrites.then(operation)
    tabWrites = next.catch(() => {})
    return next
  },
}

/** These keys are independent of progression transactions and legacy settings. */
export function es5EditionPreferences() {
  try { return accountStorage(localStorage, 'guest', 'es5.edition.preferences') }
  catch { return null }
}
