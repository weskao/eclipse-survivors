<script setup lang="ts">
import { es5UiEnabled } from '../../../game/audio/es5-interface'
import { currentLocale, t } from '../../../i18n'
import { vImageShimmer } from '../../shared/image-shimmer'
import Es2EmberWallet from './Es2EmberWallet.vue'
import { computed, nextTick, ref, useSlots, useTemplateRef, watch, watchPostEffect } from 'vue'
import { JOB } from '../../../game/constants'
import { ART_URLS } from '../../../game/art'
import { WORLD_ART } from '../../../game/render/es2/production-world'
import { HERO_DEFINITIONS } from '../../../game/content/heroes'
import type { HeroId, JobId } from '../../../game/types'
import HeroRoster from '../hero-roster/HeroRoster.vue'
import HeroSelectionCard from '../hero-roster/HeroSelectionCard.vue'
import { moveHeroSelection } from '../hero-roster/hero-selection'
import HeroStats from '../hero-roster/HeroStats.vue'
import HeroActiveSummary from '../hero-roster/HeroActiveSummary.vue'
import Es2DetailSurface from './Es2DetailSurface.vue'
import { useHoverDetails } from './useHoverDetails'
import ModeChooser from '../modes/ModeChooser.vue'
import Es2DifficultyPreview from '../modes/Es2DifficultyPreview.vue'
import { resolveDifficultyPreview, type DifficultyId } from '../../../game/content/difficulty/run-config'
import { BOSS_DEFINITIONS } from '../../../game/content/bosses/definitions'
import type { UiState } from '../../../game/store'
import Es2ModeSigil from '../modes/Es2ModeSigil.vue'
import Es2ModeDuration from '../modes/Es2ModeDuration.vue'
import { modeDurationLabel } from '../modes/mode-duration'
import { modeIds, MODES, getModeBrief } from '../../../meta/modes'
import type { Profile, RunModeId } from '../../../meta/types'
import type { MenuView } from './model'
const props = withDefaults(defineProps<{ choice: JobId; heroId?: HeroId; runMode: RunModeId; version: string; profile?: Profile; needsAudioUnlock?: boolean; archiveView?: MenuView; previewDifficulty?: DifficultyId; difficultyUnlocks?: readonly DifficultyId[]; masteryPreview?: UiState['masteryPreview']; fixedCampaign?: { label: string; english: string; boss: string } }>(), { archiveView: 'main' })
const titleParts = computed(() => t('暮境遠征').toUpperCase().split(' '))
const biomeScenes = [
  'blood-moon-cathedral', 'cursed-forest', 'abyssal-necropolis', 'celestial-rift',
] as const
const sceneIllustration = computed(() => {
  const index = Math.max(0, modeIds.indexOf(props.runMode))
  return WORLD_ART.biomes[biomeScenes[index % biomeScenes.length]!].scene
})
const emit = defineEmits<{
  select: [hero: JobId]; selectHero: [hero: HeroId]; mode: [mode: RunModeId]; difficulty: [difficulty: DifficultyId]; start: []; navigate: [view: MenuView]; settings: []; enableAudio: []
}>()
const heroes: readonly { id: JobId; name: string; role: string }[] = [
  { id: 'knight', name: '曙鋼騎士', role: '重甲反擊 · 近戰爆發' },
  { id: 'ranger', name: '夜痕遊俠', role: '精準射擊 · 高機動' },
  { id: 'wizard', name: '虛空術士', role: '奧術魔彈 · 元素毀傷' },
]
const links: readonly { id: MenuView; name: string; icon: string }[] = [
  { id: 'progression', name: '永久強化', icon: '◇' }, { id: 'relics', name: '聖物庫', icon: '✧' },
  { id: 'monsters', name: '魔物圖鑑', icon: '♜' }, { id: 'skills', name: '技能圖鑑', icon: '✦' },
  { id: 'achievements', name: '成就殿堂', icon: '♛' },
]
const heroDetails = useHoverDetails<HeroId>('[data-hero], [data-hero-id]', el =>
  (el.getAttribute('data-hero') ?? el.getAttribute('data-hero-id')) as HeroId | null)
