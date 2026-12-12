<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, shallowRef, useTemplateRef } from 'vue'
import App from '../../App.vue'
import Es2Dialog from '../es2/menu/Es2Dialog.vue'
import Es2ModeSigil from '../es2/modes/Es2ModeSigil.vue'
import ApexPlaytest from './ApexPlaytest.vue'
import Es5MasteryPlaytest from './Es5MasteryPlaytest.vue'
import { CAMPAIGN_ROUTES, type CampaignRouteId } from '../../game/content/chapters/campaign-routes'
import { createEs5HostAudio, type Engine } from '../../game/engine'
import { attachUiFeedback, es5UiIndex, type Es5UiCue } from '../../game/audio/es5-interface'
import type { RunModeId } from '../../meta/types'
import { currentLocale, t } from '../../i18n'
import { INTEGRATED_PLAYTESTS, openIntegratedCampaign, readIntegratedCampaign, openIntegratedMastery, openIntegratedPlaytest, type IntegratedMasterySelection, type IntegratedPlaytestId } from './integrated-playtest'

const audio = createEs5HostAudio()
const lobby = openIntegratedPlaytest('expedition', audio)
const feedback = (cue: Es5UiCue) => audio.playSfx('es5-ui', es5UiIndex(cue))
let removeDetachedAudio = () => {}
onMounted(() => {
  const open = () => document.querySelector('[data-es5-ui-config]') !== null
  const visibility = () => { if (open()) document.hidden ? audio.interrupt() : audio.recover?.(true) }
  const hide = () => { if (open()) audio.interrupt() }
  const show = () => { if (open() && !document.hidden) audio.recover?.(true) }
  const detach = attachUiFeedback(document, {
    es5: true, wake: () => audio.wake(), play: (...args) => audio.playSfx(...args),
    scope: control => !!control.closest('[data-es5-ui-config]') ||
      (open() && !!control.closest('[data-es5-apex-audio-list]')),
  })
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pagehide', hide)
  window.addEventListener('pageshow', show)
  removeDetachedAudio = () => {
    detach()
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('pagehide', hide)
    window.removeEventListener('pageshow', show)
  }
})
onUnmounted(() => { removeDetachedAudio(); audio.dispose() })
const engine = shallowRef<Engine | null>(null)
type LobbyMode = Exclude<IntegratedPlaytestId, 'expedition'>
type Copy = readonly [zh: string, en: string]
type Heraldry = { title?: Copy; description: Copy; sigil: RunModeId; group: 'challenges' | 'practice' }
const presentation: Record<LobbyMode, Heraldry> = {
  'evolved-enemies': { title: ['進化魔物', 'Evolved Enemies'], description: ['在 D2 遭遇進化敵群，識破變體的招式。', 'Face evolved factions on D2 and learn their attack tells.'], sigil: 'chaos-arena', group: 'challenges' },
  difficulty: { description: ['選擇已解鎖的難度，逐步提高遠征強度。', 'Choose an unlocked tier and advance through tougher expeditions.'], sigil: 'challenge', group: 'challenges' },
  'mastery-d3': { title: ['首領精通', 'Mastery Bosses'], description: ['選擇首領、難度階級與誓約。', 'Choose a boss, mastery tier and oath modifiers.'], sigil: 'boss-rush', group: 'challenges' },
  'hero-trials': { description: ['以指定英雄完成各自的戰鬥試煉。', 'Take on combat trials built around individual heroes.'], sigil: 'relic-hunt', group: 'challenges' },
  endgame: { description: ['深入無盡星蝕，迎戰輪替的終局遭遇。', 'Enter Endless Eclipse and face rotating endgame encounters.'], sigil: 'endless-eclipse', group: 'challenges' },
  apex: { description: ['挑選一場巔峰挑戰，以指定規則展開遠征。', 'Choose an Apex challenge and play by its expedition rules.'], sigil: 'cursed-expedition', group: 'challenges' },
  'build-lab': { description: ['更換配裝、觀察傷害，測試你的打法。', 'Change your build, inspect damage and test your approach.'], sigil: 'quick', group: 'practice' },
  'chapter-iii': { title: ['破碎天界 · 演習', 'Shattered Heaven · Rehearsal'], description: ['直接練習第三章首領戰，不改變戰役進度。', 'Practise the Chapter III boss encounter without changing campaign progress.'], sigil: 'boss-rush', group: 'practice' },
  'chapter-iv': { title: ['終焉日蝕 · 演習', 'Total Eclipse · Rehearsal'], description: ['直接練習第四章首領戰，不改變戰役進度。', 'Practise the Chapter IV boss encounter without changing campaign progress.'], sigil: 'endless-eclipse', group: 'practice' },
}
const modes = INTEGRATED_PLAYTESTS.flatMap(option => option.id === 'expedition' ? [] : [{
  id: option.id, ...presentation[option.id],
  title: presentation[option.id].title ?? [option.label, option.english] as const,
}])
const modeGroups = [
  { id: 'challenges', title: ['遠征挑戰', 'Expedition Challenges'], description: ['選擇你想面對的敵群與規則。', 'Choose the foes and rules for your next expedition.'] },
  { id: 'practice', title: ['訓練與演習', 'Training & Rehearsal'], description: ['熟悉配裝與章節首領，再挑戰正式戰役。', 'Learn a build or a chapter boss before taking on the campaign.'] },
] as const
const displayedGroups = modeGroups.map(group => ({ ...group, cards: modes.filter(mode => mode.group === group.id) }))
const chapterSigils: Record<CampaignRouteId, RunModeId> = {
  'seraph-standard': 'standard', 'shattered-heaven': 'boss-rush', 'total-eclipse': 'endless-eclipse',
}
type ModeFilter = 'all' | 'campaign' | 'challenges' | 'practice'
const modeFilter = shallowRef<ModeFilter>('all')
const filters: readonly { id: ModeFilter; title: Copy }[] = [
  { id: 'all', title: ['全部模式', 'All Modes'] },
  { id: 'campaign', title: ['章節戰役', 'Campaign'] },
  { id: 'challenges', title: ['遠征挑戰', 'Challenges'] },
  { id: 'practice', title: ['訓練演習', 'Training'] },
]
const visibleGroups = computed(() => displayedGroups.filter(group => modeFilter.value === 'all' || modeFilter.value === group.id))
const selectedRoute = shallowRef<{ title: Copy; description: Copy; selector: string; configurable?: boolean } | null>(null)
const pickerOpen = shallowRef(false)
const apexActive = shallowRef(false)
const masteryActive = shallowRef(false)
const lobbyAction = useTemplateRef<HTMLButtonElement>('lobby-action')
const gameHeading = useTemplateRef<HTMLElement>('game-heading')
const error = shallowRef(false)
const en = computed(() => currentLocale.value === 'en')
const local = (copy: Copy) => copy[en.value ? 1 : 0]
const campaignUnlocked = shallowRef<readonly string[] | null>(null)
const campaignReady = shallowRef(false)
const campaignOpening = shallowRef(false)
async function refreshCampaign() {
  campaignUnlocked.value = await readIntegratedCampaign()
  campaignReady.value = true
}
onMounted(refreshCampaign)
function togglePicker(open: boolean) {
  if (open) lobbyAction.value?.focus({ preventScroll: true })
  pickerOpen.value = open
  error.value = false
}
async function restoreRouteFocus() {
  await nextTick()
  // The dialog restores its initial focus on its own next tick. Restore the route after it.
  await nextTick()
  if (selectedRoute.value) document.querySelector<HTMLButtonElement>(selectedRoute.value.selector)?.focus()
}
function chooseFilter(id: ModeFilter) {
  if (modeFilter.value === id) return
  modeFilter.value = id
  feedback('tab')
}
async function enter(next: Engine) {
  if (lobby && lobby.ui.heroId !== next.ui.heroId) next.selectHero(lobby.ui.heroId, false)
  feedback('confirm')
  engine.value = next
  togglePicker(false)
  await nextTick()
  gameHeading.value?.focus()
}
async function launchCampaign(id: CampaignRouteId) {
  if (engine.value || apexActive.value || masteryActive.value || campaignOpening.value || !campaignUnlocked.value?.includes(id)) return
  campaignOpening.value = true
  try {
    const next = await openIntegratedCampaign(id, audio)
    if (!next) { error.value = true; feedback('deny'); return }
    const route = CAMPAIGN_ROUTES.find(route => route.id === id)!
    selectedRoute.value = { title: [`第 ${route.number} 章 · ${route.label}`, `Chapter ${route.number} · ${route.english}`],
      description: ['完成章節可推進戰役進度。', 'Complete this chapter to advance your campaign.'],
      selector: `[data-es5-campaign-chapter="${id}"]` }
    await enter(next)
  } catch { error.value = true; feedback('deny') }
  finally { campaignOpening.value = false }
}
const showReturn = computed(() => engine.value?.ui.mode === 'menu' || engine.value?.ui.mode === 'result')
async function open(id: IntegratedPlaytestId) {
  if (engine.value || apexActive.value || masteryActive.value || campaignOpening.value) return
  if (id !== 'expedition') {
    const option = modes.find(option => option.id === id)!
    selectedRoute.value = { title: option.title, description: option.description, configurable: ['evolved-enemies', 'difficulty', 'hero-trials', 'build-lab', 'endgame'].includes(id), selector: `[data-es5-integrated-mode="${id}"]` }
  }
  if (id === 'apex') { apexActive.value = true; togglePicker(false); feedback('inspect'); return }
  if (id === 'mastery-d3') { masteryActive.value = true; togglePicker(false); feedback('inspect'); return }
  try {
    const next = openIntegratedPlaytest(id, audio)
    if (!next) { error.value = true; feedback('deny'); return }
    await enter(next)
  } catch {
    error.value = true; feedback('deny')
  }
}
async function launchMastery(selection: IntegratedMasterySelection) {
  if (!masteryActive.value || engine.value) return
  try {
    const next = openIntegratedMastery(selection, audio)
    if (!next) throw new Error('Mastery expedition unavailable')
    masteryActive.value = false
    await enter(next)
  } catch {
    await returnToMenu(true, false)
    error.value = true; feedback('deny')
  }
}
async function returnToMenu(reopen = false, audible = true) {
  if (!showReturn.value && !apexActive.value && !masteryActive.value) return
  if (engine.value?.ui.mode === 'result') audio.onScreen('menu')
  if (audible) feedback('back')
  masteryActive.value = false
  apexActive.value = false
  if (engine.value && lobby && lobby.ui.heroId !== engine.value.ui.heroId)
    lobby.selectHero(engine.value.ui.heroId, false)
  engine.value = null
  togglePicker(false)
  void refreshCampaign()
  await nextTick()
  if (reopen) {
    togglePicker(true)
    await restoreRouteFocus()
  }
  else lobbyAction.value?.focus({ preventScroll: true })
}
</script>

