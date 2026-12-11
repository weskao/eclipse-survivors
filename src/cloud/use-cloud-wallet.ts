import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { Engine } from '../game/engine'
import type { User, createCloudClient } from './firebase-wallet'
import { cloudRuntime } from './cloud-runtime'

type Status = 'unavailable' | 'loading' | 'guest' | 'syncing' | 'synced' | 'error' | 'conflict' | 'playtest'
export type AccountNotice = 'success' | 'error'
export function useCloudWallet(engine: Engine, notify?: (notice: AccountNotice) => void) {
  const runtime = cloudRuntime()
  const config = engine.buildLab ? undefined : runtime.config
  const authOnly = runtime.mode === 'auth-only' && !engine.apexChallenge && !engine.buildLab
  const status = ref<Status>(config && (engine.cloudWallet || authOnly) ? 'loading' : 'unavailable')
  const user = shallowRef<User | null>(null)
  const client = shallowRef<ReturnType<typeof createCloudClient> | null>(null)
  const busy = ref(false)
  let unsubscribe: (() => void) | undefined
  const observed = ref(false)
  let disposed = false, selected: string | null = null, running = false, queued = false
  const safeScreen = () => engine.ui.mode === 'menu' || engine.ui.mode === 'result'

  async function sync(restoreOnly = false): Promise<void> {
    if (disposed || !observed.value || !client.value || !safeScreen()) return
    if (authOnly) { status.value = user.value ? 'playtest' : 'guest'; return }
    if (!engine.cloudWallet) return
    if (running) { queued = true; return }
    const account = user.value
    const uid = account?.uid ?? null
    if (uid !== selected) {
      if (!engine.cloudWallet.select(uid)) { status.value = 'error'; return }
      selected = uid
    }
    if (!uid) { status.value = 'guest'; return }
    const state = engine.ui.metaState
    if (!state) { status.value = 'error'; return }
    running = true
    status.value = 'syncing'
    try {
      const result = await client.value.sync(uid, state.cloudWallet ?? null, state.embers, restoreOnly, engine.cloudWallet.adoptable())
      if (disposed || user.value?.uid !== uid || selected !== uid) return
      if (result.kind === 'conflict') { status.value = 'conflict'; return }
      // A failed adopt retries as a plain restore of the uploaded wallet; the guest keeps its copy.
      const applied = result.kind === 'adopt' ? engine.cloudWallet.adopt(result.wallet)
        : engine.cloudWallet.apply(result.wallet, state.embers, result.kind === 'upload')
      if (!applied) {
        status.value = 'error'
        if (engine.ui.metaState?.embers !== state.embers) queued = true
        return
      }
      status.value = 'synced'
      if (engine.ui.metaState?.embers !== result.wallet.embers) queued = true
    } catch {
      if (!disposed && user.value?.uid === uid) status.value = 'error'
    } finally {
      running = false
      if (queued || (user.value?.uid ?? null) !== selected) {
        queued = false
        if (!disposed && (status.value !== 'conflict' || (user.value?.uid ?? null) !== selected)) void sync()
      }
    }
  }
  // Not part of `busy`: Firebase only rejects a closed popup ~10s later (2s poll + 8s grace),
  // so the button stays clickable; a new attempt cancels the stale popup inside Firebase.
  const signingIn = ref(false)
  let attempt = 0
  async function login(): Promise<void> {
    if (!client.value || !observed.value || busy.value || running || user.value || !safeScreen()) return
    const id = ++attempt
    signingIn.value = true
    status.value = 'guest'
    try {
      await client.value.login()
      if (!disposed && id === attempt) notify?.('success')
    }
    catch (error) {
      const code = (error as { code?: string })?.code
      if (disposed || id !== attempt) return
      console.warn('Google sign-in did not complete:', code ?? 'unknown')
      status.value = code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' ? 'guest' : 'error'
      if (status.value === 'error') notify?.('error')
    } finally { if (id === attempt) signingIn.value = false }
  }
  async function logout(): Promise<void> {
    if (!client.value || busy.value || running) return
    busy.value = true
    try { await client.value.logout() }
    catch { status.value = 'error' }
    finally { busy.value = false }
  }
  const online = () => { if (status.value !== 'conflict') void sync() }
  onMounted(async () => {
    if (import.meta.env.VITE_ES5_EDITION === '1' || !config || (!engine.cloudWallet && !authOnly)) return
    try {
      const { createCloudClient: create } = await import('./firebase-wallet')
      if (disposed) return
      const instance = create(config)
      client.value = instance
      unsubscribe = instance.watch(account => {
        observed.value = true
        user.value = account
        void sync()
      }, () => { status.value = 'error' })
      window.addEventListener('online', online)
    } catch { if (!disposed) status.value = 'error' }
  })
  // Watch scalar sources, not a newly allocated array: a no-op restore refreshes the profile object.
  watch([() => engine.ui.mode, () => engine.ui.profile.embers], () => {
    if (status.value !== 'conflict' || (user.value?.uid ?? null) !== selected) void sync()
  })
  onBeforeUnmount(() => {
    disposed = true
    unsubscribe?.()
    if (typeof window !== 'undefined') window.removeEventListener('online', online)
  })
  const confirmed = computed(() => status.value === 'synced' && !!user.value && selected === user.value.uid &&
    engine.ui.metaState?.cloudWallet?.embers === engine.ui.metaState?.embers && !!engine.ui.metaState?.cloudWallet)
  return { status, user, confirmed, signingIn, busy: computed(() => busy.value || status.value === 'syncing' || status.value === 'loading'),
    available: computed(() => !!client.value && observed.value), login, logout, sync }
}