const { id: detailHero, anchor: heroAnchor, tooltipId: heroTooltipId, events: heroHoverEvents } = heroDetails
const detailClassic = computed(() => heroes.find(hero => hero.id === detailHero.value) ?? null)
const detailSpecialization = computed(() => detailHero.value && detailHero.value in HERO_DEFINITIONS
  ? HERO_DEFINITIONS[detailHero.value as keyof typeof HERO_DEFINITIONS] : null)
const detailStats = computed(() => detailClassic.value ? JOB[detailClassic.value.id] : detailSpecialization.value?.stats)
const detailName = computed(() => detailClassic.value?.name ?? detailSpecialization.value?.label ?? '')
const detailRole = computed(() => detailClassic.value?.role ?? detailSpecialization.value?.subtitle ?? '')
const selectedMode = computed(() => MODES[props.runMode])
const incompatiblePreview = computed(() => props.previewDifficulty !== undefined && (!resolveDifficultyPreview(props.runMode, props.previewDifficulty) || (props.difficultyUnlocks !== undefined && !props.difficultyUnlocks.includes(props.previewDifficulty))))
const previewStatus = computed(() => props.previewDifficulty === undefined ? '' : incompatiblePreview.value
  ? t('{tier} · 此難度不適用目前遠征', { tier: props.previewDifficulty.toUpperCase() })
  : t(props.difficultyUnlocks ? '{tier} · 遠征難度' : '{tier} · 難度試玩', { tier: props.previewDifficulty.toUpperCase() }))
const modeTitle = computed(() => props.fixedCampaign ? (currentLocale.value === 'en' ? props.fixedCampaign.english : props.fixedCampaign.label) : t(selectedMode.value.label).split(' · ')[0]!)
const modeBrief = computed(() => t(getModeBrief(props.runMode)))
const modeDuration = computed(() => modeDurationLabel(selectedMode.value.duration))
const page = ref<'heroes' | 'modes'>('heroes')
const slots = useSlots()
type ExpeditionKind = 'expedition' | 'hero-trial'
const expeditionKind = ref<ExpeditionKind>('expedition')
const hasHeroTrial = computed(() => !!slots.trial && !props.masteryPreview && !props.fixedCampaign)
const trialOpen = computed(() => page.value === 'modes' && hasHeroTrial.value && expeditionKind.value === 'hero-trial')

// Compact destination labels; retain the full action for accessibility and tooltips.
const expeditionActionLabel = computed(() => t(page.value === 'heroes' ? '模式' : '英雄'))
const expeditionActionTitle = computed(() => t(page.value === 'heroes' ? '變更遠征' : '返回英雄選擇'))
const expeditionAccessibleLabel = computed(() => trialOpen.value
  ? expeditionActionTitle.value
  : `${expeditionActionLabel.value} — ${expeditionActionTitle.value} · ${modeTitle.value} ${modeDuration.value} · ${modeBrief.value}${previewStatus.value ? ` · ${previewStatus.value}` : ''}`)
