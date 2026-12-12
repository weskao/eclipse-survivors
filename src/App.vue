<script setup lang="ts">
import { atmosphereRequested } from './game/render/pixi-vfx/atmosphere'
import type { PixiSceneSnapshot } from './game/performance/es2/pixi-scene-sample'
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { createEngine, type Engine } from './game/engine'
import { chapterPreviewSettings } from './game/chapter-preview-settings'
import { factionPreviewOptions } from './game/content/enemies/variant-preview'
import { emptyHall, equipHall, purchaseHallTalent } from './game/content/meta/hall-state'
import type { MetaState } from './game/content/meta/state'
import { ART_URLS } from './game/art'
import { WORLD_ART } from './game/render/es2/production-world'
import { chapterBossPhaseLabel, chapterBossPresentation } from './game/content/chapters/encounter'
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
import { t, applyDocumentLocale, getLocale, setLocale } from './i18n'
import HeroSpecialAction from './components/es2/hero-roster/HeroSpecialAction.vue'
import ModeProgress from './components/es2/modes/ModeProgress.vue'
import MythicRushIntermission from './components/es2/modes/MythicRushIntermission.vue'
import WorldEventPanel from './components/es2/world-event-ui/WorldEventPanel.vue'
import type { CombatHudActions, CombatHudFeed } from './components/es2/hud/model'
import Es2MenuSystem from './components/es2/menu/Es2MenuSystem.vue'
import Es2CloudAccount from './components/es2/menu/Es2CloudAccount.vue'
import { campaignRoute } from './game/content/chapters/campaign-routes'
import { useCloudWallet, type AccountNotice } from './cloud/use-cloud-wallet'
import Es2AccountToast from './components/es2/menu/Es2AccountToast.vue'
import MobileControls from './components/es2/accessibility/MobileControls.vue'
import {
  createAccessibilityPreferencesController,
  type AccessibilityPreferences,
} from './game/content/accessibility/preferences'
import PauseOverlay from './components/PauseOverlay.vue'
import { es5EditionPreferences } from './game/content/es5-edition'
import './meta/ui.css'
import './visual-polish.css'
import './settings.css'
import './ui-fidelity.css'

const props = defineProps<{ engine?: Engine }>()
const engine = props.engine ?? createEngine(import.meta.env.DEV && typeof window !== 'undefined'
  ? factionPreviewOptions(window.location.search) : undefined)
const ui = engine.ui
const temporaryLocale = engine.chapterSandbox ? 'chapter' : !!engine.buildLab
const languageBeforePreview = temporaryLocale ? getLocale() : null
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
const showCloudAccount = import.meta.env.VITE_ES5_EDITION !== '1'
const cloud = useCloudWallet(engine, showAccountNotice)
watch(() => ui.mode, mode => {
  if (mode !== 'menu' && mode !== 'result') {
    clearTimeout(accountNoticeTimer)
    accountNotice.value = null
  }
})
const version = __APP_VERSION__
const ContentShowcase = import.meta.env.DEV ? defineAsyncComponent(() => import('./components/ContentShowcase.vue')) : null
const BuildLabControls = (import.meta.env.DEV || import.meta.env.VITE_ES5_EDITION === '1') ? defineAsyncComponent(() => import('./components/BuildLabControls.vue')) : null
const HeroTrialPanel = (import.meta.env.DEV || import.meta.env.VITE_ES5_EDITION === '1') ? defineAsyncComponent(() => import('./components/HeroTrialPanel.vue')) : null
const BossRigReviewPanel = import.meta.env.DEV
  ? defineAsyncComponent(() => import('./components/BossRigReviewPanel.vue')) : null
const devBossRigReview = !engine.apexChallenge && !engine.buildLab && import.meta.env.DEV && typeof location !== 'undefined' &&
  new URLSearchParams(location.search).get('es4HeroRigQa') === '1'
