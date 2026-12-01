<script setup lang="ts">
import { computed } from 'vue'
import { t, formatNumber } from '../../../i18n'
import { difficultyIds, resolveDifficultyPreview, type DifficultyId } from '../../../game/content/difficulty/run-config'
import type { RunModeId } from '../../../meta/types'

const props = defineProps<{ mode: RunModeId; value: DifficultyId; unlocked?: readonly DifficultyId[] }>()
const emit = defineEmits<{ select: [difficulty: DifficultyId] }>()
const labels = { d0: 'D0 · 旅人', d1: 'D1 · 遠征', d2: 'D2 · 精英' } as const
const options = computed(() => difficultyIds.map(id => ({ id, compatible: resolveDifficultyPreview(props.mode, id) !== null, locked: props.unlocked !== undefined && !props.unlocked.includes(id) })))
const selected = computed(() => props.unlocked !== undefined && !props.unlocked.includes(props.value) ? null : resolveDifficultyPreview(props.mode, props.value))
const percent = (value: number) => formatNumber(Math.round(value * 100))
</script>

<template>
  <section class="es5-difficulty-preview" data-es5-difficulty-preview :aria-label="t('難度試玩')">
    <h3>{{ t(unlocked ? '遠征難度' : '難度試玩') }}</h3>
    <p data-es5-preview-notice>{{ t(unlocked ? '本機獨立進度 · 完成 D1 標準遠征解鎖 D2' : '候選規則 · 不發放永久獎勵') }}</p>
    <div class="es5-difficulty-options" role="group" :aria-label="t('選擇試玩難度')">
      <button v-for="option in options" :key="option.id" type="button" data-ui-sfx="managed"
        :data-es5-difficulty="option.id" :disabled="!option.compatible || option.locked" :aria-pressed="value === option.id"
        @click="emit('select', option.id)">
        {{ t(labels[option.id]) }}
        <small v-if="option.locked">{{ t('尚未解鎖') }}</small>
        <small v-else-if="!option.compatible">{{ t('不相容') }}</small>
      </button>
    </div>
    <div v-if="selected" class="es5-difficulty-modifiers" data-es5-modifiers aria-live="polite">
      <span>{{ t('魔物生命 {value}%', { value: percent(selected.modifiers.enemyHp) }) }}</span>
      <span>{{ t('魔物傷害 {value}%', { value: percent(selected.modifiers.enemyDamage) }) }}</span>
      <span>{{ t('魔物速度 {value}%', { value: percent(selected.modifiers.enemySpeed) }) }}</span>
      <span>{{ t('生成頻率 {value}%', { value: percent(selected.modifiers.spawnFrequency) }) }}</span>
    </div>
    <p v-else role="status">{{ t('此難度不適用目前遠征') }}</p>
  </section>
</template>

<style scoped>
.es5-difficulty-preview{display:grid;gap:8px;margin:0 0 12px;padding:12px;border:1px solid var(--es2-line);border-radius:12px;background:var(--es2-bg);min-width:0}
h3,p{margin:0;overflow-wrap:anywhere}
h3{color:var(--es2-gold);font-size:max(14px,calc(1rem * var(--es2-ui-scale,1)))}
p,.es5-difficulty-modifiers{color:var(--es2-muted);font-size:max(12px,calc(.8rem * var(--es2-ui-scale,1)))}
.es5-difficulty-options,.es5-difficulty-modifiers{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,110px),1fr));gap:6px;min-width:0}
.es5-difficulty-options button{min-height:44px;border:1px solid var(--es2-line);border-radius:8px;padding:6px;background:transparent;color:var(--es2-text);font:inherit;overflow-wrap:anywhere;cursor:pointer}
.es5-difficulty-options button[aria-pressed="true"]{border-color:var(--es2-gold);color:var(--es2-gold);box-shadow:inset 0 0 0 1px var(--es2-gold)}
.es5-difficulty-options button:focus-visible{outline:2px solid var(--es2-gold);outline-offset:2px}
.es5-difficulty-options button:disabled{opacity:.65;cursor:not-allowed}
.es5-difficulty-options small{display:block;font-size:max(11px,.72rem)}
@media (forced-colors:active){.es5-difficulty-options button[aria-pressed="true"]{outline:2px solid Highlight;color:Highlight}}
</style>
