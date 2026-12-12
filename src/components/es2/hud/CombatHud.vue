<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue'
import { animatedEs2ImageSrc, skillImageSrc, stillEs2ImageSrc } from '../../../game/ui-art'
import { RELIC_BY_ID, RELIC_RARITY_LABELS, type RelicId } from '../../../game/content/relics/catalog'
import { relicArtUrl } from '../../../game/relic-art'
import { equippedSkillStats } from '../../../game/upgrade-preview'
import { WORLD_ART } from '../../../game/render/es2/production-world'
import { vImageShimmer } from '../../shared/image-shimmer'
import AudioControl from '../../AudioControl.vue'
import { t } from '../../../i18n'
import { LOW_HP_PCT } from '../../../game/constants'
import { healthBarColor } from '../../../game/render/health-bars'
import type { MotionSetting } from '../../../game/content/accessibility/preferences'
import { useHeroHealthMotion } from './hero-health-motion'
import { es5UiEnabled } from '../../../game/audio/es5-interface'
import { lowHealthTier } from './low-health'
import '../../../styles/es2/low-health.css'
import HeroPortrait from '../hero-roster/HeroPortrait.vue'
import type { BossPhaseReveal, HudView } from '../../../game/store'
import { BOSS_DEFINITIONS } from '../../../game/content/bosses/definitions'
import BossPhaseRevealBanner from './BossPhaseRevealBanner.vue'
import type { HeroId, JobId } from '../../../game/types'
import { projectCombatHud, type CombatHudActions, type CombatHudFeed, type CombatHudSnapshot } from './model'
import '../../../styles/es2/hud.css'

const props = withDefaults(defineProps<{
  active: boolean
  choice: JobId
  heroId?: HeroId
  hud: HudView
  actions: CombatHudActions
  feed?: CombatHudFeed
  expectedFeed?: CombatHudSnapshot
  musicOn?: boolean
  sfxOn?: boolean
  musicVolume?: number
  sfxVolume?: number
  audioActive?: boolean
  canReturnHome?: boolean
  showHeroLowHealthWarning?: boolean
  healthMotion?: MotionSetting
  bossPhaseReveal?: BossPhaseReveal | null
}>(), {
  // Omission permits inspection for standalone hosts; only true shows return controls.
  canReturnHome: undefined,
  audioActive: true,
  showHeroLowHealthWarning: true,
})

const view = computed(() => projectCombatHud(props.hud, props.choice, props.feed, props.expectedFeed))
const hudMotion = computed(() => props.healthMotion ?? 'system')
const skillStill = (skill: (typeof view.value.skills)[number]) => stillEs2ImageSrc(skill.id) ?? skill.iconSrc
const healthMeter = shallowRef<HTMLElement | null>(null)
useHeroHealthMotion(healthMeter, () => view.value.health.percent, () => props.active, () => props.healthMotion ?? 'system', () => props.hud.heroCriticalVersion ?? 0)
const bossMeter = shallowRef<HTMLElement | null>(null)
useHeroHealthMotion(bossMeter, () => view.value.boss?.percent ?? 0, () => props.active && !!view.value.boss, () => props.healthMotion ?? 'system', () => props.hud.bossCriticalVersion ?? 0)
const lifeTier = computed(() => props.active && props.showHeroLowHealthWarning ? lowHealthTier(view.value.health.percent) : 'normal')
const lifeMessage = computed(() => lifeTier.value === 'warning' ? '血量偏低' : lifeTier.value === 'critical' ? '生命危急' : '瀕死')
// Skill and relic IDs are namespaced so even a custom content ID cannot collide.
type DetailId = `skill:${string}` | `relic:${string}`
type HudRelic = NonNullable<CombatHudFeed['relics']>[number]
const selectedId = ref<DetailId | null>(null)
const hoveredId = ref<DetailId | null>(null)
const focusedId = ref<DetailId | null>(null)
// Keyboard inspection stays stable while the pointer moves through the equipment dock.
const detailId = computed(() => focusedId.value ?? hoveredId.value ?? selectedId.value)
const detailPanelId = useId()
const equipmentDock = shallowRef<HTMLElement | null>(null)
const skillKey = (id: string): DetailId => `skill:${id}`
const relicKey = (id: string): DetailId => `relic:${id}`
const canInspect = () => props.active && props.canReturnHome !== false
const detailSound = (id: DetailId) => !es5UiEnabled() ? undefined
  : !canInspect() ? 'silent' : selectedId.value === id ? 'back' : 'inspect'
