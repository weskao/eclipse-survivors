<script setup lang="ts">
import { computed } from 'vue'
import type { Engine } from '../game/engine'
import { FIRST_HERO_TRIALS, getHeroTrialCriteria, getHeroTrialEncounter, type HeroTrialId, type TrialStars } from '../game/content/objectives/hero-trials'
import type { HeroId } from '../game/types'
import { BOSS_DEFINITIONS } from '../game/content/bosses/definitions'
import { t } from '../i18n'
const props = defineProps<{ engine: Engine; variant: 'menu' | 'hud' | 'result' }>()
const ui = props.engine.ui
const empty: TrialStars = { clear: false, role: false, time: false }
const id = computed<HeroTrialId>(() => ui.heroTrialProgress?.trialId ?? `hero-trial:${ui.heroId}:1`)
const criteria = computed(() => getHeroTrialCriteria(id.value))
const encounter = computed(() => getHeroTrialEncounter(id.value))
const assaultLabels = { 'titan-march': '重甲攻勢', 'elite-invasion': '菁英入侵', 'swarm-rush': '魔物群襲', encirclement: '包圍攻勢', 'ranged-assault': '遠程攻勢', 'treasure-rush': '寶藏攻勢', 'eclipse-surge': '星蝕攻勢' } as const
const labels: Record<HeroId, string> = { knight: '抵擋有效攻擊', ranger: '命中不同菁英與首領', wizard: '多目標主動技能傷害', shadowblade: '有效突襲目標', 'spirit-summoner': '召喚物命中不同目標', 'crimson-paladin': '實際屏障吸收' }
const role = computed(() => labels[FIRST_HERO_TRIALS[id.value]])
const stars = computed(() => props.variant === 'result' ? ui.heroTrialResult?.evaluation ?? empty : ui.metaState?.heroTrialRecords?.[id.value] ?? empty)
const entries = computed(() => [{ label: '通關星', earned: stars.value.clear }, { label: '技巧星', earned: stars.value.role }, { label: '時間星', earned: stars.value.time }])
</script>
<template>
  <section v-if="criteria" data-hero-trial-preview :data-trial-variant="variant" class="trial-panel" :aria-label="t('英雄試煉 I（測試）')">
    <strong>{{ t('英雄試煉 I（測試）') }}</strong>
    <template v-if="variant !== 'result'">
      <small>{{ t('英雄技巧：{role} {current}/{target}', { role: t(role), current: ui.heroTrialProgress?.roleEvents ?? 0, target: criteria.roleTarget }) }}</small>
      <small>{{ t('時間目標：{seconds} 秒內通關', { seconds: criteria.timeTargetSeconds }) }}</small>
    </template>
    <div v-if="variant !== 'hud'" class="trial-stars">
      <span v-for="entry in entries" :key="entry.label" :data-trial-earned="entry.earned"><span aria-hidden="true">{{ entry.earned ? '★' : '☆' }}</span> {{ t(entry.label) }}</span>
    </div>
    <template v-if="variant === 'menu'">
      <small v-if="encounter">{{ t('{assault} · 首領：{boss}', { assault: t(assaultLabels[encounter.assault]), boss: t(BOSS_DEFINITIONS[encounter.boss].title) }) }}</small>
      <small>{{ t('試煉只記錄星級，不提供永久獎勵。') }}</small>
      <button type="button" class="es2-secondary" data-ui-sfx="managed" data-hero-trial-start @click="engine.startHeroTrial?.()">{{ t('開始英雄試煉') }}</button>
    </template>
    <small v-if="variant === 'result' && ui.heroTrialResult" role="status">{{ t(ui.heroTrialResult.saved ? '星級已記錄' : '星級未儲存') }}</small>
  </section>
</template>
<style scoped>
.trial-panel{display:grid;gap:.25rem;min-width:0;max-width:100%;padding:.5rem .65rem;border:1px solid #bc9e6855;border-radius:8px;background:#152030;color:#f4e1ba;overflow-wrap:anywhere}
.trial-panel small{line-height:1.35;color:#c8ced5}
.trial-panel button{min-height:44px;width:100%;white-space:normal}
.trial-stars{display:flex;gap:.5rem;flex-wrap:wrap;font-size:.8rem}
.trial-stars span[data-trial-earned="true"]{color:#ffe2a2}
.trial-stars span[data-trial-earned="false"]{color:#aeb8c5}
.trial-panel[data-trial-variant="hud"]{font-size:.75rem;gap:.15rem}
</style>
