<script setup lang="ts">
import { computed, nextTick, onMounted, shallowRef, useTemplateRef } from 'vue'
import App from '../../App.vue'
import ApexPlaytest from './ApexPlaytest.vue'
import Es5MasteryPlaytest from './Es5MasteryPlaytest.vue'
import { CAMPAIGN_ROUTES, type CampaignRouteId } from '../../game/content/chapters/campaign-routes'
import type { Engine } from '../../game/engine'
import { applyDocumentLocale, currentLocale } from '../../i18n'
import { INTEGRATED_PLAYTESTS, openIntegratedCampaign, readIntegratedCampaign, openIntegratedMastery, openIntegratedPlaytest, type IntegratedMasterySelection, type IntegratedPlaytestId } from './integrated-playtest'

const engine = shallowRef<Engine | null>(null)
const apexActive = shallowRef(false)
const masteryActive = shallowRef(false)
const menuHeading = useTemplateRef<HTMLElement>('menu-heading')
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
onMounted(() => { applyDocumentLocale(); void refreshCampaign() })
async function launchCampaign(id: CampaignRouteId) {
  if (engine.value || apexActive.value || masteryActive.value || campaignOpening.value || !campaignUnlocked.value?.includes(id)) return
  campaignOpening.value = true
  try {
    const next = await openIntegratedCampaign(id)
    if (!next) { error.value = true; return }
    error.value = false
    engine.value = next
    await nextTick()
    gameHeading.value?.focus()
  } catch { error.value = true }
  finally { campaignOpening.value = false }
}
const showReturn = computed(() => engine.value?.ui.mode === 'menu' || engine.value?.ui.mode === 'result')
async function open(id: IntegratedPlaytestId) {
  if (engine.value || apexActive.value || masteryActive.value || campaignOpening.value) return
  if (id === 'apex') { apexActive.value = true; return }
  if (id === 'mastery-d3') { masteryActive.value = true; return }
  try {
    const next = openIntegratedPlaytest(id)
    if (!next) { error.value = true; return }
    error.value = false
    engine.value = next
    await nextTick()
    gameHeading.value?.focus()
  } catch {
    error.value = true
  }
}
async function launchMastery(selection: IntegratedMasterySelection) {
  if (!masteryActive.value || engine.value) return
  try {
    const next = openIntegratedMastery(selection)
    if (!next) throw new Error('Mastery screening unavailable')
    engine.value = next
    masteryActive.value = false
    error.value = false
    await nextTick()
    gameHeading.value?.focus()
  } catch {
    await returnToMenu()
    error.value = true
  }
}
async function returnToMenu() {
  if (!showReturn.value && !apexActive.value && !masteryActive.value) return
  masteryActive.value = false
  apexActive.value = false
  engine.value = null
  void refreshCampaign()
  await nextTick()
  menuHeading.value?.focus()
}
</script>

<template>
  <ApexPlaytest v-if="apexActive" embedded @exit="returnToMenu" />
  <Es5MasteryPlaytest v-else-if="masteryActive" @start="launchMastery" @exit="returnToMenu" />
  <main v-else-if="!engine" class="es5-integrated-menu" data-es5-integrated-menu>
    <h1 ref="menu-heading" tabindex="-1">{{ en ? 'ES5 local playtest' : 'ES5 本機試玩' }}</h1>
    <p>{{ en ? 'Choose a mode. Playtest progress is isolated.' : '選擇要玩的內容。試玩使用獨立進度。' }}</p>
    <section aria-labelledby="es5-campaign-heading" data-es5-campaign>
      <h2 id="es5-campaign-heading">{{ en ? 'Campaign' : '章節戰役' }}</h2>
      <p>{{ en ? 'Clear Celestial Outpost on Standard D1 and defeat Eclipse Seraph to unlock Chapter III. Clear Chapter III to unlock Chapter IV.' : '完成「天界前哨」標準 D1 遠征並擊敗 Eclipse Seraph，即可解鎖第三章；通關第三章後解鎖第四章。' }}</p>
      <p v-if="campaignReady && !campaignUnlocked" role="status">{{ en ? 'Campaign saves are unavailable in this browser.' : '此瀏覽器目前無法使用戰役存檔。' }}</p>
      <div class="es5-integrated-modes">
        <button v-for="route in CAMPAIGN_ROUTES" :key="route.id" type="button" class="es2-secondary" :data-es5-campaign-chapter="route.id"
          :disabled="campaignOpening || !campaignUnlocked?.includes(route.id)" @click="launchCampaign(route.id)">
          {{ en ? 'Chapter ' + route.number + ': ' + route.english : '第 ' + route.number + ' 章：' + route.label }}
          <span v-if="campaignUnlocked && !campaignUnlocked.includes(route.id)"> · {{ en ? 'Locked' : '尚未解鎖' }}</span>
        </button>
      </div>
    </section>
    <div class="es5-integrated-modes">
      <button v-for="option in INTEGRATED_PLAYTESTS" :key="option.id" type="button" class="es2-secondary"
        :data-es5-integrated-mode="option.id" @click="open(option.id)">{{ en ? option.english : option.label }}</button>
    </div>
    <p v-if="error" role="status">{{ en ? 'Could not open this mode.' : '無法開啟這個模式。' }}</p>
  </main>
  <App v-else :engine="engine">
    <template #preview-return>
      <button ref="game-heading" class="es2-secondary es5-integrated-return" type="button"
        data-es5-integrated-return @click="returnToMenu">{{ en ? 'Back to ES5 modes' : '返回 ES5 模式選單' }}</button>
    </template>
  </App>
</template>

<style scoped>
.es5-integrated-menu { min-height: 100dvh; box-sizing: border-box; display: grid; align-content: center;
  gap: 1rem; max-width: 46rem; margin: auto; padding: max(1rem,env(safe-area-inset-top)) 1rem; color: #f6e6bf; }
.es5-integrated-menu h1, .es5-integrated-menu p { margin: 0; }
.es5-integrated-modes { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,12rem),1fr)); gap: .75rem; }
.es5-integrated-modes button, .es5-integrated-return { min-height: 44px; }
.es5-integrated-return { max-inline-size: 100%; white-space: normal; }
</style>
