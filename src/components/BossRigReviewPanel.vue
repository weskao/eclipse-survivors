<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import type { Engine } from '../game/engine'
import type { BossId } from '../game/content/bosses/definitions'
import { t } from '../i18n'
import { bossRigCandidateIdFor, supportsBossP2ArtQa } from '../game/render/pixi-vfx/boss-rig'

const { engine } = defineProps<{ engine: Engine }>()
const bosses = [
  ['abyss-monarch', '深淵君王'],
  ['frost-sovereign', '霜寒君主'],
  ['infernal-titan', '煉獄泰坦'],
  ['eclipse-seraph', '星蝕熾天使'],
] as const
const boss = ref<BossId>('eclipse-seraph')
const phase = ref<1 | 2 | 3>(1)
const auto = engine.testApi.bossRigAutoQa === true
const wide = ref(engine.testApi.bossRigWideQa)
const state = ref<ReturnType<typeof currentFrame>>(null)
const message = ref<'loading' | 'failure' | null>(null)
const canPreview = computed(() => phase.value === 2 ? boss.value === 'infernal-titan' || supportsBossP2ArtQa(boss.value)
  : bossRigCandidateIdFor(boss.value, phase.value) !== null)
const zh = computed(() => t('預覽') === '預覽')
const labels = computed(() => zh.value ? {
  title: '首領骨骼 QA', boss: '首領', phase: '階段', normal: '原版／目前設定', preview: '骨骼候選預覽', materialPreview: '高解析骨骼預覽',
  materialPainted: '高解析骨骼已繪製', prototype: '骨骼原型預覽', wide: '寬景檢視',
  warning: '只限開發測試。選取會重新擺放此場戰鬥的首領。',
  auto: '已自動套用新版骨骼。這裡只用來切換要查看的首領或階段。',
  loading: '等待戰鬥畫面', failure: '無法啟動此測試', atlas: '原版階段圖', skeletal: '實際骨骼繪製',
  fallback: '備援角色圖', motion: '原版動作圖',
} : {
  title: 'Boss rig QA', boss: 'Boss', phase: 'Phase', normal: 'Classic / current settings', preview: 'Preview candidate rig', materialPreview: 'Preview higher-resolution rig',
  materialPainted: 'Higher-resolution rig painted', prototype: 'Preview prototype rig', wide: 'Wide inspection view',
  warning: 'Development only. Staging resets the boss in this test battle.',
  auto: 'New rigs are automatic. Use this panel only to stage a boss or phase.',
  loading: 'Waiting for a battle frame', failure: 'Could not stage this test', atlas: 'Classic phase art', skeletal: 'Actual rig painted',
  fallback: 'Fallback sprite', motion: 'Classic motion art',
})

const painted = computed(() => {
  const frame = state.value
  if (!frame) return ''
  const names = labels.value
  const draw = frame.renderer === 'pixi-rig' ? (frame.availability === 'p2-art-qa-pending' ? names.materialPainted : names.skeletal) : frame.renderer === 'phase-atlas' ? names.atlas
    : frame.renderer === 'motion-reference' ? names.motion : names.fallback
  return draw + ' · P' + frame.phase
})

let updateTimer: ReturnType<typeof setInterval> | undefined
function currentFrame() { return engine.testApi.bossRigQa }
function update(): void { state.value = currentFrame() }
function collapse(event: Event): void {
  if (updateTimer !== undefined) clearInterval(updateTimer)
  const element = event.currentTarget as HTMLDetailsElement
  updateTimer = element.open ? setInterval(update, 250) : undefined
  if (element.open) update()
}
function changeFraming(event: Event): void {
  const checked = (event.target as HTMLInputElement).checked
  if (engine.testApi.setBossRigWideQa(checked)) {
    wide.value = checked
    update()
  } else {
    (event.target as HTMLInputElement).checked = wide.value
  }
}
function stage(useCandidate: boolean): void {
  state.value = null
  const p = phase.value
  const success = useCandidate
    ? canPreview.value && engine.testApi.stageBossRigCandidateQa(boss.value, p)
    : engine.testApi.stageBossRigQa(boss.value, p)
  message.value = success ? 'loading' : 'failure'
}
onBeforeUnmount(() => { if (updateTimer !== undefined) clearInterval(updateTimer) })
</script>

<template>
  <details class="boss-rig-qa-panel" data-es4-boss-rig-panel @toggle="collapse">
    <summary>{{ labels.title }}</summary>
    <div class="form">
      <p>{{ auto ? labels.auto : labels.warning }}</p>
      <div class="selection">
        <label>{{ labels.boss }}
          <select v-model="boss" data-es4-boss-rig-boss>
            <option v-for="[id, name] in bosses" :key="id" :value="id">{{ t(name) }}</option>
          </select>
        </label>
        <label>{{ labels.phase }}
          <select v-model.number="phase" data-es4-boss-rig-phase>
            <option v-for="number in [1, 2, 3]" :key="number" :value="number">P{{ number }}</option>
          </select>
        </label>
      </div>
      <div class="actions">
        <button v-if="!auto" type="button" data-es4-boss-rig-baseline @click="stage(false)">{{ labels.normal }}</button>
        <button type="button" data-es4-boss-rig-preview :disabled="!canPreview" @click="stage(true)">{{ phase !== 2 ? labels.preview : boss === 'infernal-titan' ? labels.prototype : labels.materialPreview }}</button>
      </div>
      <label class="framing"><input type="checkbox" data-es4-boss-rig-wide :checked="wide" @change="changeFraming">{{ labels.wide }}</label>
      <p aria-live="polite" data-es4-boss-rig-result>
        {{ message === 'failure' ? labels.failure
          : state ? painted
          : message ? labels.loading : '' }}
        <small v-if="state?.availability === 'candidate-qa-pending' || state?.availability === 'p2-art-qa-pending' || state?.availability === 'prototype-qa-pending'">QA_PENDING</small>
      </p>
    </div>
  </details>
</template>

<style scoped>
.boss-rig-qa-panel { position: fixed; right: 12px; bottom: max(14px, env(safe-area-inset-bottom)); z-index: 90; max-width: calc(100vw - 24px); color: #f0e7ce; background: #101522f2; border: 1px solid #8b77bd; border-radius: 8px; font: 12px/1.5 var(--es2-font-numeric), system-ui, sans-serif }
summary { cursor: pointer; padding: 6px 9px; font-weight: 700 }
.form { width: min(290px, calc(100vw - 48px)); padding: 0 10px 8px }
.selection, .actions { display: flex; gap: 8px; flex-wrap: wrap; margin-block: 7px }
label { display: grid; gap: 3px }
.framing { display: flex; align-items: center; gap: 5px; width: fit-content; cursor: pointer }
button, select { padding: 5px; color: inherit; background: #273349; border: 1px solid #657595; border-radius: 5px }
button { cursor: pointer }
button:disabled { opacity: .55; cursor: not-allowed }
p { margin: 4px 0 }
small { margin-inline-start: 5px; color: #e1bd68 }
</style>
