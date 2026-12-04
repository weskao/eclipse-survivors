<script setup lang="ts">
import { t } from '../../../i18n'
import { computed } from 'vue'
import Es2ModeSigil from './Es2ModeSigil.vue'
import { getObjectiveMode } from '../../../game/content/modes/definitions'
import { evaluateObjective, getObjectiveDifficulty, type ObjectiveState, type ObjectiveDifficulty } from '../../../game/content/objectives/evaluator'

const props = defineProps<{ state: ObjectiveState; preview?: ObjectiveDifficulty; compactRotationOnly?: boolean }>()
const rule = computed(() => getObjectiveMode(props.state.mode))
const result = computed(() => evaluateObjective(props.state))
const difficulty = computed(() => props.preview ?? getObjectiveDifficulty(props.state))
const chaosLabels: Readonly<Record<string, string>> = { swarm: '蜂擁', armor: '鐵甲', berserk: '狂暴' }
const mutationLabel = (id: string) => t(props.state.mode === 'chaos-arena' ? chaosLabels[id] ?? id : id)
const upcoming = computed(() => {
  const { nextModifier, nextModifierAt } = props.preview ?? {}
  if (props.state.mode !== 'chaos-arena' || props.state.status !== 'active' || !nextModifier || nextModifierAt === undefined || nextModifierAt <= props.state.seconds) return null
  return { modifier: mutationLabel(nextModifier), seconds: Math.ceil(nextModifierAt - props.state.seconds) }
})
const rotationText = computed(() => upcoming.value ? t('下個異變：{name} · {seconds} 秒後', { name: upcoming.value.modifier, seconds: upcoming.value.seconds }) : '')
const outcome = computed(() => props.state.status === 'victory' ? '挑戰勝利'
  : props.state.status === 'withdrawn' ? '主動撤退'
  : props.state.status === 'defeat' ? '挑戰失敗'
  : props.state.mode === 'endless-eclipse' ? '持續求生' : '挑戰進行中')
const progressFraction = computed(() => {
  const { current, required } = result.value.progress
  return required !== null && required > 0 ? Math.max(0, Math.min(1, current / required)) : 0
})
const progressLabel = computed(() => result.value.progress.required === null
  ? `${result.value.progress.current} 次事件 · 持續求生`
  : `${result.value.progress.current} / ${result.value.progress.required}`)
</script>

<template>
  <template v-if="compactRotationOnly">
    <small v-if="upcoming" class="es2-mode-progress-compact" data-es5-compact-rotation-notice>{{ rotationText }}</small>
  </template>
  <section v-else class="es2-mode-progress" :aria-label="t('ES2 模式進度')" aria-live="polite">
    <header><span class="es2-mode-progress-name"><Es2ModeSigil :mode="state.mode" class="es2-mode-progress-sigil" /><span>{{ t(rule.title).split(' · ')[0] }}</span></span><strong>{{ t(outcome) }}</strong></header>
    <div class="es2-mode-progress-detail">
      <span>{{ t(result.progress.label) }}</span>
      <output>{{ t(progressLabel) }}</output>
    </div>
    <div v-if="result.progress.required !== null" class="es2-mode-progress-track" role="progressbar"
      :aria-label="t(result.progress.label)" :aria-valuenow="Math.min(result.progress.required, Math.max(0, result.progress.current))"
      aria-valuemin="0" :aria-valuemax="result.progress.required" :style="{ '--es2-progress': progressFraction }">
      <span aria-hidden="true"></span>
    </div>
    <div class="es2-mode-progress-extra">
      <small v-if="state.mode === 'relic-hunt'">{{ t("聖物完整度") }} {{ state.relicIntegrity }}%</small>
      <small v-if="difficulty.activeModifier">{{ t("目前異變：") }}{{ mutationLabel(difficulty.activeModifier) }}</small>
      <small v-if="upcoming" data-es5-next-rotation aria-live="off">{{ rotationText }}</small>
      <small v-if="preview" data-es5-endgame-preview>{{ t('候選終局試玩 · 無永久獎勵') }} · {{ t('生命 {hp}% · 傷害 {damage}% · 生成 {spawn}%', {hp: Math.round(preview.enemyHp*100), damage:Math.round(preview.enemyDamage*100), spawn:Math.round(preview.spawnFrequency*100)}) }}</small>
      <small v-if="state.status !== 'active' && !preview">{{ t("預估餘燼：") }}{{ result.rewards.embers }}</small>
    </div>
  </section>
</template>

<style scoped>
.es2-mode-progress { max-width: min(420px,100%); box-sizing: border-box; padding: 0.75rem 0.9rem;
  border: 1px solid #8b715e; border-radius: 0.65rem; background: #201a2ad9; color: #f4e8d8; }
.es2-mode-progress header, .es2-mode-progress-detail { display: flex; justify-content: space-between;
  align-items: baseline; flex-wrap: wrap; gap: 0.3rem; }
.es2-mode-progress-name { display:flex; align-items:center; gap:5px; min-width:0; max-width:100%; font-weight:700; overflow-wrap:anywhere; }
.es2-mode-progress-name .es2-mode-progress-sigil { width:24px; font-size:16px; }
.es2-mode-progress header { align-items:center; }
.es2-mode-progress header strong { color: #e9c17c; font-size: 0.8rem; }
.es2-mode-progress-detail { margin: 0.5rem 0; font-size: 0.8rem; }
.es2-mode-progress-detail output { font-variant-numeric: tabular-nums; }
.es2-mode-progress-track {
  position: relative; isolation: isolate; width: 100%; height: .6rem; overflow: hidden;
  border: 1px solid #b99c729e; border-radius: 99px; background: #0a0e19;
  box-shadow: inset 0 2px 4px #0009;
}
.es2-mode-progress-track > span {
  position: absolute; inset: 0; display: block; background: linear-gradient(#ffe4ab, #c88e4d 55%, #935b35);
  transform: scaleX(var(--es2-progress, 0)); transform-origin: left center;
  box-shadow: inset 0 1px #fff8;
  transition: transform .38s cubic-bezier(.22, .72, .25, 1);
}
.es2-mode-progress-extra { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.45rem; }
.es2-mode-progress-extra small { color: #d2c0b2; }
.es2-mode-progress-compact {
  display: block; padding: 3px 7px; border: 1px solid #cdb07c; border-radius: 7px;
  background: #10192bea; color: #fff1cf; max-width: 100%;
  overflow-wrap: anywhere; font-variant-numeric: tabular-nums;
}
[data-es5-next-rotation] { font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
@media (prefers-reduced-motion: reduce) { .es2-mode-progress * { transition: none; animation: none; } }
</style>
