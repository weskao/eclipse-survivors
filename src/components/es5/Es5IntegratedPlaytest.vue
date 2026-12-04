<script setup lang="ts">
import { computed, nextTick, onMounted, shallowRef, useTemplateRef } from 'vue'
import App from '../../App.vue'
import ApexPlaytest from './ApexPlaytest.vue'
import Es5MasteryPlaytest from './Es5MasteryPlaytest.vue'
import type { Engine } from '../../game/engine'
import { applyDocumentLocale, currentLocale } from '../../i18n'
import { INTEGRATED_PLAYTESTS, openIntegratedMastery, openIntegratedPlaytest, type IntegratedMasterySelection, type IntegratedPlaytestId } from './integrated-playtest'

const engine = shallowRef<Engine | null>(null)
const apexActive = shallowRef(false)
const masteryActive = shallowRef(false)
const menuHeading = useTemplateRef<HTMLElement>('menu-heading')
const gameHeading = useTemplateRef<HTMLElement>('game-heading')
const error = shallowRef(false)
const en = computed(() => currentLocale.value === 'en')
onMounted(applyDocumentLocale)
const showReturn = computed(() => engine.value?.ui.mode === 'menu' || engine.value?.ui.mode === 'result')
async function open(id: IntegratedPlaytestId) {
  if (engine.value || apexActive.value || masteryActive.value) return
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