function clearPreview(): void {
  hoveredId.value = null
  focusedId.value = null
}
function clearDetail(): void {
  selectedId.value = null
  clearPreview()
}
function previewItem(event: PointerEvent, id: DetailId): void {
  if (canInspect() && event.pointerType === 'mouse') hoveredId.value = id
}
function focusItem(event: FocusEvent, id: DetailId): void {
  if (canInspect() && event.currentTarget instanceof HTMLElement && event.currentTarget.matches(':focus-visible')) focusedId.value = id
}
function leaveItem(event: PointerEvent, id: DetailId): void {
  if (event.pointerType === 'mouse' && hoveredId.value === id) hoveredId.value = null
}
function blurItem(id: DetailId): void {
  if (focusedId.value === id) focusedId.value = null
}
function toggleDetail(id: DetailId): void {
  if (!canInspect()) return
  clearPreview()
  selectedId.value = selectedId.value === id ? null : id
}
function relicDefinition(relic: HudRelic) {
  return RELIC_BY_ID.get(relic.id as RelicId)
}
// The vault, reward cards and result panel all resolve authored relic art here.
// Retain the supplied art/glyph only for non-catalogue host extensions.
function relicImage(relic: HudRelic): string | undefined {
  return relicDefinition(relic) ? relicArtUrl(relic.id) : relic.iconSrc
}
const hudRoot = shallowRef<HTMLElement | null>(null)
const infoOpen = ref(false)
const infoButton = shallowRef<HTMLElement | null>(null)
const infoPanel = shallowRef<HTMLElement | null>(null)
function closeInfo(restoreFocus = false): void {
  const wasOpen = infoOpen.value
  infoOpen.value = false
  clearDetail()
  if (wasOpen && restoreFocus) infoButton.value?.focus()
}
function onViewportChange(): void { closeInfo() }
function onDocumentPointer(event: PointerEvent): void {
  if (!(event.target instanceof Node)) return
  if (!equipmentDock.value?.contains(event.target)) clearDetail()
  if (infoOpen.value && !infoButton.value?.contains(event.target) && !infoPanel.value?.contains(event.target)) closeInfo()
}
function onDocumentKey(event: KeyboardEvent): void {
  if (event.key === 'Escape' && detailId.value) {
    event.preventDefault()
    event.stopImmediatePropagation()
    // Focus/hover previews dismiss quietly; only deliberate pinning owns a cue.
    if (selectedId.value) playDismiss(equipmentDock.value)
    clearDetail()
    return
  }
  if (infoOpen.value && event.key === 'Escape') {
    event.preventDefault()
    event.stopImmediatePropagation()
    playDismiss(infoButton.value)
    closeInfo(true)
  }
}
function playDismiss(anchor: HTMLElement | null): void {
  if (es5UiEnabled()) anchor?.dispatchEvent(new Event('es5-ui-dismiss', { bubbles: true }))
}
watch(() => [props.active, props.canReturnHome], ([active, canReturnHome]) => {
  if (!active || canReturnHome === false) closeInfo()
}, { flush: 'sync' })
onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointer)
  document.addEventListener('keydown', onDocumentKey)
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('orientationchange', onViewportChange)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointer)
  document.removeEventListener('keydown', onDocumentKey)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('orientationchange', onViewportChange)
})
watch(() => props.active, active => {
  if (active) return
  clearDetail()
  if (typeof document !== 'undefined' && hudRoot.value?.contains(document.activeElement)) {
    (document.activeElement as HTMLElement).blur()
  }
}, { flush: 'sync' })
const chapterStatus = ref('')
const chapterMessage = computed(() => {
  const boss = view.value.boss
  return boss?.chapterPhase ? t(boss.name) + ' · ' + t(boss.chapterPhase) : ''
})
const latestNotice = computed(() => view.value.notices.at(-1))
watch([() => props.active, chapterMessage, latestNotice], ([active, phase, notice], [previouslyActive, lastPhase, lastNotice]) => {
  if (!active || !phase) chapterStatus.value = ''
  else if (!previouslyActive || phase !== lastPhase) chapterStatus.value = phase
  else if (notice && notice.id !== lastNotice?.id) chapterStatus.value = t(notice.text)
}, { immediate: true })
const liveAnnouncement = computed(() => {
  if (!props.active) return ''
  const boss = view.value.boss
  if (boss?.chapterPhase) return chapterStatus.value
  return view.value.notices.at(-1)?.text
    ?? (view.value.wave?.announcement
      ? '第 ' + view.value.wave.number + ' 波：' + view.value.wave.announcement
      : view.value.boss?.phase ? '首領進入第 ' + view.value.boss.phase + ' 階段' : '')
})
const selectedSkill = computed(() => view.value.skills.find(skill => skillKey(skill.id) === detailId.value) ?? null)
const selectedRelic = computed(() => view.value.relics.find(relic => relicKey(relic.id) === detailId.value) ?? null)
const selectedRelicDefinition = computed(() => selectedRelic.value ? relicDefinition(selectedRelic.value) : undefined)
const skillStats = computed(() => {
  const skill = selectedSkill.value
  if (!skill) return []
  const rows = equippedSkillStats(skill.id, skill.level, skill.maxLevel)
  if (!rows.some(row => row.label === '技能冷卻時間') && skill.baseCooldown && Number.isFinite(skill.baseCooldown)) {
    rows.push({ label: '技能冷卻時間', value: Number(skill.baseCooldown.toFixed(2)) + 's' })
  }
  return rows
})
const detail = computed(() => {
  const skill = selectedSkill.value
  if (skill) return {
    title: skill.title, rarity: skill.rarity, icon: skill.icon, description: skill.description,
    image: skill.iconSrc ?? (!skill.id.includes(':') ? skillImageSrc(skill.id) : undefined),
  }
  const relic = selectedRelic.value
  return relic ? {
    title: relic.title, rarity: relic.rarity, icon: relic.icon, description: selectedRelicDefinition.value?.description,
    image: relicImage(relic),
  } : null
})
const availableDetails = computed(() => new Set<DetailId>([
  ...view.value.skills.map(skill => skillKey(skill.id)),
  ...view.value.relics.map(relic => relicKey(relic.id)),
]))
watch(availableDetails, available => {
  if (selectedId.value && !available.has(selectedId.value)) selectedId.value = null
  if (hoveredId.value && !available.has(hoveredId.value)) hoveredId.value = null
  if (focusedId.value && !available.has(focusedId.value)) focusedId.value = null
})
watch(() => props.expectedFeed?.runId ?? props.feed?.snapshot?.runId, clearDetail)
/** Preserves engine.mount(canvas, minimap) without touching App.vue or shared engine. */
const minimap = shallowRef<HTMLCanvasElement | null>(null)
defineExpose({ minimap })

