<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { vImageShimmer } from '../../shared/image-shimmer'
import googleSignInIcon from '../../../assets/ui/google-sign-in.webp'
import { t, formatNumber } from '../../../i18n'
import type { useCloudWallet, AccountNotice } from '../../../cloud/use-cloud-wallet'
import Es2AccountToast from './Es2AccountToast.vue'
import Es2CloudSymbol from './Es2CloudSymbol.vue'
import Es2Dialog from './Es2Dialog.vue'
const props = defineProps<{ cloud: ReturnType<typeof useCloudWallet>; embers: number; result?: boolean; notice?: AccountNotice | null }>()
const open = ref(false), confirmRestore = ref(false)
const statusLabels = {
  unavailable: '雲端存檔尚未設定', loading: '正在連線', guest: '訪客・本機存檔',
  playtest: '測試模式：餘燼僅保存在本次測試。', syncing: '正在同步暮光餘燼', synced: '暮光餘燼已同步', error: '無法同步，請重試', conflict: '雲端餘燼已在其他裝置變更',
} as const
const failedPhoto = ref('')
const photoUrl = computed(() => props.cloud.user.value?.photoURL ?? '')
watch(photoUrl, () => { failedPhoto.value = '' })
const avatarUrl = computed(() => photoUrl.value.startsWith('https://') && photoUrl.value !== failedPhoto.value ? photoUrl.value : '')
const avatarInitial = computed(() => {
  const user = props.cloud.user.value
  const name = user?.displayName?.trim() || user?.email?.trim() || '?'
  return Array.from(name)[0]?.toLocaleUpperCase() || '?'
})
const accountStatus = computed(() => props.cloud.status.value === 'synced' && !props.cloud.confirmed.value
  ? 'syncing' : props.cloud.status.value)
const statusGlyph = computed(() => {
  switch (accountStatus.value) {
    case 'synced': return '✓'
    case 'error': case 'conflict': return '!'
    case 'syncing': case 'loading': return '…'
    case 'playtest': return '◇'
    default: return '·'
  }
})
const resultState = computed(() => props.cloud.user.value ? accountStatus.value
  : props.cloud.signingIn.value || props.cloud.busy.value ? 'loading' : props.cloud.status.value)