const PhoneBattlePerfQa = import.meta.env.DEV
  ? defineAsyncComponent(() => import('./components/PhoneBattlePerfQa.vue')) : null
const devPhonePerf = import.meta.env.DEV && typeof location !== 'undefined' &&
  new URLSearchParams(location.search).get('es4PhonePerfQa') === '1'
const observePhoneBattleArt = import.meta.env.DEV
  ? (observe?: import('./game/performance/es2/phone-battle-sample').ObserveEnemyArt) => engine.setPhoneArtObserver?.(observe)
  : undefined
const devShowcase = !engine.apexChallenge && !engine.buildLab && import.meta.env.DEV && typeof location !== 'undefined' &&
  new URLSearchParams(location.search).get('content-showcase') === '1'

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const readPhonePixi = import.meta.env.DEV && devPhonePerf && new URLSearchParams(location.search).get('es4PixiPerfQa') === '1'
  ? (): PixiSceneSnapshot | undefined => {
      const surface = canvas.value
      const passes = engine.readPhoneSceneCounters?.()
      if (!surface || !passes) return
      return { backingSize: [surface.width, surface.height], biome: engine.state.currentScene,
        scenePasses: passes.scenePasses ?? 0, sceneFallbacks: passes.sceneFallbacks ?? 0 }
    }
  : undefined
const phonePixiRequested = import.meta.env.DEV && typeof location !== 'undefined' &&
  atmosphereRequested(true, location.search)
const hudRef = useTemplateRef<InstanceType<typeof CombatHud>>('hud')
const touchActive = computed(() => (ui.mode === 'play' || ui.mode === 'level') && ui.coarsePointer)
const worldMarkerButtons = computed(() => {
  void ui.hud
  return ui.worldEventMarkers.flatMap(event => {
    const state = engine.state
    const x = event.x - state.cam.x + state.W * 0.5
    const y = event.y - state.cam.y + state.H * 0.53
    const altar = event.kind === 'events:soul-altar', seal = event.kind === 'events:heaven-seal'
    return x >= 20 && x <= state.W - 20 && y >= 80 && y <= state.H - 25
      ? [{ event, label: altar ? t('靈魂祭壇') : seal ? t('天界封印') : event.kind.slice(7),
          glyph: altar ? '◈' : seal ? '✥' : '✧', left: (x / state.W * 100) + '%', top: (y / state.H * 100) + '%' }] : []
  })
})
const terminalCanvasVisible = computed(() => import.meta.env.DEV && ui.mode === 'result' && !!ui.resultCanvasPending)
const menuScreen = computed<'menu' | 'level' | 'result' | 'hidden'>(() =>
  !terminalCanvasVisible.value && (ui.mode === 'menu' || ui.mode === 'level' || ui.mode === 'result') ? ui.mode : 'hidden')

const accessibility = createAccessibilityPreferencesController(engine.chapterSandbox
  ? chapterPreviewSettings : (engine.apexChallenge || engine.buildLab) ? null : import.meta.env.VITE_ES5_EDITION === '1' ? es5EditionPreferences() : undefined)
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
  const offscreen = boss && !boss.chapterBossId && ui.mode === 'play' && !ui.settingsOpen && !ui.worldEventChoice
    ? locateOffscreenBoss(state, boss) : null
  const warning = ui.mode === 'play' && !ui.settingsOpen && !ui.worldEventChoice
    ? engine.bossArrivalWarning : null
  return {
    boss: boss ? {
      name: boss.chapterBossId ? chapterBossPresentation[boss.chapterBossId].title
        : boss.bossArtId ? (engine.apexChallenge && 'bossId' in engine.apexChallenge ? t('神話 · {boss}', { boss: t(BOSS_DEFINITIONS[boss.bossArtId].title) }) : BOSS_DEFINITIONS[boss.bossArtId].title) : '首領',
      phase: boss.bossPhase, totalPhases: 3,
      ...(boss.chapterBossId ? { chapterPhase: chapterBossPhaseLabel(boss.chapterBossId, boss.bossPhase ?? 1) } : {}),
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
  if (languageBeforePreview) setLocale(languageBeforePreview, chapterPreviewSettings)
  clearTimeout(accountNoticeTimer)
  removeTouchGuard()
  removeCursorAccent()
  motionQuery?.removeEventListener?.('change', syncPresentation)
  clearPresentation()
  unmount?.()
})
</script>