const skillDescription = (skill: (typeof view.value.skills)[number]): string =>
  [skill.title, '等級 ' + skill.level + '/' + skill.maxLevel,
    skill.evolved ? '已進化' : '',
    skill.cooldown > 0 ? '冷卻 ' + skill.cooldown.toFixed(1) + ' 秒' : '可用'].filter(Boolean).join(' · ')
</script>

<template>
  <!-- Always mount minimap: engine.mount captures its ref before the first run. -->
  <aside ref="hudRoot" class="es2-hud" :class="{ 'es2-hud--active': active, 'es2-hud--details-open': infoOpen }" :data-es2-life-tier="lifeTier" :aria-hidden="!active" :inert="!active" :aria-label="t('戰鬥資訊')">
    <div v-if="lifeTier === 'critical' || lifeTier === 'emergency'" class="es2-hud__life-vignette" data-es2-life-vignette aria-hidden="true"></div>
    <span data-es2-announcement class="es2-hud__sr-only" role="status" aria-live="polite" aria-atomic="true">{{ t(liveAnnouncement) }}</span>
    <header class="es2-hud__top">
      <div class="es2-hud__hero es2-hud__plate">
        <div class="es2-hud__portrait">
          <HeroPortrait :hero-id="heroId ?? choice" alt="" />
          <span aria-hidden="true" class="es2-hud__portrait-corner">✧</span>
          <span v-if="lifeTier === 'warning' || lifeTier === 'critical' || lifeTier === 'emergency'" class="es2-hud__life-alert" data-es2-life-alert role="status" :aria-label="t(lifeMessage)"><span aria-hidden="true">♥</span></span>
        </div>
        <div class="es2-hud__vitals">
          <div class="es2-hud__identity">
            <span v-if="lifeTier === 'warning' || lifeTier === 'critical' || lifeTier === 'emergency'" class="es2-hud__eyebrow es2-hud__life-message" data-es2-life-message>{{ t(lifeMessage) }}</span>
            <span v-else class="es2-hud__eyebrow es2-hud__hero-eyebrow">{{ t('ECLIPSE · 英雄') }}</span>
            <strong>{{ t(view.identity) }}</strong>
          </div>
          <div class="es2-hud__health-head"><span><img class="es2-world-hud-icon" :src="WORLD_ART.ui['hud-health']" alt="" />{{ t("生命值") }}</span><span>{{ t(view.health.label) }}</span></div>
          <div ref="healthMeter" class="es2-hud__track es2-hud__track--health" :class="{ 'es2-hud__track--critical': showHeroLowHealthWarning && view.health.percent <= LOW_HP_PCT }"
            role="progressbar" :aria-label="t('生命值')" :aria-valuenow="view.health.percent"
            aria-valuemin="0" aria-valuemax="100" :style="{ '--es2-progress': view.health.percent / 100 }">
            <span class="es2-hud__track-trail" aria-hidden="true"></span>
            <span class="es2-hud__track-fill" aria-hidden="true"></span>
          </div>
          <div class="es2-hud__health-head es2-hud__health-head--xp"><span><img class="es2-world-hud-icon" :src="WORLD_ART.ui['hud-xp']" alt="" />{{ t("經驗值") }}</span><span>{{ Math.round(view.experience) }}%</span></div>
          <div :key="view.identity" class="es2-hud__track es2-hud__track--xp" role="progressbar"
            :aria-label="t('經驗值')" :aria-valuenow="view.experience"
            aria-valuemin="0" aria-valuemax="100" :style="{ '--es2-progress': view.experience / 100 }">
            <span class="es2-hud__track-fill" aria-hidden="true"></span>
          </div>
        </div>
      </div>
      <div class="es2-hud__top-right">
        <div class="es2-hud__counter-row">
          <button v-if="active && canReturnHome" ref="infoButton" type="button" class="es2-hud__info-toggle" :data-ui-sfx="infoOpen ? 'back' : 'inspect'"
            data-es2-info-toggle data-es5-audio-dismiss aria-controls="es2-combat-info-panel" :aria-expanded="infoOpen"
            :aria-label="t('戰鬥資訊')" @click="infoOpen ? closeInfo() : infoOpen = true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
              stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false">
              <path d="M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10" />
            </svg>
          </button>
        <div class="es2-hud__counters es2-hud__plate" :aria-label="t('戰鬥統計')">
          <div class="es2-hud__counter"><span aria-hidden="true">◷</span><span>{{ view.timer }}</span><small>{{ t('TIME') }}</small></div>
          <div class="es2-hud__counter"><span aria-hidden="true">☠</span><span>{{ view.kills }}</span><small>{{ t('KILLS') }}</small></div>
          <div v-if="view.combo && view.combo.count > 1" class="es2-hud__counter es2-hud__counter--combo" data-es2-combo>
            <span aria-hidden="true">✦</span><span>{{ view.combo.count }}×</span><small>{{ t('COMBO') }}</small>
          </div>
        </div>
        </div>
        <nav class="es2-hud__controls es2-hud__plate" :aria-label="t('戰鬥操作')">
          <AudioControl v-if="actions.toggleMusic && actions.toggleSfx && actions.setMusicVolume && actions.setSfxVolume && musicOn !== undefined && sfxOn !== undefined && musicVolume !== undefined && sfxVolume !== undefined"
            context="hud" compact :active="active && (audioActive ?? true)"
            :music-on="musicOn ?? false" :sfx-on="sfxOn ?? false"
            :music-volume="musicVolume!" :sfx-volume="sfxVolume!"
            @toggle-music="actions.toggleMusic?.()" @toggle-sfx="actions.toggleSfx?.()"
            @music-volume="actions.setMusicVolume?.($event)" @sfx-volume="actions.setSfxVolume?.($event)" />
          <button v-if="canReturnHome && actions.home" type="button" class="es2-hud__control-button" data-es2-home data-ui-sfx="managed" :aria-label="t('返回主選單')" :title="t('返回主選單')" @click="actions.home()">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5M5.5 9.5V21h13V9.5M9.5 21v-7h5v7"/></svg>
          </button>
          <button type="button" class="es2-hud__control-button" data-es2-settings data-ui-sfx="managed" :aria-label="t('開啟設定')" :title="t('設定')" @click="actions.settings()">⚙</button>
          <button type="button" class="es2-hud__control-button" data-es2-pause data-ui-sfx="managed" :aria-label="t('暫停遊戲')" aria-keyshortcuts="P" :title="t('暫停（P）')" @click="actions.pause()">Ⅱ</button>
        </nav>
        <div class="es2-hud__map es2-hud__plate">
          <span class="es2-hud__eyebrow">{{ t("✦ 戰場地圖") }}</span>
          <canvas ref="minimap" width="152" height="110" :aria-label="t('戰場小地圖')"></canvas>
        </div>
      </div>
      <div class="es2-hud__encounter-stack">
        <div v-if="hud.sceneTitle" class="es2-hud__scene-title" data-es2-scene-title>{{ t(hud.sceneTitle) }}</div>
        <div v-if="view.boss || view.wave || view.bossWarning" class="es2-hud__encounter" data-es2-encounter>
          <section v-if="!view.boss && view.bossWarning" class="es2-hud__boss-warning es2-hud__plate"
            data-es2-boss-warning :class="{ 'es2-hud__boss-warning--urgent': view.bossWarning.urgent }"
            :style="{ '--es2-warning-accent': view.bossWarning.color }"
            :aria-label="t('首領即將降臨') + ' · ' + t(view.bossWarning.name) + ' · ' + view.bossWarning.seconds + ' ' + t('秒')">
            <div class="es2-hud__boss-warning-row">
              <span class="es2-hud__boss-warning-sigil" aria-hidden="true">⚠</span>
              <div class="es2-hud__boss-warning-text">
                <span>{{ t('首領即將降臨') }}</span>
                <strong>{{ t(view.bossWarning.name) }}</strong>
              </div>
              <div class="es2-hud__boss-warning-count" aria-hidden="true">
                <b>{{ String(view.bossWarning.seconds).padStart(2, '0') }}</b><small>SEC</small>
              </div>
            </div>
            <div class="es2-hud__boss-warning-track" aria-hidden="true">
              <span :style="{ transform: 'scaleX(' + view.bossWarning.progress + ')' }"></span>
            </div>
          </section>
          <section v-if="view.boss" class="es2-hud__boss es2-hud__plate" data-es2-boss :data-phase-revealing="bossPhaseReveal?.phase" :style="bossPhaseReveal ? { '--es2-phase-accent': BOSS_DEFINITIONS[bossPhaseReveal.boss].color } : undefined" :aria-label="t('首領生命')">
            <div class="es2-hud__boss-heading">
              <span>☠ {{ t(view.boss.name) }}<template v-if="view.boss.chapterPhase"> · {{ t(view.boss.chapterPhase) }}</template></span>
              <span v-if="view.boss.phase !== undefined" class="es2-hud__boss-phase">
                {{ t('PHASE') }} {{ view.boss.phase }}<template v-if="view.boss.totalPhases !== undefined"> / {{ view.boss.totalPhases }}</template>
              </span>
            </div>
            <div class="boss-meter-frame">
            <div ref="bossMeter" class="es2-hud__track es2-hud__track--boss" role="progressbar" :aria-label="t('首領生命值')"
              :aria-valuenow="view.boss.percent" aria-valuemin="0" aria-valuemax="100"
              :style="{ '--es2-progress': view.boss.percent / 100, '--es2-boss-hp-color': healthBarColor(view.boss.percent / 100, 'boss') }">
              <span class="es2-hud__track-trail" aria-hidden="true"></span>
              <span class="es2-hud__track-fill" aria-hidden="true"></span>
            </div>
            </div>
            <BossPhaseRevealBanner v-if="active && bossPhaseReveal" :key="bossPhaseReveal.serial" :reveal="bossPhaseReveal" />
          </section>
          <div v-if="view.wave" class="es2-hud__wave es2-hud__plate" data-es2-wave :aria-label="t('波次')">
            <span class="es2-hud__eyebrow">{{ t('WAVE') }} {{ view.wave.number }}</span>
            <strong v-if="view.wave.announcement">{{ t(view.wave.announcement) }}</strong>
            <div v-if="view.wave.progressPct !== undefined" class="es2-hud__wave-track" role="progressbar" :aria-label="t('波次進度')"
              :aria-valuenow="view.wave.progressPct" aria-valuemin="0" aria-valuemax="100"
              :style="{ '--es2-progress': view.wave.progressPct / 100 }">
              <span aria-hidden="true"></span>
            </div>
          </div>
        </div>
      </div>
    </header>
    <div v-if="active && !infoOpen && $slots['compact-mode-progress']" class="es2-hud__compact-rotation" data-es5-compact-rotation>
      <slot name="compact-mode-progress" />
    </div>
    <div v-if="active && view.boss?.offscreen && !infoOpen" class="es2-hud__boss-pointer" data-es2-boss-pointer
      role="img" :aria-label="t(view.boss.name) + ' · ' + t('距離') + ' ' + view.boss.offscreen.distance"
      :style="{
        left: view.boss.offscreen.left + 'px',
        top: view.boss.offscreen.top + 'px',
        '--es2-bearing': view.boss.offscreen.angle + 'deg',
      }">
      <svg class="es2-hud__boss-pointer-arrow" viewBox="0 0 24 24" aria-hidden="true" fill="none"
        stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 12h17m-7-7 7 7-7 7" />
      </svg>
      <span class="es2-hud__boss-pointer-icon" data-es2-boss-icon aria-hidden="true"
        :class="{ 'es2-hud__boss-pointer-icon--atlas': view.boss.offscreen.atlas }"
        :style="{ backgroundImage: 'url(' + view.boss.offscreen.artSrc + ')' }"></span>
      <span class="es2-hud__boss-pointer-distance" aria-hidden="true">{{ t('距離') }} {{ view.boss.offscreen.distance }}</span>
    </div>
    <div v-if="view.notices.some(notice => notice.kind === 'critical')" class="es2-hud__urgent-notice" aria-hidden="true">
      {{ t(view.notices.find(notice => notice.kind === 'critical')?.text ?? '') }}
    </div>
    <div id="es2-combat-info-panel" ref="infoPanel" class="es2-hud__info-drawer"
      data-es2-info-panel :aria-label="t('戰鬥資訊')">
      <div class="es2-hud__info-heading">
        <strong>{{ t('戰鬥資訊') }}</strong>
        <button type="button" data-es2-info-close :aria-label="t('關閉對話視窗')" @click="closeInfo(true)">×</button>
      </div>
    <section v-if="view.statuses.length" class="es2-hud__statuses es2-hud__plate" :aria-label="t('暫時效果')">
      <span v-for="status in view.statuses" :key="status.id" :data-es2-status="status.id"
        class="es2-hud__status" :class="'es2-hud__status--' + status.kind"
        :title="status.remainingSeconds !== undefined ? t('{title} · {seconds} 秒', { title: t(status.title), seconds: status.remainingSeconds.toFixed(1) }) : t(status.title)">
        <span aria-hidden="true">{{ status.icon ?? (status.kind === 'buff' ? '✦' : '◆') }}</span>
        {{ t(status.title) }}
        <small v-if="status.remainingSeconds !== undefined">{{ status.remainingSeconds.toFixed(1) }}s</small>
      </span>
    </section>
    <div v-if="$slots['mode-progress'] || view.objective || view.objectives.length || view.notices.length"
      class="es2-hud__side" data-es2-information-rail>
      <div v-if="$slots['mode-progress']" class="es2-hud__mode-progress"><slot name="mode-progress" /></div>
      <section v-if="view.objective || view.objectives.length" class="es2-hud__objectives es2-hud__plate" :aria-label="t('任務目標')">
        <div class="es2-hud__section-label"><img class="es2-world-hud-icon" :src="WORLD_ART.ui['hud-quest']" alt="" />{{ t("目前目標") }}</div>
        <p v-if="view.objective">{{ t(view.objective) }}</p>
        <ul v-if="view.objectives.length">
          <li v-for="item in view.objectives" :key="item.id" :class="{ 'es2-hud__complete': item.complete }">
            <span>{{ item.complete ? '✓' : '◇' }} {{ t(item.title) }}</span>
            <span v-if="item.progress !== undefined && item.target !== undefined">{{ item.progress }}/{{ item.target }}</span>
          </li>
        </ul>
      </section>
      <section v-if="view.notices.length" class="es2-hud__notices" :aria-label="t('戰鬥通知')">
        <div v-for="notice in view.notices" :key="notice.id" class="es2-hud__notice"
          :class="'es2-hud__notice--' + notice.kind">{{ t(notice.text) }}</div>
      </section>
    </div>
    <footer ref="equipmentDock" class="es2-hud__bottom" data-es5-audio-dismiss>
      <div v-if="view.relics.length" class="es2-hud__relics es2-hud__plate" :aria-label="t('已裝備遺物')">
        <span class="es2-hud__eyebrow">{{ t('RELICS') }}</span>
        <div class="es2-hud__relic-grid">
          <button v-for="relic in view.relics" :key="relic.id" type="button" :data-es2-relic="relic.id"
            class="es2-hud__relic" :class="'es2-hud__rarity--' + relic.rarity"
            :title="detailId === relicKey(relic.id) ? undefined : t(relic.title)" :aria-label="t(relic.title)"
            :data-ui-sfx="detailSound(relicKey(relic.id))"
            :aria-pressed="selectedId === relicKey(relic.id)" :aria-describedby="detailId === relicKey(relic.id) ? detailPanelId : undefined"
            @pointerenter="previewItem($event, relicKey(relic.id))" @pointerleave="leaveItem($event, relicKey(relic.id))"
            @focus="focusItem($event, relicKey(relic.id))" @blur="blurItem(relicKey(relic.id))"
            @click.stop="toggleDetail(relicKey(relic.id))">
            <img v-if="relicImage(relic)" v-image-shimmer="relicImage(relic)" :src="relicImage(relic)" alt="" decoding="async" draggable="false" />
            <span v-else aria-hidden="true">{{ relic.icon }}</span>
            <small v-if="relic.stacks && relic.stacks > 1" class="es2-hud__relic-stack" :aria-label="t('疊加數量')">×{{ relic.stacks }}</small>
          </button>
        </div>
      </div>
      <div class="es2-hud__equipment es2-hud__plate">
        <div class="es2-hud__equipment-head"><span class="es2-hud__section-label">{{ t("✧ 武器與技能") }}</span><small>{{ view.skills.length }} {{ t('EQUIPPED') }}</small></div>
        <div class="es2-hud__skills" role="group" :aria-label="t('已裝備技能')">
          <button v-for="skill in view.skills" :key="skill.id" type="button" :data-es2-skill="skill.id"
            class="es2-hud__skill" :class="['es2-hud__rarity--' + skill.rarity, { 'es2-hud__skill--evolved': skill.evolved }]"
            :aria-label="t(skillDescription(skill))" :title="detailId === skillKey(skill.id) ? undefined : t(skillDescription(skill))"
            :data-ui-sfx="detailSound(skillKey(skill.id))"
            :aria-pressed="selectedId === skillKey(skill.id)" :aria-describedby="detailId === skillKey(skill.id) ? detailPanelId : undefined"
            @pointerenter="previewItem($event, skillKey(skill.id))" @pointerleave="leaveItem($event, skillKey(skill.id))"
            @focus="focusItem($event, skillKey(skill.id))" @blur="blurItem(skillKey(skill.id))"
            @click.stop="toggleDetail(skillKey(skill.id))">
            <picture v-if="animatedEs2ImageSrc(skill.id)">
              <source v-if="hudMotion === 'system'" media="(prefers-reduced-motion: reduce)" :srcset="skillStill(skill)" />
              <img :src="hudMotion === 'on' ? skillStill(skill) : animatedEs2ImageSrc(skill.id)" alt="" decoding="async" draggable="false" />
            </picture>
            <img v-else-if="skill.iconSrc || !skill.id.includes(':')" :src="skill.iconSrc ?? skillImageSrc(skill.id)" alt="" decoding="async" />
            <span v-else aria-hidden="true" class="es2-hud__skill-glyph">{{ skill.icon }}</span>
            <span class="es2-hud__cooldown" aria-hidden="true" :style="{ '--es2-cooldown': skill.cooldownPct + '%' }"></span>
            <img v-if="skill.cooldown > 0" class="es2-hud__cooldown-icon" :src="WORLD_ART.ui['hud-cooldown']" data-es2-cooldown-art alt="" loading="lazy" decoding="async" />
            <span class="es2-hud__skill-level">Lv.{{ skill.level }}</span>
            <span v-if="skill.evolved" class="es2-hud__evolved" aria-hidden="true">✦</span>
          </button>
          <span v-if="view.skills.length === 0" class="es2-hud__no-skills">{{ t("尚未取得技能") }}</span>
        </div>
      </div>
      <div v-if="detail" :id="detailPanelId" class="es2-hud__selected es2-hud__item-detail"
        data-es2-equipment-detail :data-es2-skill-detail="selectedSkill ? '' : undefined" :data-es2-relic-detail="selectedRelic ? '' : undefined"
        :data-pinned="selectedId === detailId ? 'true' : undefined"
        :role="selectedId === detailId ? 'region' : 'tooltip'" :aria-label="t(detail.title)">
        <div class="es2-hud__item-detail-head">
          <img v-if="detail.image" v-image-shimmer="detail.image" :src="detail.image" alt="" decoding="async" draggable="false" />
          <span v-else aria-hidden="true">{{ detail.icon }}</span>
          <strong>{{ t(detail.title) }}</strong>
          <span :class="'es2-hud__rarity--' + detail.rarity">{{ t(RELIC_RARITY_LABELS[detail.rarity]) }}</span>
        </div>
        <div v-if="selectedSkill" class="es2-hud__item-detail-meta">
          <span>Lv.{{ selectedSkill.level }}/{{ selectedSkill.maxLevel }}</span>
          <span v-if="selectedSkill.evolved">{{ t('已進化') }}</span>
          <span v-if="selectedSkill.cooldown > 0">{{ t('冷卻 {seconds} 秒', { seconds: selectedSkill.cooldown.toFixed(1) }) }}</span>
          <span v-else-if="skillStats.some(row => row.label === '技能冷卻時間')">{{ t('可用') }}</span>
        </div>
        <p v-if="selectedRelic && selectedRelic.stacks !== undefined && selectedRelicDefinition">{{ t('疊加層數：{count}/{max}', { count: selectedRelic.stacks, max: selectedRelicDefinition.maxStacks }) }}</p>
        <p v-if="detail.description">{{ t(detail.description) }}</p>
        <dl v-if="skillStats.length" class="es2-hud__item-detail-stats" :aria-label="t('目前等級的基礎數值')">
          <div v-for="row in skillStats" :key="row.label">
            <dt>{{ t(row.label) }}</dt>
            <dd>{{ row.value }}</dd>
          </div>
        </dl>
        <p v-if="skillStats.length" class="es2-hud__item-detail-note">{{ t('基礎數值不含遺物、裝備與臨時加成。') }}</p>
        <p v-if="selectedRelicDefinition?.cursed" class="es2-hud__item-curse">{{ t('⚠ 詛咒遺物：包含負面代價') }}</p>
      </div>
    </footer>
    </div>
  </aside>
