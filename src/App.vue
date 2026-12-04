<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { createEngine, type Engine } from './game/engine'
import { emptyHall, equipHall, purchaseHallTalent } from './game/content/meta/hall-state'
import type { MetaState } from './game/content/meta/state'
import { ART_URLS } from './game/art'
import { WORLD_ART } from './game/render/es2/production-world'
import { BOSS_DEFINITIONS } from './game/content/bosses/definitions'
import { locateOffscreenBoss } from './components/es2/hud/boss-pointer'
import { installGameTouchGuard } from './ios-touch-guard'
import { installCursorAccent } from './cursor-accent'
import { applyPresentation, resolvePresentationPolicy } from './game/content/accessibility/presentation'
import './game/content/accessibility/presentation.css'
import { inventorySnapshot } from './game/content/relics/runtime'
import { summarizeRelicInventory } from './game/content/relics/catalog'
import { relicArtUrl } from './game/relic-art'
import CombatHud from './components/es2/hud/CombatHud.vue'
import Es2Dialog from './components/es2/menu/Es2Dialog.vue'
import { t, applyDocumentLocale } from './i18n'
import HeroSpecialAction from './components/es2/hero-roster/HeroSpecialAction.vue'
import ModeProgress from './components/es2/modes/ModeProgress.vue'
import WorldEventPanel from './components/es2/world-event-ui/WorldEventPanel.vue'
import type { CombatHudActions, CombatHudFeed } from './components/es2/hud/model'
import Es2MenuSystem from './components/es2/menu/Es2MenuSystem.vue'
import Es2CloudAccount from './components/es2/menu/Es2CloudAccount.vue'
import { useCloudWallet, type AccountNotice } from './cloud/use-cloud-wallet'
import Es2AccountToast from './components/es2/menu/Es2AccountToast.vue'
import MobileControls from './components/es2/accessibility/MobileControls.vue'
import {
  createAccessibilityPreferencesController,
  type AccessibilityPreferences,
} from './game/content/accessibility/preferences'
import PauseOverlay from './components/PauseOverlay.vue'
import './meta/ui.css'
import './visual-polish.css'
import './settings.css'
import './ui-fidelity.css'

const props = defineProps<{ engine?: Engine }>()
const engine = props.engine ?? createEngine()
const ui = engine.ui
// A disposable projection, never written through the progression store.
const trainingMeta = shallowRef<MetaState | null>(engine.buildLab && ui.metaState ? { ...ui.metaState, hall: emptyHall() } : null)
function applyTrainingHall(next: MetaState | null): void {
  if (next?.hall && engine.buildLab?.configureHall(next.hall)) trainingMeta.value = next
}
function purchaseTrainingTalent(id: string, rank: number): void {
  if (!engine.buildLab) { engine.purchaseTalent(id, rank); return }
  const state = trainingMeta.value
  if (state) applyTrainingHall(purchaseHallTalent(state, id, ui.heroId, rank))
}
function attuneTrainingHall(universal: string[], signature: string | null, resonance: string | null): void {
  if (!engine.buildLab) { engine.setHallAttunement(universal, signature, resonance); return }
  const state = trainingMeta.value
  if (state) applyTrainingHall(equipHall(state, ui.heroId, universal, signature, resonance))
}
function resetTrainingHall(): void {
  if (!engine.buildLab) { engine.resetProgress(); return }
  if (ui.metaState) applyTrainingHall({ ...ui.metaState, hall: emptyHall() })
}
const menuProfile = computed(() => trainingMeta.value ? { ...ui.profile, embers: trainingMeta.value.embers } : ui.profile)
const accountNotice = ref<AccountNotice | null>(null)
let accountNoticeTimer: ReturnType<typeof setTimeout> | undefined
function showAccountNotice(notice: AccountNotice) {
  clearTimeout(accountNoticeTimer)
  if (ui.mode !== 'menu' && ui.mode !== 'result') return
  accountNotice.value = notice
  accountNoticeTimer = setTimeout(() => { accountNotice.value = null }, 4500)
}
const cloud = useCloudWallet(engine, showAccountNotice)
watch(() => ui.mode, mode => {
  if (mode !== 'menu' && mode !== 'result') {
    clearTimeout(accountNoticeTimer)
    accountNotice.value = null
  }
})
const version = __APP_VERSION__
const ContentShowcase = import.meta.env.DEV ? defineAsyncComponent(() => import('./components/ContentShowcase.vue')) : null
const BuildLabControls = import.meta.env.DEV ? defineAsyncComponent(() => import('./components/BuildLabControls.vue')) : null
const HeroTrialPanel = import.meta.env.DEV ? defineAsyncComponent(() => import('./components/HeroTrialPanel.vue')) : null
const BossRigReviewPanel = import.meta.env.DEV
  ? defineAsyncComponent(() => import('./components/BossRigReviewPanel.vue')) : null