<template>
  <ApexPlaytest v-if="apexActive" embedded :audio="audio" @exit="returnToMenu(true)" />
  <Es5MasteryPlaytest v-else-if="masteryActive" @start="launchMastery" @exit="returnToMenu(true)" />
  <App v-else :key="engine ? 'expedition' : 'lobby'" :engine="engine ?? lobby ?? undefined">
    <template v-if="lobby && !engine" #hero-action>
      <button ref="lobby-action" class="es2-secondary es5-lobby-action" type="button" aria-haspopup="dialog"
        :aria-expanded="pickerOpen" data-es5-open-modes data-es2-audio-on-click data-ui-sfx="es5-gate" @click="togglePicker(true)">
        <Es2ModeSigil mode="endless-eclipse" />
        <span class="es5-card-copy"><strong>{{ t('ES5 遠征與試煉') }}</strong>
          <small>{{ local(['章節戰役 · 進化魔物 · 訓練演習', 'Campaign · Evolved Enemies · Training']) }}</small></span>
        <span class="es5-card-arrow" aria-hidden="true">›</span>
      </button>
      <Es2Dialog :active="pickerOpen" :title="t('ES5 遠征與試煉')" :cancel-blocked="campaignOpening"
        :subtitle="local(['選擇章節戰役、遠征挑戰或戰鬥演習。', 'Choose a campaign chapter, expedition challenge or combat rehearsal.'])"
        mode-theme="endless-eclipse" wide body-focusable @cancel="togglePicker(false)">
        <template #title-leading><Es2ModeSigil mode="endless-eclipse" /></template>
        <div class="es5-mode-picker" data-es5-integrated-menu>
          <div class="es5-mode-filters" role="group" :aria-label="local(['篩選遠征類型', 'Filter expedition types'])">
            <button v-for="filter in filters" :key="filter.id" type="button" :data-es5-mode-filter="filter.id"
              :aria-pressed="modeFilter === filter.id" :disabled="campaignOpening" data-ui-sfx="managed"
              @click="chooseFilter(filter.id)">{{ local(filter.title) }}</button>
          </div>
          <p class="es5-picker-hint">{{ local(['先選擇模式，再確認英雄與遠征設定後出發。', 'Choose a mode, then confirm your hero and expedition settings.']) }}</p>
          <section v-if="modeFilter === 'all' || modeFilter === 'campaign'" class="es5-mode-section es5-mode-section--campaign" aria-labelledby="es5-campaign-heading"
            data-es5-campaign :aria-busy="!campaignReady || campaignOpening">
            <header class="es5-section-heading">
              <h3 id="es5-campaign-heading">{{ t('章節戰役') }}</h3>
              <p>{{ t('完成天界前哨的標準 D1 遠征並擊敗 Eclipse Seraph，即可解鎖第三章。通關第三章後解鎖第四章。') }}</p>
              <p v-if="campaignReady && !campaignUnlocked" role="status">{{ t('此瀏覽器目前無法使用戰役存檔。') }}</p>
            </header>
            <div class="es5-integrated-modes es5-integrated-modes--campaign">
              <button v-for="route in CAMPAIGN_ROUTES" :key="route.id" type="button" class="es2-secondary es5-mode-card es5-campaign-card"
                :data-es2-mode-theme="chapterSigils[route.id]" :data-es5-campaign-chapter="route.id"
                :disabled="campaignOpening || !campaignUnlocked?.includes(route.id)"
                data-es2-audio-on-click data-ui-sfx="managed" @click="launchCampaign(route.id)">
                <Es2ModeSigil :mode="chapterSigils[route.id]" />
                <span class="es5-card-copy">
                  <strong>{{ t('第 {number} 章 · {name}', { number: route.number, name: en ? route.english : route.label }) }}</strong>
                  <small>{{ !campaignReady ? local(['讀取戰役進度…', 'Reading campaign progress…'])
                    : !campaignUnlocked ? local(['存檔不可用', 'Save unavailable'])
                      : campaignUnlocked.includes(route.id) ? local(['可出征', 'Ready to embark']) : t('尚未解鎖') }}</small>
                </span>
              </button>
            </div>
          </section>
          <section v-for="group in visibleGroups" :key="group.id" class="es5-mode-section"
            :aria-labelledby="`es5-mode-heading-${group.id}`" :data-es5-mode-group="group.id">
            <header class="es5-section-heading">
              <h3 :id="`es5-mode-heading-${group.id}`">{{ local(group.title) }}</h3>
              <p>{{ local(group.description) }}</p>
            </header>
            <div class="es5-integrated-modes">
              <button v-for="option in group.cards" :key="option.id" type="button"
                class="es2-secondary es5-mode-card" :disabled="campaignOpening" :data-es2-mode-theme="option.sigil"
                :data-es5-integrated-mode="option.id" data-es2-audio-on-click data-ui-sfx="managed" @click="open(option.id)">
                <Es2ModeSigil :mode="option.sigil" />
                <span class="es5-card-copy">
                  <strong>{{ local(option.title) }}</strong>
                  <small>{{ local(option.description) }}</small>
                </span>
                <span class="es5-card-arrow" aria-hidden="true">›</span>
              </button>
            </div>
          </section>
          <p v-if="error" class="es5-mode-error" role="status">{{ t('無法開啟這個模式。') }}</p>
        </div>
      </Es2Dialog>
    </template>
    <template v-if="engine" #preview-return>
      <div class="es5-route-navigation">
        <div v-if="selectedRoute" class="es5-current-route" data-es5-current-route>
          <small>{{ local(['ES5 玩法路線', 'ES5 Route']) }}</small>
          <strong>{{ local(selectedRoute.title) }}</strong>
          <span>{{ local(selectedRoute.description) }}</span>
          <span v-if="selectedRoute.configurable" class="es5-route-hint" data-es5-route-hint>{{ local(['下方「目前遠征」設定時間與規則；此處切換 ES5 玩法。', 'Use Current Expedition below for duration and rules; change your ES5 route here.']) }}</span>
        </div>
        <div class="es5-route-actions">
          <button ref="game-heading" class="es2-secondary es5-integrated-return" type="button"
            data-es5-change-mode data-es2-audio-on-click data-ui-sfx="managed" @click="returnToMenu(true)">{{ local(['切換 ES5 模式', 'Change ES5 Mode']) }}</button>
          <button class="es2-secondary es5-integrated-return" type="button"
            data-es5-integrated-return data-es2-audio-on-click data-ui-sfx="managed" @click="returnToMenu()">{{ local(['返回首頁', 'Back to Home']) }}</button>
        </div>
      </div>
    </template>
  </App>