</template>

<style scoped>
/* Only HUD-owned overrides: leave the legacy stylesheet, engine canvas and controls untouched. */
.es2-hud__wave-track {
  width: min(200px, 35vw); height: 5px; overflow: hidden; margin: 6px auto 0;
  border-radius: 6px; background: #070d17; border: 1px solid #d8b78366;
}
.es2-hud__wave-track > span {
  display: block; height: 100%; border-radius: inherit;
  background: linear-gradient(90deg, #b78b57, #f7deb0);
  transition: width .12s linear;
}
@media (prefers-reduced-motion: reduce) {
  .es2-hud__wave-track > span { transition: none; }
}
.es2-hud__sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
}
.es2-hud__relic { position: relative; padding: 0; cursor: pointer; pointer-events: auto; }
.es2-hud__relic[aria-pressed="true"],.es2-hud__relic:focus-visible,.es2-hud__skill:focus-visible { outline: 2px solid #fff0c7; outline-offset: 2px; }
@media (hover:hover) and (pointer:fine) {
  .es2-hud__relic:hover { border-color: #fff1ae; box-shadow: 0 0 0 2px #efca7c7d; }
}
/* One out-of-flow desktop dossier: opening it cannot lift the equipment dock.
   The compact touch drawer keeps the pinned detail readable in its own scrollport. */
.es2-hud__selected.es2-hud__item-detail {
  position: absolute; inset-inline: 0; bottom: calc(100% + 8px); z-index: 4;
  width: min(340px,100%); margin: 0 auto; padding: 10px 12px;
  display: grid; gap: 6px; align-items: stretch; max-height: min(45dvh,300px); overflow: auto;
  border: 1px solid #b6a177aa; border-radius: 10px; background: #101a28f5;
  box-shadow: 0 6px 20px #000a; color: #e8e4dc; font-size: calc(13px * var(--es2-ui-scale,1));
  text-align: start; overflow-wrap: anywhere; pointer-events: none;
}
.es2-hud__item-detail[data-pinned="true"] { pointer-events: auto; }
.es2-hud__item-detail-head { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; min-width: 0; }
.es2-hud__item-detail-head img { width: 36px; height: 36px; flex: none; object-fit: contain; }
.es2-hud__item-detail-head strong { flex: 1 1 auto; min-width: 0; }
.es2-hud__item-detail p { margin: 0; line-height: 1.45; }
.es2-hud__item-detail-meta { display: flex; flex-wrap: wrap; gap: 4px 10px; color: #aab7c4; }
.es2-hud__item-detail-stats { display: grid; gap: 2px; margin: 0; padding-block: 4px; border-top: 1px solid #b6a17744; }
.es2-hud__item-detail-stats > div { display: flex; justify-content: space-between; gap: 8px; }
.es2-hud__item-detail-stats dt { min-width: 0; }
.es2-hud__item-detail-stats dd { flex: none; margin: 0; text-align: end; font-variant-numeric: tabular-nums; color: #b6ebda; }
.es2-hud__item-detail-note { color: #aab7c4; font-size: calc(11px * var(--es2-ui-scale,1)); }
.es2-hud__item-curse { color: #ffb4ae; }
@media (orientation: portrait) and (max-width: 700px),
       (orientation: landscape) and (max-height: 520px) and (max-width: 900px),
       (pointer: coarse) and (min-width: 701px) and (max-width: 1100px) {
  .es2-hud__relic { min-width: 44px; min-height: 44px; }
  .es2-hud__selected.es2-hud__item-detail {
    position: sticky; inset-inline: auto; bottom: 0; width: 100%; margin: 0;
    flex: none; max-height: min(40dvh,240px); overscroll-behavior: contain;
  }
}
@media (pointer: coarse) { .es2-hud__relic { min-width: 44px; min-height: 44px; } }
.es2-hud__relic-stack {
  position: absolute; right: 0; bottom: 0; padding: 0 2px;
  border-radius: 3px; background: #070b13e8; color: #fff4d1; font: 700 10px/1.25 var(--es2-font-numeric), system-ui;
}
.es2-world-hud-icon{width:15px;height:15px;object-fit:contain;vertical-align:middle;margin-right:4px}
.es2-hud__cooldown-icon{position:absolute;right:2px;top:2px;width:15px;height:15px;object-fit:contain;pointer-events:none;z-index:2}
</style>