const devBossRigReview = import.meta.env.DEV && typeof location !== 'undefined' &&
  new URLSearchParams(location.search).get('es4HeroRigQa') === '1'
const PhoneBattlePerfQa = import.meta.env.DEV
  ? defineAsyncComponent(() => import('./components/PhoneBattlePerfQa.vue')) : null
const devPhonePerf = import.meta.env.DEV && typeof location !== 'undefined' &&
  new URLSearchParams(location.search).get('es4PhonePerfQa') === '1'
const devShowcase = import.meta.env.DEV && typeof location !== 'undefined' &&
  new URLSearchParams(location.search).get('content-showcase') === '1'

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const hudRef = useTemplateRef<InstanceType<typeof CombatHud>>('hud')
const touchActive = computed(() => (ui.mode === 'play' || ui.mode === 'level') && ui.coarsePointer)
const worldMarkerButtons = computed(() => {
  void ui.hud
  return ui.worldEventMarkers.flatMap(event => {
    const state = engine.state
    const x = event.x - state.cam.x + state.W * 0.5
    const y = event.y - state.cam.y + state.H * 0.53
    return x >= 20 && x <= state.W - 20 && y >= 80 && y <= state.H - 25
      ? [{ event, left: (x / state.W * 100) + '%', top: (y / state.H * 100) + '%' }] : []
  })
})
const menuScreen = computed<'menu' | 'level' | 'result' | 'hidden'>(() =>
  ui.mode === 'menu' || ui.mode === 'level' || ui.mode === 'result' ? ui.mode : 'hidden')

const accessibility = createAccessibilityPreferencesController(engine.buildLab ? null : undefined)
const accessibilityPreferences = shallowRef<AccessibilityPreferences>(accessibility.current)
const changeAccessibility = (next: AccessibilityPreferences): void => {
  accessibilityPreferences.value = accessibility.update(next)
}
const homeConfirmOpen = ref(false)
let resumeAfterHomeCancel = false
function requestHome(): void {
  if (homeConfirmOpen.value || (ui.mode !== 'play' && ui.mode !== 'paused') || ui.settingsOpen || !!ui.worldEventChoice) return
  resumeAfterHomeCancel = ui.mode === 'play'
  if (resumeAfterHomeCancel) engine.togglePause()
  homeConfirmOpen.value = ui.mode === 'paused'
}
function cancelHome(): void {
  homeConfirmOpen.value = false
  if (resumeAfterHomeCancel && ui.mode === 'paused') engine.togglePause()
  resumeAfterHomeCancel = false
}
function confirmHome(): void {
  homeConfirmOpen.value = false
  resumeAfterHomeCancel = false
  engine.goMenu()
}
watch(() => ui.mode, mode => { if (mode !== 'paused') homeConfirmOpen.value = false })
const combatActions: CombatHudActions = {
  home: requestHome,
  pause: engine.togglePause,
  settings: engine.openSettings,
  toggleMusic: engine.toggleMusic,
  toggleSfx: engine.toggleSfx,
  setMusicVolume: engine.setMusicVolume,
  setSfxVolume: engine.setSfxVolume,
}
const relicCollection = computed(() => {
  void ui.hud // Recompute after the engine emits its latest live HUD snapshot.
  return summarizeRelicInventory(inventorySnapshot(engine.state).items).map(relic => ({
    ...relic, iconSrc: relicArtUrl(relic.id), owned: true,
  }))
})
const combatFeed = computed<CombatHudFeed>(() => {
  void ui.hud // Live snapshot replaces every 125 ms; game state is intentionally not deep-reactive.
  const state = engine.state
  const boss = state.mobs.find(mob => mob.type === 'boss' && mob.hp > 0)
  const offscreen = boss && ui.mode === 'play' && !ui.settingsOpen && !ui.worldEventChoice
    ? locateOffscreenBoss(state, boss) : null
  const warning = ui.mode === 'play' && !ui.settingsOpen && !ui.worldEventChoice
    ? engine.bossArrivalWarning : null
  return {
    boss: boss ? {
      name: boss.bossArtId ? BOSS_DEFINITIONS[boss.bossArtId].title : '首領',
      phase: boss.bossPhase, totalPhases: 3,
      ...(offscreen ? { offscreen: {
        ...offscreen,
        artSrc: boss.bossArtId ? WORLD_ART.bosses[boss.bossArtId] : ART_URLS.boss,
        atlas: !!boss.bossArtId,
      } } : {}),
    } : undefined,
    bossWarning: warning ? {
      name: warning.bossId ? BOSS_DEFINITIONS[warning.bossId].title : '首領',
      seconds: warning.seconds, progress: warning.progress, urgent: warning.urgent,
      color: warning.bossId ? BOSS_DEFINITIONS[warning.bossId].color : '#f3b873',
    } : undefined,
    relics: relicCollection.value,
    notices: ui.toastVisible && ui.toastText && !ui.bossPhaseReveal
      ? [{ id: ui.toastText, kind: 'message', text: ui.toastText }]
      : [],
  }
})

