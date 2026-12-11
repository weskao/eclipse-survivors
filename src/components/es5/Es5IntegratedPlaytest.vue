<script setup lang="ts">
import { computed, nextTick, onMounted, shallowRef, useTemplateRef } from 'vue'
import App from '../../App.vue'
import Es2Dialog from '../es2/menu/Es2Dialog.vue'
import Es2ModeSigil from '../es2/modes/Es2ModeSigil.vue'
import ApexPlaytest from './ApexPlaytest.vue'
import Es5MasteryPlaytest from './Es5MasteryPlaytest.vue'
import { CAMPAIGN_ROUTES, type CampaignRouteId } from '../../game/content/chapters/campaign-routes'
import type { Engine } from '../../game/engine'
import { currentLocale, t } from '../../i18n'
import { INTEGRATED_PLAYTESTS, openIntegratedCampaign, readIntegratedCampaign, openIntegratedMastery, openIntegratedPlaytest, type IntegratedMasterySelection, type IntegratedPlaytestId } from './integrated-playtest'

const lobby = openIntegratedPlaytest('expedition')
const engine = shallowRef<Engine | null>(null)
const modes = INTEGRATED_PLAYTESTS.filter(option => option.id !== 'expedition')
const pickerOpen = shallowRef(false)
const apexActive = shallowRef(false)
const masteryActive = shallowRef(false)
const lobbyAction = useTemplateRef<HTMLButtonElement>('lobby-action')
const gameHeading = useTemplateRef<HTMLElement>('game-heading')
const error = shallowRef(false)
const en = computed(() => currentLocale.value === 'en')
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
async function enter(next: Engine) {
  if (lobby && lobby.ui.heroId !== next.ui.heroId) next.selectHero(lobby.ui.heroId)
  engine.value = next
  togglePicker(false)
  await nextTick()
  gameHeading.value?.focus()
}
async function launchCampaign(id: CampaignRouteId) {
  if (engine.value || apexActive.value || masteryActive.value || campaignOpening.value || !campaignUnlocked.value?.includes(id)) return
  campaignOpening.value = true
  try {
    const next = await openIntegratedCampaign(id)
    if (!next) { error.value = true; return }
    await enter(next)
  } catch { error.value = true }
  finally { campaignOpening.value = false }
}
const showReturn = computed(() => engine.value?.ui.mode === 'menu' || engine.value?.ui.mode === 'result')
async function open(id: IntegratedPlaytestId) {
  if (engine.value || apexActive.value || masteryActive.value || campaignOpening.value) return
  if (id === 'apex') { apexActive.value = true; togglePicker(false); return }
  if (id === 'mastery-d3') { masteryActive.value = true; togglePicker(false); return }
  try {
    const next = openIntegratedPlaytest(id)
    if (!next) { error.value = true; return }
    await enter(next)
  } catch {
    error.value = true
  }
}
async function launchMastery(selection: IntegratedMasterySelection) {
  if (!masteryActive.value || engine.value) return
  try {
    const next = openIntegratedMastery(selection)
    if (!next) throw new Error('Mastery screening unavailable')
    masteryActive.value = false
    await enter(next)
  } catch {
    await returnToMenu(true)
    error.value = true
  }
}
async function returnToMenu(reopen = false) {
  if (!showReturn.value && !apexActive.value && !masteryActive.value) return
  masteryActive.value = false
  apexActive.value = false
  engine.value = null
  togglePicker(false)
  void refreshCampaign()
  await nextTick()
  if (reopen) togglePicker(true)
  else lobbyAction.value?.focus({ preventScroll: true })
}
</script>