const resultHeading = computed(() => {
  switch (resultState.value) {
    case 'synced': return '雲端存檔完成'
    case 'syncing': return '同步中'
    case 'error': return props.cloud.user.value ? '同步失敗' : '登入失敗'
    case 'conflict': return '存檔衝突'
    case 'playtest': return '測試模式'
    default: return statusLabels[resultState.value]
  }
})
const resultMessage = computed(() => {
  if (props.cloud.user.value) {
    if (props.cloud.status.value === 'playtest') return statusLabels.playtest
    if (props.cloud.confirmed.value) return '暮光餘燼已儲存至 Google 帳號。'
    if (props.cloud.status.value === 'conflict') return '雲端餘燼發生衝突，尚未同步。'
    if (props.cloud.status.value === 'error') return '暮光餘燼尚未同步，請重試。'
    return '正在同步暮光餘燼…'
  }
  if (props.cloud.busy.value || props.cloud.signingIn.value) return '正在連線 Google 帳號…'
  if (props.cloud.status.value === 'unavailable') return '雲端存檔尚未設定'
  if (props.cloud.status.value === 'error') return 'Google 登入失敗，請重試。'
  return '訪客進度保存在本機；登入後可跨裝置同步暮光餘燼。'
})
function activate() {
  if (props.cloud.user.value) open.value = true
  else if (props.cloud.available.value && !props.cloud.busy.value) void props.cloud.login()
}
function close() { open.value = false; confirmRestore.value = false }
watch(() => props.cloud.user.value?.uid, (uid, previous) => { if (uid !== previous) close() })
watch(() => props.cloud.status.value, status => { if (status !== 'conflict') confirmRestore.value = false })
function restore() { confirmRestore.value = false; void props.cloud.sync(true) }
</script>
<template>
  <div v-if="result" class="es2-result-cloud" data-es2-result-cloud :data-state="resultState">
    <Es2AccountToast v-if="notice" :notice="notice" inline />
    <div class="es2-result-cloud-main">
      <span class="es2-result-cloud-symbol" aria-hidden="true"><Es2CloudSymbol :state="resultState" /></span>
      <div class="es2-result-cloud-copy" role="status" aria-live="polite">
        <strong>{{ t(resultHeading) }}</strong>
        <p data-es2-result-cloud-status :data-confirmed="cloud.confirmed.value">{{ t(resultMessage) }}</p>
      </div>
      <button v-if="!cloud.user.value" type="button" class="es2-secondary es2-google-signin" data-es2-result-google-login data-ui-sfx="select"
        :disabled="!cloud.available.value || cloud.busy.value" @click="activate"><img v-image-shimmer="googleSignInIcon" :src="googleSignInIcon" class="es2-cloud-emblem" alt="" aria-hidden="true" />{{ t('使用 Google 登入') }}</button>
      <button v-else-if="cloud.status.value === 'error' || cloud.status.value === 'conflict'" type="button" class="es2-secondary" data-es2-result-cloud-retry data-ui-sfx="select"
        :disabled="cloud.busy.value" @click="cloud.sync()"><Es2CloudSymbol state="syncing" /> {{ t('立即同步') }}</button>
    </div>
  </div>
  <button v-else type="button" class="es2-icon-button es2-cloud-trigger" data-es2-cloud-account data-ui-sfx="select"
    :class="{ 'es2-cloud-profile-trigger': cloud.user.value }"
    :aria-haspopup="cloud.user.value ? 'dialog' : undefined" :aria-expanded="cloud.user.value ? open : undefined"
    :aria-label="t(cloud.user.value ? 'Google 帳號與雲端存檔' : '使用 Google 登入')"
    :aria-description="cloud.user.value ? t(statusLabels[accountStatus]) : undefined"
    :title="t(cloud.user.value ? statusLabels[accountStatus] : resultMessage)" :data-es2-cloud-state="cloud.status.value"
    :disabled="!cloud.user.value && (!cloud.available.value || cloud.busy.value)" @click="activate">
    <template v-if="cloud.user.value">
      <span class="es2-cloud-avatar" data-es2-profile-avatar aria-hidden="true">
        <img v-image-shimmer="avatarUrl" v-if="avatarUrl" :key="avatarUrl" :src="avatarUrl" alt="" referrerpolicy="no-referrer" @error="failedPhoto = photoUrl" />
        <span v-else>{{ avatarInitial }}</span>
      </span>
      <span class="es2-cloud-status-mark" data-es2-profile-status :data-state="accountStatus" aria-hidden="true">{{ statusGlyph }}</span>
    </template>
    <template v-else>
      <img v-image-shimmer="googleSignInIcon" :src="googleSignInIcon" class="es2-cloud-emblem" alt="" aria-hidden="true" /><span class="es2-cloud-trigger-label">{{ t('Google 登入') }}</span>
    </template>
  </button>
  <Es2Dialog v-if="!result && cloud.user.value" :active="open" :title="t('帳號')" @cancel="close">
    <div class="es2-cloud-card">
      <div v-if="cloud.user.value" class="es2-cloud-identity">
        <span class="es2-cloud-avatar es2-cloud-avatar-large" aria-hidden="true">
          <img v-image-shimmer="avatarUrl" v-if="avatarUrl" :key="avatarUrl" :src="avatarUrl" alt="" referrerpolicy="no-referrer" @error="failedPhoto = photoUrl" />
          <span v-else>{{ avatarInitial }}</span>
        </span>
        <div class="es2-cloud-identity-copy">
          <strong>{{ cloud.user.value.displayName?.trim() || t('Google 帳號') }}</strong>
          <small v-if="cloud.user.value.email">{{ cloud.user.value.email }}</small>
          <span class="es2-cloud-provider"><img v-image-shimmer="googleSignInIcon" :src="googleSignInIcon" alt="" aria-hidden="true" />{{ t('Google 帳號') }}</span>
        </div>
      </div>
      <section class="es2-cloud-wallet" data-es2-cloud-wallet-panel :aria-label="t('暮光餘燼')">
        <div class="es2-cloud-balance">
          <span>{{ t('暮光餘燼') }}</span>
          <strong><span aria-hidden="true">✧</span> {{ formatNumber(embers) }}</strong>
        </div>
        <p class="es2-cloud-status-line" role="status" aria-live="polite" data-es2-cloud-status>
          <span class="es2-cloud-status-mark" :data-state="accountStatus" aria-hidden="true">{{ statusGlyph }}</span>
          {{ t(statusLabels[accountStatus]) }}
        </p>
        <p v-if="cloud.status.value === 'conflict'" class="es2-cloud-conflict-note">{{ t('本機未同步餘燼仍保留。重試或明確選擇使用雲端餘燼。') }}</p>
        <div v-if="confirmRestore && cloud.status.value === 'conflict'" class="es2-cloud-confirm">
          <p>{{ t('使用雲端餘燼將捨棄本機未同步的餘燼變更，其他本機進度不會重置。') }}</p>
          <button type="button" class="es2-secondary" data-ui-sfx="select" @click="confirmRestore = false">{{ t('取消') }}</button>
          <button type="button" class="es2-secondary" data-es2-cloud-restore-confirm data-ui-sfx="select" :disabled="cloud.busy.value" @click="restore">{{ t('確認使用雲端餘燼') }}</button>
        </div>
        <div v-else-if="cloud.status.value !== 'playtest'" class="es2-cloud-wallet-actions">
          <button type="button" class="es2-secondary es2-cloud-sync" data-es2-cloud-sync data-ui-sfx="select" :disabled="cloud.busy.value" @click="cloud.sync()"><span class="es2-cloud-action-icon" aria-hidden="true">↻</span>{{ t('立即同步') }}</button>
          <button v-if="cloud.status.value === 'conflict'" type="button" class="es2-secondary" data-es2-cloud-restore data-ui-sfx="select" :disabled="cloud.busy.value" @click="confirmRestore = true">{{ t('使用雲端餘燼') }}</button>
        </div>
      </section>
      <p class="es2-cloud-scope">{{ t('目前僅同步暮光餘燼，其他進度與設定保存在此裝置。') }}</p>
    </div>
    <template #actions>
      <button type="button" class="es2-secondary es2-cloud-logout" data-es2-cloud-logout data-ui-sfx="select" :disabled="cloud.busy.value" @click="cloud.logout">{{ t('登出') }}</button>
    </template>
  </Es2Dialog>