let unmount: (() => void) | undefined
let removeTouchGuard: () => void = () => {}
let removeCursorAccent: () => void = () => {}
let clearPresentation: () => void = () => {}
const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined
function syncPresentation(): void {
  clearPresentation()
  const policy = resolvePresentationPolicy(accessibilityPreferences.value, {
    prefersReducedMotion: !!motionQuery?.matches,
    hardwareConcurrency: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined,
    coarsePointer: ui.coarsePointer,
  })
  engine.setVisualPresentationPolicy(policy)
  clearPresentation = applyPresentation(document.documentElement, policy, accessibilityPreferences.value)
}
watch(accessibilityPreferences, syncPresentation)
onMounted(() => {
  removeTouchGuard = installGameTouchGuard(document)
  removeCursorAccent = installCursorAccent(document)
  syncPresentation()
  motionQuery?.addEventListener?.('change', syncPresentation)
  applyDocumentLocale()
  if (canvas.value) unmount = engine.mount(canvas.value, hudRef.value?.minimap ?? null)
})
onBeforeUnmount(() => {
  clearTimeout(accountNoticeTimer)
  removeTouchGuard()
  removeCursorAccent()
  motionQuery?.removeEventListener?.('change', syncPresentation)
  clearPresentation()
  unmount?.()
})
</script>