<template>
  <ApexPlaytest v-if="apexActive" embedded @exit="returnToMenu(true)" />
  <Es5MasteryPlaytest v-else-if="masteryActive" @start="launchMastery" @exit="returnToMenu(true)" />
  <App v-else :key="engine ? 'preview' : 'lobby'" :engine="engine ?? lobby ?? undefined">
    <template v-if="lobby && !engine" #hero-action>
      <button ref="lobby-action" class="es2-secondary es5-lobby-action" type="button" aria-haspopup="dialog"
        :aria-expanded="pickerOpen" data-es5-open-modes data-es2-audio-on-click data-ui-sfx="select" @click="togglePicker(true)">
        <Es2ModeSigil mode="endless-eclipse" />
        <strong>{{ t('ES5 遠征與試煉') }}</strong>
        <span aria-hidden="true">›</span>
      </button>
      <Es2Dialog :active="pickerOpen" :title="t('ES5 遠征與試煉')" :cancel-blocked="campaignOpening" wide @cancel="togglePicker(false)">
        <div class="es5-mode-picker" data-es5-integrated-menu>
          <section aria-labelledby="es5-campaign-heading" data-es5-campaign>
            <h3 id="es5-campaign-heading">{{ t('章節戰役') }}</h3>
            <p>{{ t('完成天界前哨的標準 D1 遠征並擊敗 Eclipse Seraph，即可解鎖第三章。通關第三章後解鎖第四章。') }}</p>
            <p v-if="campaignReady && !campaignUnlocked" role="status">{{ t('此瀏覽器目前無法使用戰役存檔。') }}</p>
            <div class="es5-integrated-modes">
              <button v-for="route in CAMPAIGN_ROUTES" :key="route.id" type="button" class="es2-secondary es5-campaign-card"
                :data-es5-campaign-chapter="route.id" :disabled="campaignOpening || !campaignUnlocked?.includes(route.id)" @click="launchCampaign(route.id)">
                <strong>{{ t('第 {number} 章 · {name}', { number: route.number, name: en ? route.english : route.label }) }}</strong>
                <small v-if="campaignUnlocked && !campaignUnlocked.includes(route.id)">{{ t('尚未解鎖') }}</small>
              </button>
            </div>
          </section>
          <section aria-labelledby="es5-modes-heading">
            <h3 id="es5-modes-heading">{{ t('試玩模式') }}</h3>
            <div class="es5-integrated-modes">
              <button v-for="option in modes" :key="option.id" type="button" class="es2-secondary" :disabled="campaignOpening"
                :data-es5-integrated-mode="option.id" @click="open(option.id)">{{ en ? option.english : option.label }}</button>
            </div>
          </section>
          <p v-if="error" role="status">{{ t('無法開啟這個模式。') }}</p>
        </div>
      </Es2Dialog>
    </template>
    <template v-if="engine" #preview-return>
      <button ref="game-heading" class="es2-secondary es5-integrated-return" type="button"
        data-es5-integrated-return data-es2-audio-on-click @click="returnToMenu()">{{ t('返回英雄選擇') }}</button>
    </template>
  </App>
</template>

<style scoped>
.es5-lobby-action { display: flex; align-items: center; gap: .45rem; min-height: 44px;
  background: linear-gradient(115deg, #2d2644, #171b2c); border-color: #9a82bc;
  text-align: start; white-space: normal; }
.es5-lobby-action > .es2-mode-sigil { width: 1.4rem; }
.es5-lobby-action > span:last-child { margin-inline-start: auto; }
.es5-mode-picker { display: grid; gap: 1rem; padding: .25rem; }
.es5-mode-picker h3 { margin: 0 0 .5rem; font-size: 1rem; color: var(--es2-gold); }
.es5-mode-picker p { margin: 0 0 .75rem; color: var(--es2-muted); }
.es5-integrated-modes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15.5rem), 1fr)); gap: .5rem; }
.es5-integrated-modes button, .es5-integrated-return { min-height: 44px; white-space: normal; }
.es5-campaign-card { display: grid; align-content: center; gap: .15rem; min-height: 60px; }
.es5-campaign-card small { color: var(--es2-muted); }
.es5-integrated-return { max-inline-size: 100%; white-space: normal; }
</style>