<template>
  <canvas id="game" ref="canvas" :data-es2-combat-scene="ui.mode !== 'menu' && (ui.mode !== 'result' || terminalCanvasVisible) ? '' : undefined" :aria-label="t('奇幻生存戰遊戲畫面')"></canvas>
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
    <template v-if="ui.mode === 'play' && !ui.settingsOpen && !ui.worldEventChoice && ui.objectiveProgress?.mode === 'chaos-arena' && ui.endgamePreview" #compact-mode-progress>
      <ModeProgress :state="ui.objectiveProgress" :preview="ui.endgamePreview" compact-rotation-only />
    </template>
    <template v-if="ui.mode === 'play' && (ui.objectiveProgress || ui.mythicRush || ui.heroTrialProgress)" #mode-progress>
      <component v-if="HeroTrialPanel && ui.heroTrialProgress" :is="HeroTrialPanel" :engine="engine" variant="hud" />
      <ModeProgress v-else-if="ui.objectiveProgress" :state="ui.objectiveProgress" :preview="ui.endgamePreview" />
      <section v-else-if="ui.mythicRush" class="es5-rush-progress" role="status">{{ t('神話連戰') }} · {{ ui.mythicRush.clears }}/4 · {{ t('候選終局試玩 · 無永久獎勵') }}</section>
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
      :aria-label="t('互動世界事件 {kind}', { kind: marker.label })"
      @click="engine.openWorldEvent(marker.event.id)">{{ marker.glyph }}</button>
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
  <p v-if="ui.evolvedArtStatus && !ui.settingsOpen && (ui.mode === 'menu' || ui.mode === 'result')"
    class="es5-evolved-art-status" data-es5-evolved-art-status
    :role="ui.evolvedArtStatus === 'failed' ? 'alert' : 'status'">
    {{ ui.evolvedArtStatus === 'loading' ? t('正在載入進化魔物美術…') : t('進化魔物美術無法載入，請返回模式選單後重試。') }}
  </p>
  <p v-if="ui.chapterArtStatus && !ui.settingsOpen && (ui.mode === 'menu' || ui.mode === 'result')"
    class="es5-evolved-art-status" data-es5-chapter-art-status :role="ui.chapterArtStatus === 'failed' ? 'alert' : 'status'">
    {{ ui.chapterArtStatus === 'loading' ? t('正在載入章節首領美術…') : t('章節首領美術無法載入，請返回模式選單後重試。') }}
  </p>
  <Es2MenuSystem
    :screen="menuScreen"
    :choice="ui.choice"
    :hero-id="ui.heroId"
    :run-mode="ui.runMode"
    :fixed-campaign="engine.campaignChapter ? campaignRoute(engine.campaignChapter) : undefined"
    :preview-difficulty="ui.previewDifficulty"
    :difficulty-unlocks="ui.difficultyUnlocks"
    :mastery-preview="ui.masteryPreview"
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
    :temporary-locale="temporaryLocale"
    :training="!!engine.buildLab"
    @select="engine.selectJob"
    @select-hero="engine.selectHero"
    @mode="engine.selectRunMode"
    @difficulty="engine.selectDifficulty?.($event)"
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
    <template v-if="$slots['hero-action']" #hero-action><slot name="hero-action" /></template>
    <template v-if="$slots['preview-return']" #preview-return><slot name="preview-return" /></template>
    <template #account><span v-if="engine.buildLab">{{ t("訓練場（無獎勵）") }}</span><Es2CloudAccount v-else-if="showCloudAccount" :cloud="cloud" :embers="ui.profile.embers" /></template>
    <template v-if="HeroTrialPanel && engine.startHeroTrial" #trial><component :is="HeroTrialPanel" :engine="engine" variant="menu" /></template>
    <template #result-cloud>
      <div v-if="engine.apexChallenge" data-es5-apex-result role="status">
        <strong v-if="'bossId' in engine.apexChallenge">{{ t('神話 · {boss}', { boss: t(BOSS_DEFINITIONS[engine.apexChallenge.bossId].title) }) }}</strong>
        <strong>{{ t('個人最佳紀錄') }}</strong>
        <p v-if="engine.apexPersonalBest && 'bossId' in engine.apexChallenge">{{ t(engine.apexPersonalBest.victory ? '最快通關 {seconds} 秒' : '最長生存 {seconds} 秒', { seconds: engine.apexPersonalBest.seconds }) }}</p>
        <p v-else-if="engine.apexPersonalBest">{{ t('擊敗 {kills} · 存活 {seconds} 秒', { kills: engine.apexPersonalBest.kills, seconds: engine.apexPersonalBest.seconds }) }}</p>
        <p v-else-if="!engine.apexRecordStatus">{{ t('尚無已保存紀錄') }}</p>
        <p v-if="engine.apexRecordStatus === 'pending'">{{ t('正在儲存個人最佳紀錄…') }}</p>
        <p v-else-if="engine.apexRecordStatus === 'unavailable'">{{ t('無法儲存本次試煉紀錄') }}</p>
        <small>{{ t('獨立試煉 · 不發放永久獎勵') }}</small>
      </div>
      <component v-else-if="HeroTrialPanel && ui.heroTrialResult" :is="HeroTrialPanel" :engine="engine" variant="result" />
      <Es2CloudAccount v-else-if="!engine.buildLab" :cloud="cloud" :embers="ui.profile.embers" :notice="accountNotice" result />
    </template>
  </Es2MenuSystem>
  <Es2AccountToast v-if="ui.mode === 'menu' && accountNotice" :notice="accountNotice" />
  <MythicRushIntermission v-if="ui.mode==='paused' && ui.mythicRush?.intermission && !ui.settingsOpen" :clears="ui.mythicRush.clears" :hp-pct="ui.hud.hpPct" :choose="engine.chooseMythicIntermission" @leave="engine.goMenu()" />
  <PauseOverlay :active="ui.mode === 'paused' && !ui.mythicRush?.intermission && !homeConfirmOpen && !ui.settingsOpen" @resume="engine.togglePause" @leave="requestHome" @settings="engine.openSettings">
    <component v-if="BuildLabControls && engine.buildLab && ui.mode === 'paused' && !ui.settingsOpen && !homeConfirmOpen" :is="BuildLabControls" :engine="engine" />
  </PauseOverlay>
  <Es2Dialog :active="homeConfirmOpen" :managed-dismiss="resumeAfterHomeCancel" :title="t('返回主選單？')"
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
    :read-run-time="() => engine.state.time" :set-art-observer="observePhoneBattleArt!"
    :read-pixi="readPhonePixi" :pixi-requested="phonePixiRequested" />
  <component v-if="devShowcase && ContentShowcase" :is="ContentShowcase" :engine="engine" />
</template>

<style scoped>
.es5-evolved-art-status{position:fixed;inset-inline:8px;top:calc(max(.5rem,env(safe-area-inset-top)) + 52px);
 z-index:251;margin:0 auto;max-width:30rem;padding:.62rem .8rem;border:1px solid #b99c72;border-radius:10px;
 background:#201a2a;color:#f4e8d8;text-align:center;overflow-wrap:anywhere;pointer-events:none}
.es5-rush-progress{padding:10px;border:1px solid #b99c729e;border-radius:10px;background:#201a2ad9;color:#f4e8d8;overflow-wrap:anywhere}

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