</template>
<style scoped>
.es2-cloud-trigger { min-height: 44px; white-space: normal; }
.es2-cloud-trigger.es2-cloud-profile-trigger { position: relative; width: 44px; height: 44px; min-width: 44px; padding: 3px; border-radius: 50%; border-color: #96754d; background: #141c2c; }
.es2-cloud-profile-trigger:focus-visible { outline: 2px solid #f5d398; outline-offset: 3px; }
@media (hover: hover) and (pointer: fine) {
  .es2-cloud-trigger.es2-cloud-profile-trigger:hover { border-color: #e7c38b; box-shadow: 0 0 10px #e7c38338; }
}
.es2-cloud-avatar { display: grid; place-items: center; flex: 0 0 auto; width: 100%; height: 100%; border-radius: 50%; overflow: hidden; background: radial-gradient(circle at 35% 25%, #51445c, #242236 75%); color: #ffdf9e; font: 700 1rem/1 var(--es2-font-numeric), system-ui, sans-serif; }
.es2-cloud-avatar img { display: block; width: 100%; height: 100%; object-fit: cover; }
.es2-cloud-status-mark { display: inline-grid; place-items: center; flex: 0 0 auto; width: 15px; height: 15px; border-radius: 50%; border: 2px solid #121a28; background: #929ba8; color: #121a28; font: 800 10px/1 var(--es2-font-numeric), system-ui, sans-serif; }
.es2-cloud-profile-trigger .es2-cloud-status-mark { position: absolute; right: -1px; bottom: -1px; }
.es2-cloud-status-mark[data-state="synced"] { background: #94d5ad; }
.es2-cloud-status-mark[data-state="syncing"], .es2-cloud-status-mark[data-state="loading"] { background: #f1cb86; }
.es2-cloud-status-mark[data-state="error"], .es2-cloud-status-mark[data-state="conflict"] { background: #f6a58f; }
.es2-cloud-status-mark[data-state="playtest"] { background: #c3b2ed; }
.es2-cloud-avatar.es2-cloud-avatar-large { width: clamp(48px, 12vw, 68px); aspect-ratio: 1; height: auto; border: 2px solid #b79969; box-shadow: 0 0 0 3px #151c2a, 0 0 0 4px #82684985; font-size: 1.6rem; }
.es2-cloud-identity-copy { min-width: 0; display: grid; gap: .3rem; }
.es2-cloud-identity-copy strong { color: #f5e9d5; font-size: max(1rem, calc(1.2rem * var(--es2-ui-scale, 1))); line-height: 1.3; overflow-wrap: anywhere; }
.es2-cloud-provider { display: inline-flex; align-items: center; gap: .35rem; color: #ddc6a2; font-size: max(.75rem, calc(.8rem * var(--es2-ui-scale, 1))); }
.es2-cloud-provider img { width: 1rem; height: 1rem; object-fit: contain; }
.es2-cloud-status-line { display: flex; align-items: center; gap: .45rem; color: #ddc6a2; }
.es2-cloud-status-line .es2-cloud-status-mark { width: 18px; height: 18px; font-size: 12px; }
.es2-cloud-logout { color: #f6b8a4; background: transparent; border-color: #c584765e; min-height: 44px; }
.es2-cloud-logout:hover:not(:disabled) { background: #693d3b38; border-color: #c58476; }
@media (forced-colors: active) {
  .es2-cloud-status-mark { border-color: CanvasText; background: Canvas; color: CanvasText; }
}
.es2-cloud-emblem { display: block; flex: 0 0 auto; width: 1.65rem; height: 1.65rem; object-fit: contain; }
.es2-result-cloud { --cloud-accent: #c0b5a0; display: grid; gap: 3px; min-width: 0; margin: 0; font-size: max(.75rem, calc(.85rem * var(--es2-ui-scale, 1))); }
.es2-result-cloud[data-state="synced"] { --cloud-accent: #94d5ad; }
.es2-result-cloud[data-state="syncing"], .es2-result-cloud[data-state="loading"] { --cloud-accent: #f1cb86; }
.es2-result-cloud[data-state="error"], .es2-result-cloud[data-state="conflict"] { --cloud-accent: #f6a58f; }
.es2-result-cloud[data-state="playtest"] { --cloud-accent: #c3b2ed; }
.es2-result-cloud-main { display: flex; align-items: center; flex-wrap: wrap; gap: 5px 10px; min-width: 0; padding: 6px 9px; border: 1px solid #9b87604f; border-radius: 9px; background: linear-gradient(100deg, #263748bb, #101b2c); text-align: start; }
.es2-result-cloud-symbol { display: grid; place-items: center; flex: 0 0 30px; height: 30px; color: var(--cloud-accent); background: #111b29; border: 1px solid color-mix(in srgb, var(--cloud-accent) 45%, transparent); border-radius: 10px; }
.es2-result-cloud-symbol svg { width: 24px; height: 24px; }
.es2-result-cloud-copy { flex: 1 1 130px; min-width: 0; overflow-wrap: anywhere; }
.es2-result-cloud-copy strong { display: block; color: var(--cloud-accent); line-height: 1.3; font-weight: 700; }
.es2-result-cloud p { margin: 1px 0 0; font-size: .75rem; line-height: 1.3; color: #d2c9ba; }
.es2-result-cloud button { display: inline-flex; align-items: center; justify-content: center; gap: 7px; flex: 0 1 auto; min-height: 44px; max-width: 100%; white-space: normal; overflow-wrap: anywhere; padding: 5px 10px; border-color: #9b876080; color: #f3dfbc; background: #1e2d3e; }
.es2-result-cloud button svg, .es2-result-cloud button .es2-cloud-emblem { flex: 0 0 20px; width: 20px; height: 20px; }
@media (hover: hover) and (pointer: fine) { .es2-result-cloud button:hover:not(:disabled) { border-color: #d6b783; background: #2c3c4d; } }

.es2-result-cloud button[data-es2-result-google-login] { border-color: #747775; background: #fff; color: #1f1f1f; font-weight: 700; }
.es2-result-cloud button[data-es2-result-google-login]:focus-visible { outline: 2px solid #4285f4; outline-offset: 2px; }
@media (hover: hover) and (pointer: fine) { .es2-result-cloud button[data-es2-result-google-login]:hover:not(:disabled) { border-color: #444746; background: #fff; color: #1f1f1f; } }
@media (max-width: 480px) {
  .es2-result-cloud-main { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,auto); gap: 4px 7px; padding: 5px 6px; }
  .es2-result-cloud-symbol { display: none; }
  .es2-result-cloud-copy { grid-column: 1; }
  .es2-result-cloud-main:not(:has(button)) .es2-result-cloud-copy { grid-column: 1 / -1; }
  .es2-result-cloud button { grid-column: 2; max-width: 132px; padding: 5px 7px; font-size: .75rem; }
  .es2-result-cloud p { font-size: .72rem; }
}
@media (orientation: landscape) and (max-height: 520px) { .es2-result-cloud-main { padding: 3px 6px; gap: 4px 8px; } .es2-result-cloud-symbol { flex-basis: 28px; height: 28px; } .es2-result-cloud-symbol svg { width: 20px; height: 20px; } }
@media (forced-colors: active) { .es2-result-cloud-symbol, .es2-result-cloud-copy strong { color: CanvasText; } }
.es2-cloud-card { display: grid; gap: 1rem; min-width: 0; overflow-wrap: anywhere; }
.es2-cloud-card p { margin: 0; }
.es2-cloud-identity { display: flex; align-items: center; gap: 1rem; min-width: 0; padding: .5rem .4rem 1rem; border-bottom: 1px solid var(--es2-line, #806342); }
.es2-cloud-identity small { display: block; color: #bfc9d4; font-size: max(.75rem, calc(.85rem * var(--es2-ui-scale, 1))); overflow-wrap: anywhere; }
.es2-cloud-wallet { display: grid; gap: .75rem; min-width: 0; padding: clamp(.75rem, 2vw, 1.15rem); border: 1px solid #98714c; border-radius: .65rem; background: radial-gradient(ellipse at 90% 0%, #aa734b26, transparent 65%), linear-gradient(135deg, #262038, #151d2c); box-shadow: inset 0 1px #daba8130; }
.es2-cloud-balance { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .35rem .75rem; color: #e6cba2; }
.es2-cloud-balance strong { color: #ffdf9e; font-size: clamp(1.3rem, 4vw, 2rem); font-variant-numeric: tabular-nums; line-height: 1.2; overflow-wrap: anywhere; }
.es2-cloud-balance strong span { color: #efc47e; }
.es2-cloud-status-line { font-size: max(.75rem, calc(.85rem * var(--es2-ui-scale, 1))); line-height: 1.4; }
.es2-cloud-wallet-actions, .es2-cloud-confirm { display: flex; flex-wrap: wrap; gap: .5rem; }
.es2-cloud-wallet-actions button, .es2-cloud-confirm button { flex: 1 1 auto; min-height: 44px; min-width: 0; max-width: 100%; white-space: normal; overflow-wrap: anywhere; padding: .6rem .75rem; }
.es2-cloud-sync { display: inline-flex; align-items: center; justify-content: center; gap: .45rem; color: #ffdf9e; background: #3a3044; border-color: #b799697d; }
.es2-cloud-action-icon { font: 700 1.2rem/1 var(--es2-font-numeric), system-ui, sans-serif; }
.es2-cloud-conflict-note, .es2-cloud-confirm p, .es2-cloud-scope { color: #bfc9d4; font-size: max(.75rem, calc(.8rem * var(--es2-ui-scale, 1))); line-height: 1.5; }
.es2-cloud-confirm p { flex: 1 0 100%; color: #f6c6b4; }
.es2-cloud-scope { padding-inline: .25rem; }
@media (orientation: landscape) and (max-height: 520px) {
  .es2-cloud-card { gap: .5rem; }
  .es2-cloud-identity { padding-block: .25rem .5rem; }
  .es2-cloud-avatar.es2-cloud-avatar-large { width: 48px; }
  .es2-cloud-wallet { gap: .5rem; padding: .65rem; }
}
.es2-google-signin { display: inline-flex; align-items: center; justify-content: center; gap: .5rem; min-height: 44px; }
</style>
