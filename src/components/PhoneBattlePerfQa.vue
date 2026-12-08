<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import Es2Dialog from './es2/menu/Es2Dialog.vue'
import { currentLocale } from '../i18n'
import { recordBattleFrames, type ObserveEnemyArt } from '../game/performance/es2/phone-battle-sample'

import { summarizePixiComparison, type PixiSceneSnapshot } from '../game/performance/es2/pixi-scene-sample'

const props = defineProps<{ inBattle: boolean; inLobby: boolean; hero: string; runMode: string; rig: boolean; readRunTime: () => number; setArtObserver: (observe?: ObserveEnemyArt) => void; readPixi?: () => PixiSceneSnapshot | undefined; pixiRequested: boolean }>()
const zh = computed(() => currentLocale.value === 'zh-TW')
const finished = shallowRef<{ text: string; downloadUrl: string; filename: string }>()
const attempted = ref(false)
let recording: ReturnType<typeof recordBattleFrames> | undefined

function start(): void {
  if (!props.inBattle || finished.value || recording || document.hidden) return
  attempted.value = true
  const viewport = [innerWidth, innerHeight]
  const startInfo = {
    mode: props.rig ? 'rig' : 'baseline',
    hero: props.hero, runMode: props.runMode, viewport, dpr: devicePixelRatio,
  }
  const native = new Set<string>(), original = new Set<string>()
  const observe: ObserveEnemyArt = (kind, usedNative) => (usedNative ? native : original).add(kind)
  let startRunSeconds: number | undefined, endRunSeconds: number | undefined
  let sceneStart: PixiSceneSnapshot | undefined, sceneEnd: PixiSceneSnapshot | undefined
  const attempt = recordBattleFrames(20_000, {
    request: callback => requestAnimationFrame(callback), cancel: id => cancelAnimationFrame(id),
  }, active => {
    const runSeconds = Math.round(props.readRunTime() * 100) / 100
    if (active) {
      startRunSeconds = runSeconds
      sceneStart = props.readPixi?.()
    } else {
      endRunSeconds = runSeconds
      sceneEnd = props.readPixi?.()
    }
    props.setArtObserver(active ? observe : undefined)
  })
  recording = attempt
  void attempt.result.then(sample => {
    if (recording !== attempt) return
    recording = undefined
    if (!sample || startRunSeconds === undefined || endRunSeconds === undefined) return
    const entries = Object.entries(sample).map(([key, value]) => [key, Math.round(value * 100) / 100])
    const text = JSON.stringify({ ...startInfo, startRunSeconds, endRunSeconds, ...Object.fromEntries(entries),
      ...(props.readPixi ? { pixiComparison: summarizePixiComparison(props.pixiRequested, sceneStart, sceneEnd) } : {}),
      livingArtSubmitted: { native: [...native].sort(), original: [...original].sort() },
    }, null, 2)
    const pixi = props.readPixi ? (props.pixiRequested ? '-pixi-on' : '-pixi-off') : ''
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    finished.value = { text, downloadUrl: URL.createObjectURL(new Blob([text], { type: 'application/json' })),
      filename: `es4-phone-${startInfo.mode}${pixi}-${stamp}.json` }
  })
}

function abort(): void {
  const active = recording
  recording = undefined
  active?.stop()
}
function onVisibility(): void { if (document.hidden) abort(); else start() }
function clearReceipt(): void {
  if (finished.value) URL.revokeObjectURL(finished.value.downloadUrl)
  finished.value = undefined
}
function dismiss(): void { attempted.value = false; clearReceipt() }

watch(() => props.inBattle, active => active ? start() : abort(), { flush: 'sync' })
onMounted(() => {
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('resize', abort)
  start()
})
onBeforeUnmount(() => {
  abort()
  clearReceipt()
  document.removeEventListener('visibilitychange', onVisibility)
  window.removeEventListener('resize', abort)
})
</script>

<template>
  <Es2Dialog :active="inLobby && attempted"
    :title="zh ? '戰鬥效能取樣' : 'Battle timing sample'"
    :subtitle="zh ? '開發版畫面回呼間隔，不是 GPU 效能或遊戲 FPS。' : 'DEV frame callback intervals, not GPU timing or game FPS.'"
    @cancel="dismiss">
    <textarea v-if="finished" data-es4-phone-perf-report readonly spellcheck="false"
      :aria-label="zh ? '效能取樣報告' : 'Timing sample report'"
      :value="finished.text" rows="10" />
    <p v-else data-es4-phone-perf-interrupted>{{ zh
      ? '取樣中斷，沒有產生數值。請再進入戰鬥並保持前景 20 秒，不要暫停或轉動手機。'
      : 'Sample interrupted. Enter Battle again and keep it in the foreground for 20 seconds without pausing or rotating.' }}</p>
    <template #actions>
      <a v-if="finished" data-es4-phone-perf-download class="es2-secondary receipt-download"
        :href="finished.downloadUrl" :download="finished.filename">{{ zh ? '下載 JSON' : 'Download JSON' }}</a>
      <button type="button" data-es4-phone-perf-done class="es2-primary" @click="dismiss">{{ zh ? '完成' : 'Done' }}</button>
    </template>
  </Es2Dialog>
</template>

<style scoped>
.receipt-download {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: inherit;
  text-decoration: none;
}
textarea {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  font: 1rem var(--es2-font-numeric), monospace;
  padding: .5rem;
  color: #fff;
  background: #171721;
  user-select: text;
  -webkit-user-select: text;
}
</style>