function focusExpeditionTab(kind: ExpeditionKind): void {
  menu.value?.querySelector<HTMLButtonElement>(`[data-es2-expedition-kind="${kind}"]`)?.focus({ preventScroll: true })
}
function moveExpeditionTab(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const kind = event.key === 'Home' ? 'expedition'
    : event.key === 'End' ? 'hero-trial'
      : event.key === 'ArrowLeft' || event.key === 'ArrowRight'
        ? expeditionKind.value === 'expedition' ? 'hero-trial' : 'expedition' : null
  if (!kind) return
  event.preventDefault()
  const target = menu.value?.querySelector<HTMLButtonElement>(`[data-es2-expedition-kind="${kind}"]`)
  if (es5UiEnabled() && !event.repeat && target) target.click()
  else expeditionKind.value = kind
  void nextTick(() => focusExpeditionTab(kind))
}
function toggleExpeditionPage(event: MouseEvent): void {
  heroDetails.clear()
  page.value = page.value === 'heroes' ? 'modes' : 'heroes'
  expeditionKind.value = 'expedition'
  void nextTick(() => {
    if (menu.value) menu.value.scrollTop = 0
    if (event.detail !== 0 || !hasHeroTrial.value) return
    if (page.value === 'modes') focusExpeditionTab('expedition')
    else menu.value?.querySelector<HTMLButtonElement>('#es2HeroPage .es2-hero-select-card[aria-pressed="true"]')?.focus()
  })
}
const lobby = useTemplateRef('lobby')
// Browser-owned chrome is not DOM: follow the geometry exposed by the browser,
// and let CSS env() independently handle the current device/edge-to-edge inset.
watchPostEffect(onCleanup => {
  const root = lobby.value
  const viewport = window.visualViewport
  if (!root || !viewport) return
  const set = (property: string, value: string) => {
    if (root.style.getPropertyValue(property) === value) return
    if (value) root.style.setProperty(property, value)
    else root.style.removeProperty(property)
  }
  const sync = () => {
    const valid = viewport.scale === 1 && Number.isFinite(viewport.height) &&
      viewport.height > 0 && Number.isFinite(viewport.offsetTop)
    // Round both edges inward so the dock never falls into a fractional occlusion.
    const top = Math.max(0, Math.ceil(viewport.offsetTop))
    const height = Math.floor(viewport.offsetTop + viewport.height) - top
    const usable = valid && height > 0
    set('--es2-lobby-viewport-top', usable ? top + 'px' : '')
    set('--es2-lobby-viewport-height', usable ? height + 'px' : '')
  }
  sync()
  viewport.addEventListener('resize', sync)
  viewport.addEventListener('scroll', sync)
  window.addEventListener('resize', sync)
  window.addEventListener('pageshow', sync)
  onCleanup(() => {
    viewport.removeEventListener('resize', sync)
    viewport.removeEventListener('scroll', sync)
    window.removeEventListener('resize', sync)
    window.removeEventListener('pageshow', sync)
  })
})
const menu = useTemplateRef('menu')
watch(() => props.archiveView, async () => {
  heroDetails.clear()
  expeditionKind.value = 'expedition'
  await nextTick()
  if (menu.value) menu.value.scrollTop = 0
})
const actionBar = useTemplateRef('actionBar')
watchPostEffect(onCleanup => {
  const scrollArea = menu.value
  const bar = actionBar.value
  if (!scrollArea || !bar) return
  const reserveSpace = () => scrollArea.style.setProperty('--es2-action-bar-height', Math.ceil(bar.getBoundingClientRect().height) + 'px')
  reserveSpace()
  if (typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(reserveSpace)
  observer.observe(bar, { box: 'border-box' })
  onCleanup(() => observer.disconnect())
})
// Bring the whole chosen card into view on both axes; data-es2-reduce-motion already merges the OS and in-game preference.
// Optional call: jsdom (unit tests) has no scrollIntoView.
function revealHero(id: HeroId): void {
  void nextTick(() => menu.value?.querySelector<HTMLElement>(`[data-hero="${id}"], [data-hero-id="${id}"]`)?.scrollIntoView?.({
    behavior: document.documentElement.getAttribute('data-es2-reduce-motion') === 'true' ? 'instant' : 'smooth',
    block: 'nearest', inline: 'nearest',
  }))
}
function selectClassic(id: JobId): void { emit('select', id); revealHero(id) }
function selectSpecialization(id: HeroId): void { emit('selectHero', id); revealHero(id) }
const classicIds = heroes.map(hero => hero.id)
const moveHero = (event: KeyboardEvent, id: JobId): void => { void moveHeroSelection(event, id, classicIds, selectClassic) }
</script>
<template>
  <main ref="lobby" class="es2-menu" :class="{ 'es2-menu--archive': archiveView !== 'main' }" :data-es2-menu-page="page"
    :aria-label="t('Eclipse Survivors 主選單')">
    <div class="es2-menu-backdrop" aria-hidden="true"><img v-image-shimmer="ART_URLS.courtyard" :src="ART_URLS.courtyard" alt="" /><img v-image-shimmer="sceneIllustration" class="es2-menu-scene" :src="sceneIllustration" data-es2-biome-scene alt="" decoding="async" /></div>
    <div ref="menu" class="es2-menu-scroll">
      <div class="es2-menu-shell">
        <header class="es2-menu-header">
          <div class="es2-menu-brand"><span class="es2-eyebrow">{{ t('✦ 天穹星蝕 ✦') }}</span><h1>{{ titleParts[0] }}<em v-if="titleParts.length > 1">{{ ' ' + titleParts.slice(1).join(' ') }}</em></h1><p>{{ t("穿越失落的國度，成為黑夜之後的第一道曙光。") }}</p></div>
          <div class="es2-top-actions"><span id="gameVersion" class="es2-version menu-version">v{{ version }}</span>
            <slot name="account" />
            <button type="button" class="es2-icon-button" data-es2-settings :data-ui-sfx="es5UiEnabled() ? 'managed' : undefined" :aria-label="t('開啟遊戲設定')" :title="t('開啟遊戲設定')" @click="emit('settings')"><span aria-hidden="true">⚙</span></button>
            <button v-if="needsAudioUnlock" type="button" class="es2-icon-button" data-es2-audio-unlock @click="emit('enableAudio')">{{ t("♫ 啟用音樂") }}</button>
          </div>
        </header>
        <div v-if="$slots['preview-return']" class="es2-preview-navigation"><slot name="preview-return" /></div>
        <nav class="es2-hall-navigation" data-es2-hall-navigation :aria-label="t('冒險者殿堂')">
          <div class="es2-hall-heading"><div class="es2-hall-heading__title"><button v-if="archiveView !== 'main'" type="button" class="es2-return-lobby" data-es2-return-lobby :data-ui-sfx="es5UiEnabled() ? 'back' : 'select'" @click="emit('navigate', 'main')"><span aria-hidden="true">‹</span> {{ t('返回主選單') }}</button><strong v-else>{{ t('冒險者殿堂') }}</strong></div><Es2EmberWallet :embers="profile?.embers ?? 0" /></div>
          <div class="es2-hall-links"><button v-for="link in fixedCampaign ? links.filter(item => item.id !== 'progression') : links" :key="link.id" type="button" data-ui-sfx="select" :aria-current="archiveView === link.id ? 'page' : undefined" @click="emit('navigate', link.id)"><span aria-hidden="true">{{ link.icon }}</span>{{ t(link.name) }}</button></div>
        </nav>
        <div class="es2-menu-layout" data-es2-lobby-content :hidden="archiveView !== 'main'">
          <section v-show="page === 'heroes'" id="es2HeroPage" class="es2-hero-section" aria-labelledby="es2HeroTitle" v-on="heroHoverEvents">
            <div class="es2-section-heading" :class="{ 'es2-hero-heading-with-action': $slots['hero-action'] }">
              <span>{{ t('01 / 命運繼承者') }}</span><h2 id="es2HeroTitle">{{ t("選擇命運的繼承者") }}</h2><p>{{ t("每位英雄都擁有專屬的戰鬥風格。") }}</p>
              <div v-if="$slots['hero-action']" class="es2-hero-heading-action"><slot name="hero-action" /></div>
            </div>
            <div class="es2-hero-grid" role="group" :aria-label="t('選擇英雄')">
              <HeroSelectionCard v-for="hero in heroes" :key="hero.id" :hero-id="hero.id"
                :name="hero.name" :subtitle="hero.role" :stats="JOB[hero.id]"
                :selected="(heroId ?? choice) === hero.id" :cosmetic="profile?.equippedCosmetics[hero.id]"
                @select="selectClassic(hero.id)" @keydown="moveHero($event, hero.id)"
                @details="heroDetails.openModal(hero.id)" />
            </div>
            <HeroRoster :selected-id="heroId ?? choice" @select="selectSpecialization" @details="heroDetails.openModal($event)" />
          </section>
          <section v-show="page === 'modes'" id="es2ExpeditionPage" class="es2-mode-section" :aria-label="t('模式選擇')">
            <div v-if="hasHeroTrial" class="es2-expedition-kinds" role="tablist" :aria-label="t('模式選擇')" @keydown="moveExpeditionTab">
              <button id="es2ExpeditionRegularTab" type="button" role="tab" data-es2-expedition-kind="expedition" aria-controls="es2ExpeditionRegular"
                :aria-selected="!trialOpen" :tabindex="trialOpen ? -1 : 0" data-ui-sfx="select" @click="expeditionKind = 'expedition'">{{ t('一般遠征') }}</button>
              <button id="es2ExpeditionTrialTab" type="button" role="tab" data-es2-expedition-kind="hero-trial" aria-controls="es2ExpeditionTrial"
                :aria-selected="trialOpen" :tabindex="trialOpen ? 0 : -1" data-ui-sfx="select" @click="expeditionKind = 'hero-trial'">{{ t('英雄試煉') }}</button>
            </div>
            <div id="es2ExpeditionRegular" v-show="!trialOpen" :role="hasHeroTrial ? 'tabpanel' : undefined"
              :aria-labelledby="hasHeroTrial ? 'es2ExpeditionRegularTab' : undefined" :tabindex="hasHeroTrial ? 0 : undefined">
              <Es2DifficultyPreview v-if="previewDifficulty" :mode="runMode" :value="previewDifficulty" :unlocked="difficultyUnlocks" @select="emit('difficulty', $event)" />
              <div v-if="masteryPreview" class="es2-warning" role="status" style="padding:12px;overflow-wrap:anywhere">{{ t('高難度首領試玩 · 固定標準遠征 · 不發放永久獎勵') }} · {{ masteryPreview.difficulty.toUpperCase() }} · {{ t(BOSS_DEFINITIONS[masteryPreview.bossId].title) }}</div>
              <p v-else-if="fixedCampaign" class="es2-warning" style="padding:12px">{{ modeTitle }} · Standard D1</p>
              <ModeChooser v-else :value="runMode" :visible="page === 'modes' && archiveView === 'main' && !trialOpen" @select="emit('mode', $event)" />
            </div>
            <div v-if="hasHeroTrial" v-show="trialOpen" id="es2ExpeditionTrial" role="tabpanel" aria-labelledby="es2ExpeditionTrialTab" tabindex="0">
              <slot v-if="trialOpen && archiveView === 'main'" name="trial" />
            </div>
          </section>
        </div>
        <slot v-if="archiveView !== 'main'" name="archive" />
      </div>
    </div>
    <div v-show="archiveView === 'main'" ref="actionBar" class="es2-menu-action-bar">
      <div class="es2-menu-actions" :class="{ 'es2-menu-actions--trial': trialOpen }">
        <button class="es2-expedition-navigation es2-expedition-brief" type="button"
          data-es2-expedition-navigation data-es2-expedition-summary :data-run-mode="runMode" :data-es2-mode-theme="runMode"
          :aria-controls="page === 'heroes' ? 'es2ExpeditionPage' : 'es2HeroPage'"
          :title="expeditionActionTitle"
          :aria-label="expeditionAccessibleLabel"
          data-ui-sfx="select" @click="toggleExpeditionPage">
          <Es2ModeSigil v-if="!trialOpen" :mode="runMode" class="es2-expedition-sigil" />
          <span v-if="trialOpen" class="es2-mobile-selected-mode"><strong class="es2-expedition-name">{{ t('返回英雄選擇') }}</strong></span>
          <span v-else class="es2-mobile-selected-mode" aria-live="polite">
            <span class="es2-expedition-kicker">{{ t('目前遠征') }}</span>
            <strong class="es2-expedition-name">{{ modeTitle }}</strong>
            <Es2ModeDuration class="es2-expedition-duration" :duration="selectedMode.duration" compact />
            <small v-if="previewStatus" data-es5-preview-status style="color:var(--es2-gold);font-size:max(11px,.75rem);overflow-wrap:anywhere">{{ previewStatus }}</small>
            <small v-if="masteryPreview" style="color:var(--es2-gold);overflow-wrap:anywhere">{{ masteryPreview.difficulty.toUpperCase() }} · {{ t('首領試玩') }}</small>
            <span class="es2-expedition-meta">
              <span class="es2-expedition-description" data-es2-mode-summary>{{ modeBrief }}</span>
            </span>
          </span>
          <span class="es2-expedition-change">
            <span class="es2-expedition-change-label">{{ expeditionActionLabel }}</span>
            <span class="es2-expedition-change-arrow" aria-hidden="true">{{ page === 'heroes' ? '›' : '‹' }}</span>
          </span>
        </button>
        <button v-show="!trialOpen" class="es2-primary es2-start es2-portal-start" type="button" data-ui-sfx="managed" :disabled="incompatiblePreview" @click="emit('start')">
          <span class="es2-portal-sheen" aria-hidden="true"></span>
          <span class="es2-portal-decoration" data-es2-portal-decoration aria-hidden="true"><span class="es2-portal-core">✦</span></span>
          <span class="es2-portal-label">{{ t("踏入幽暮之門") }}</span>
        </button>
      </div>
      <p class="es2-hint">{{ t("WASD / 方向鍵移動 · SPACE 衝刺 · 手機支援觸控操作") }}</p>
    </div>
    <Es2DetailSurface :active="detailHero !== null" :title="t(detailName)" :subtitle="t(detailRole)"
      :anchor="heroAnchor" :tooltip-id="heroTooltipId" @cancel="heroDetails.clear()" @hold="heroDetails.hold()" @leave="heroDetails.leave()">
      <div v-if="detailStats" class="es2-hero-detail-content">
        <HeroStats class="es2-roster__stats" :stats="detailStats" />
        <template v-if="detailSpecialization">
          <p>{{ t(detailSpecialization.description) }}</p>
          <p>{{ t('起始武器 ·') }} {{ t(detailSpecialization.startingEquipment) }}</p>
        </template>
        <HeroActiveSummary v-if="detailHero" :hero-id="detailHero" class="es2-hero-detail-special" />
        <template v-if="detailSpecialization">
          <p>{{ t('優勢 ·') }} {{ t(detailSpecialization.strengths.join(' / ')) }}</p>
          <p>{{ t('弱點 ·') }} {{ t(detailSpecialization.weaknesses.join(' / ')) }}</p>
        </template>
      </div>
    </Es2DetailSurface>
  </main>
</template>

<style scoped>
.es2-hero-section > .es2-hero-heading-with-action {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, auto);
  column-gap: .75rem;
  align-items: center;
}
.es2-hero-heading-with-action > :is(span, h2, p) { grid-column: 1; }
.es2-hero-heading-action { grid-column: 2; grid-row: 1 / span 3; }
@media (max-width: 700px), (orientation: landscape) and (max-height: 520px) {
  .es2-hero-heading-action { grid-row: 1; }
}
.es2-expedition-kinds {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: .35rem;
  max-width: 28rem;
  margin: 0 0 .55rem;
  padding: .25rem;
  border: 1px solid #bc9e6855;
  border-radius: .65rem;
  background: #111b28;
}
.es2-expedition-kinds button {
  min-width: 0;
  min-height: 44px;
  padding: .35rem .55rem;
  border: 1px solid transparent;
  border-radius: .45rem;
  color: #d7dce6;
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-weight: 650;
  overflow-wrap: anywhere;
}
.es2-expedition-kinds button[aria-selected="true"] {
  border-color: #eac88a;
  color: #fff0cc;
  background: #453b2b;
}
.es2-expedition-kinds button:focus-visible { outline: 2px solid #ffe2a2; outline-offset: 2px }
@media (hover: hover) {
  .es2-expedition-kinds button:not([aria-selected="true"]):hover { background: #202c3b }
}
@media (forced-colors: active) {
  .es2-expedition-kinds button[aria-selected="true"] { border-color: Highlight; color: Highlight }
}
.es2-menu .es2-menu-actions--trial { grid-template-columns: minmax(0, 1fr) }
.es2-menu-actions--trial .es2-expedition-navigation { grid-template-columns: minmax(0, 1fr) auto }
</style>