<template>
  <canvas id="game" ref="canvas" :data-es2-combat-scene="ui.mode !== 'menu' && ui.mode !== 'result' ? '' : undefined" :aria-label="t('奇幻生存戰遊戲畫面')"></canvas>
  <CombatHud
    ref="hud"
    :active="ui.mode !== 'menu'"
    :can-return-home="ui.mode === 'play' && !ui.settingsOpen && !ui.worldEventChoice"
    :hud="ui.hud"
    :choice="ui.choice"
    :hero-id="ui.heroId"
    :music-on="ui.musicOn && ui.musicVolume > 0"
    :music-volume="ui.musicVolume"
    :sfx-volume="ui.sfxVolume"
    :audio-active="ui.mode === 'play' && !ui.settingsOpen"
    :sfx-on="ui.sfxOn && ui.sfxVolume > 0"
    :actions="combatActions"
    :feed="combatFeed"
    :boss-phase-reveal="ui.bossPhaseReveal"
    :show-hero-low-health-warning="accessibilityPreferences.showHeroLowHealthWarning"
    :health-motion="accessibilityPreferences.reducedMotion"
  >
    <template v-if="ui.mode === 'play' && (ui.objectiveProgress || ui.heroTrialProgress)" #mode-progress>
      <component v-if="HeroTrialPanel && ui.heroTrialProgress" :is="HeroTrialPanel" :engine="engine" variant="hud" />
      <ModeProgress v-else-if="ui.objectiveProgress" :state="ui.objectiveProgress" />
    </template>
  </CombatHud>
  <HeroSpecialAction
    v-if="ui.heroSpecial"
    :hero-id="ui.heroId"
    :snapshot="ui.heroSpecial"
    :joystick-side="accessibilityPreferences.joystickSide"
    :touch-scale="accessibilityPreferences.touchScale"
    :active="ui.mode === 'play' && !ui.settingsOpen && !ui.worldEventChoice"
    @activate="engine.activateHeroSpecial"
  />
  <div v-if="ui.mode === 'play' && !ui.settingsOpen" class="es2-world-markers" :aria-label="t('世界事件標記')">
    <button v-for="marker in worldMarkerButtons" :key="marker.event.id" type="button"
      class="es2-world-marker" data-ui-sfx="managed" :style="{ left: marker.left, top: marker.top }"
      :aria-label="t('互動世界事件 {kind}', { kind: marker.event.kind.slice(7) })"
      @click="engine.openWorldEvent(marker.event.id)">✧</button>
  </div>
  <WorldEventPanel :event="ui.worldEventChoice?.event ?? null"
    :options="ui.worldEventChoice?.options ?? []" :feedback="ui.worldEventChoice?.feedback"
    @choose="engine.chooseWorldEvent" @close="engine.closeWorldEvent" />
  <MobileControls
    :active="touchActive"
    :blocked="ui.settingsOpen || ui.mode !== 'play' || !!ui.worldEventChoice"
    :retain="ui.mode === 'level' && !ui.settingsOpen"
    :preferences="accessibilityPreferences"
    @stick="engine.setStick"
    @dash="engine.dash"
  />
  <Es2MenuSystem
    :screen="menuScreen"
    :choice="ui.choice"
    :hero-id="ui.heroId"
    :run-mode="ui.runMode"
    :version="version"
    :profile="menuProfile"
    :meta-state="trainingMeta ?? ui.metaState"
    :meta-status="ui.metaStatus"
    :upgrades="ui.upgrades"
    :audio-unlocked="ui.audioUnlocked"
    :music-on="ui.musicOn && ui.musicVolume > 0"
    :sfx-on="ui.sfxOn && ui.sfxVolume > 0"
    :music-volume="ui.musicVolume"
    :sfx-volume="ui.sfxVolume"
    :settings-open="ui.settingsOpen"
    :upgrade-effect="ui.upgradeEffect"
    :camera-shake="ui.cameraShake"
    :hero-hp-bar="ui.heroHpBar"
    :hero-xp-bar="ui.heroXpBar"
    :ending="ui.ending"
    :summary="ui.summary"
    :run-result="ui.runResult"
    :result-skills="ui.resultSkills"
    :result-relics="ui.resultRelics"
    :rewards="ui.rewards"
    :relics="relicCollection"
    :special-choice="ui.specialChoice"
    :accessibility-preferences="accessibilityPreferences"
    :temporary-locale="!!engine.buildLab"
    :training="!!engine.buildLab"
    @select="engine.selectJob"
    @select-hero="engine.selectHero"
    @mode="engine.selectRunMode"
    @start="engine.start"
    @choose="engine.chooseUpgrade"
    @special-choose="engine.chooseTreasure"
    @special-cancel="engine.cancelTreasure" @reroll="engine.rerollTreasureChoice"
    @purchase="engine.buyPermanentUpgrade"
    @research="engine.purchaseResearch" @talent="purchaseTrainingTalent" @attune="attuneTrainingHall"
    @equipment="engine.purchaseEquipment"
    @bonus="engine.purchaseBonus"
    @cosmetic="engine.selectCosmetic"
    @enable-audio="engine.enableMenuAudio"
    @reset="resetTrainingHall"
    @again="engine.start"
    @home="engine.goMenu"
    @settings="engine.openSettings"
    @close-settings="engine.closeSettings"
    @upgrade-effect="engine.setUpgradeEffect"
    @camera-shake="engine.setCameraShake"
    @hero-hp-bar="engine.setHeroHpBar"
    @hero-xp-bar="engine.setHeroXpBar"
    @toggle-music="engine.toggleMusic"
    @toggle-sfx="engine.toggleSfx"
    @music-volume="engine.setMusicVolume"
    @sfx-volume="engine.setSfxVolume"
    @accessibility="changeAccessibility"
  >
    <template #account><span v-if="engine.buildLab">{{ t("訓練場（無獎勵）") }}</span><Es2CloudAccount v-else :cloud="cloud" :embers="ui.profile.embers" /></template>
    <template v-if="HeroTrialPanel && engine.startHeroTrial" #trial><component :is="HeroTrialPanel" :engine="engine" variant="menu" /></template>
    <template #result-cloud><component v-if="HeroTrialPanel && ui.heroTrialResult" :is="HeroTrialPanel" :engine="engine" variant="result" /><Es2CloudAccount v-else-if="!engine.buildLab" :cloud="cloud" :embers="ui.profile.embers" :notice="accountNotice" result /></template>
  </Es2MenuSystem>
  <Es2AccountToast v-if="ui.mode === 'menu' && accountNotice" :notice="accountNotice" />
  <PauseOverlay :active="ui.mode === 'paused' && !homeConfirmOpen && !ui.settingsOpen" @resume="engine.togglePause" @leave="requestHome" @settings="engine.openSettings">
    <component v-if="BuildLabControls && engine.buildLab && ui.mode === 'paused' && !ui.settingsOpen && !homeConfirmOpen" :is="BuildLabControls" :engine="engine" />
  </PauseOverlay>
  <Es2Dialog :active="homeConfirmOpen" :title="t('返回主選單？')"
    :subtitle="t('戰鬥已暫停。返回主選單將結束本次遠征，未結算的戰鬥進度不會保留。確定要離開嗎？')"
    @cancel="cancelHome">
    <p data-es2-home-confirm class="es2-warning">{{ t('離開後將無法繼續本次遠征。') }}</p>
    <template #actions>
      <button type="button" data-es2-home-cancel data-ui-sfx="managed" class="es2-primary" @click="cancelHome">{{ t('繼續戰鬥') }}</button>
      <button type="button" data-es2-home-accept data-ui-sfx="managed" class="es2-secondary es2-home-exit" @click="confirmHome">{{ t('結束遠征並返回') }}</button>
    </template>
  </Es2Dialog>
  <component v-if="devBossRigReview && BossRigReviewPanel && ui.mode === 'play' && !ui.settingsOpen"
    :is="BossRigReviewPanel" :engine="engine" />
  <component v-if="devPhonePerf && PhoneBattlePerfQa" :is="PhoneBattlePerfQa"
    :in-battle="ui.mode === 'play' && !ui.settingsOpen && !ui.worldEventChoice"
    :in-lobby="ui.mode === 'menu' && !ui.settingsOpen" :hero="ui.heroId" :run-mode="ui.runMode" :rig="devBossRigReview"
    :read-run-time="() => engine.state.time" />
  <component v-if="devShowcase && ContentShowcase" :is="ContentShowcase" :engine="engine" />
</template>

<style scoped>
 .es2-world-markers { position: fixed; inset: 0; z-index: 9; pointer-events: none; }
.es2-world-marker { position: absolute; transform: translate(-50%, -50%); pointer-events: auto;
  min-height: 44px; min-width: 44px; border-radius: 50%; border: 2px solid #efd49f;
  background: #34213bea; color: #fff0ba; font-size: 1.45rem; cursor: pointer;
  box-shadow: 0 0 14px #b6787a88; }
.es2-world-marker:focus-visible { outline: 3px solid white; outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .es2-world-marker { transition: none; } }

/* Keep exit legible but less prominent than the safe continuation. */
:global(.es2-backdrop .es2-home-exit) { border-color: #ba8b80; color: #f0c1b7; }
:global(.es2-backdrop .es2-home-exit:hover:not(:disabled)) { border-color: #d6a49a; }
</style>