</template>

<style scoped>
.es5-lobby-action {
  display: flex; align-items: center; gap: .5rem; min-block-size: 44px; min-inline-size: 0;
  background: radial-gradient(ellipse at left, #4b346777, transparent 76%), linear-gradient(120deg, #292940, #151c2a);
  border-color: #a897bd; color: #f4e8ff; text-align: start; white-space: normal; overflow-wrap: anywhere;
}
.es5-lobby-action > .es2-mode-sigil { width: clamp(1.6rem, 4vw, 2rem); }
.es5-lobby-action > .es5-card-arrow { margin-inline-start: auto; }
.es5-mode-picker { display: grid; gap: clamp(.7rem, 2vw, 1.05rem); min-inline-size: 0; padding: .2rem; }
.es5-mode-filters { display: flex; flex-wrap: wrap; gap: .4rem; position: sticky; top: -.2rem; z-index: 1; background: #172030f5; padding: .4rem; border: 1px solid #83749a66; border-radius: .5rem; }
.es5-mode-filters button { flex: 1 1 7rem; min-block-size: 44px; border: 1px solid #8e809755; border-radius: .3rem; background: #1b2637; color: #e0dbe8; font: inherit; padding: .4rem .6rem; cursor: pointer; }
.es5-mode-filters button[aria-pressed="true"] { border-color: #e5c48e; background: #46384e; color: #ffe6b5; }
.es5-mode-filters button:focus-visible { outline: 2px solid #f5e2ad; outline-offset: 2px; }
.es5-picker-hint { margin: 0; color: #d9d5e1; font-size: .85rem; line-height: 1.4; }
.es5-route-navigation { display: flex; flex-wrap: wrap; gap: .65rem 1rem; align-items: center; justify-content: space-between; padding: .6rem .8rem; border: 1px solid #ba9c7366; border-radius: .4rem; background: linear-gradient(120deg,#302c3f,#151e2e); }
.es5-current-route { display: grid; gap: .2rem; min-inline-size: 0; flex: 1 1 15rem; color: #e0dbe8; }
.es5-current-route small { color: #c9b993; }
.es5-current-route strong { color: #f4dfb4; }
.es5-current-route span { font-size: .85rem; line-height: 1.4; overflow-wrap: anywhere; }
.es5-current-route .es5-route-hint { color: #bfc8d6; font-size: .78rem; }
.es5-route-actions { display: flex; flex-wrap: wrap; gap: .4rem; }
.es5-mode-section {
  display: grid; gap: .65rem; min-inline-size: 0; padding: clamp(.55rem, 1.65vw, 1rem);
  border: 1px solid #5e62748a; border-radius: .3rem .9rem .3rem .9rem;
  background: linear-gradient(145deg, #202537ba, #121927d9);
}
.es5-mode-section--campaign {
  border-color: #ba9c73a8;
  background: radial-gradient(ellipse at 15% 0%, #70506338, transparent 70%), linear-gradient(145deg, #302c3f, #151e2e);
}
.es5-section-heading { min-inline-size: 0; padding-inline-start: .65rem; border-inline-start: 2px solid #9986b7; }
.es5-mode-section--campaign .es5-section-heading { border-inline-start-color: #e8c88f; }
.es5-section-heading h3 {
  margin: 0; color: var(--es2-gold, #efd1a1);
  font: 750 max(1rem, calc(1.08rem * var(--es2-ui-scale, 1)))/1.2 var(--es2-font-numeric), Georgia, 'Noto Serif TC', serif;
  overflow-wrap: anywhere;
}
.es5-section-heading p {
  margin: .28rem 0 0; color: #d9d5e1;
  font-size: max(.78rem, calc(.86rem * var(--es2-ui-scale, 1))); line-height: 1.45; overflow-wrap: anywhere;
}
.es5-integrated-modes {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15.5rem), 1fr));
  gap: .5rem; min-inline-size: 0;
}
.es5-integrated-modes--campaign { grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr)); }
.es5-integrated-modes .es5-mode-card {
  display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: .55rem;
  min-block-size: 64px; min-inline-size: 0; padding: .45rem .6rem;
  border: 1px solid color-mix(in srgb, var(--es2-mode-accent, #c6b6db) 32%, #40536a);
  border-radius: .2rem .7rem .2rem .7rem;
  background: linear-gradient(120deg, color-mix(in srgb, var(--es2-mode-ink, #554478) 37%, #142236), #111927 85%);
  text-align: start; white-space: normal; overflow-wrap: anywhere;
}
.es5-integrated-modes .es5-campaign-card { grid-template-columns: auto minmax(0, 1fr); min-block-size: 68px; }
.es5-mode-card > .es2-mode-sigil { width: clamp(2rem, 5.7vw, 3rem); }
.es5-card-copy { min-inline-size: 0; display: grid; gap: .15rem; }
.es5-card-copy strong { color: var(--es2-mode-accent, #eee2ff); line-height: 1.22; }
.es5-card-copy small {
  font-size: max(.75rem, calc(.77rem * var(--es2-ui-scale, 1))); font-weight: 500; line-height: 1.35; color: #e0dbe8;
}
.es5-card-arrow { font-size: 1.18em; line-height: 1; color: var(--es2-mode-accent, #e8d5ff); }
.es5-mode-card:disabled { opacity: .92; filter: saturate(.56); }
.es5-mode-card:disabled .es5-card-copy small { color: #c8c3d1; }
.es5-mode-card:focus-visible, .es5-lobby-action:focus-visible, .es5-integrated-return:focus-visible {
  outline: 2px solid #f5e2ad; outline-offset: 2px;
}
@media (hover: hover) and (pointer: fine) {
  .es5-integrated-modes .es5-mode-card:not(:disabled):hover {
    border-color: var(--es2-mode-accent, #ebd6ff);
    box-shadow: inset 0 0 .75rem color-mix(in srgb, var(--es2-mode-accent, #ebd6ff) 15%, transparent);
  }
}
.es5-mode-error {
  margin: 0; padding: .55rem .7rem; border-inline-start: 2px solid #f7aaa2;
  background: #542934; color: #ffe3dc; font-size: .88rem; line-height: 1.4;
}
.es5-integrated-return { min-block-size: 44px; max-inline-size: 100%; white-space: normal; }
</style>
