<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Engine } from '../game/engine'
import { HERO_TRIAL_TIERS, getHeroTrialCriteria, getHeroTrialDefinition, type HeroTrialId, type HeroTrialTier, type TrialStars } from '../game/content/objectives/hero-trials'
import type { HeroId } from '../game/types'
import { BOSS_DEFINITIONS } from '../game/content/bosses/definitions'
import { t } from '../i18n'
const props = defineProps<{ engine: Engine; variant: 'menu' | 'hud' | 'result' }>()
const ui = props.engine.ui
const empty: TrialStars = { clear: false, role: false, time: false }
const selectedTier = ref<HeroTrialTier>(1)
const id = computed<HeroTrialId>(() => ui.heroTrialProgress?.trialId ?? ui.heroTrialResult?.evaluation.trialId ?? `hero-trial:${ui.heroId}:${selectedTier.value}`)
const criteria = computed(() => getHeroTrialCriteria(id.value))
const encounter = computed(() => getHeroTrialDefinition(id.value))
const tierLabels = { 1: 'I', 2: 'II', 3: 'III' } as const
const heading = computed(() => t('英雄試煉 {tier}（測試）', { tier: tierLabels[encounter.value?.tier ?? 1] }))
const assaultLabels = { 'titan-march': '重甲攻勢', 'elite-invasion': '菁英入侵', 'swarm-rush': '魔物群襲', encirclement: '包圍攻勢', 'ranged-assault': '遠程攻勢', 'treasure-rush': '寶藏攻勢', 'eclipse-surge': '星蝕攻勢' } as const
const labels: Record<HeroId, string> = { knight: '抵擋有效攻擊', ranger: '命中不同菁英與首領', wizard: '多目標主動技能傷害', shadowblade: '有效突襲目標', 'spirit-summoner': '召喚物命中不同目標', 'crimson-paladin': '實際屏障吸收' }
const role = computed(() => labels[encounter.value?.hero ?? ui.heroId])
const progress = computed(() => props.variant === 'menu' ? null : ui.heroTrialProgress)
const stars = computed(() => props.variant === 'result' ? ui.heroTrialResult?.evaluation ?? empty : ui.metaState?.heroTrialRecords?.[id.value] ?? empty)
const entries = computed(() => [{ label: '通關星', earned: stars.value.clear }, { label: '技巧星', earned: stars.value.role }, { label: '時間星', earned: stars.value.time }])
</script>
<template>
  <section v-if="criteria" data-hero-trial-preview :data-trial-variant="variant" class="trial-panel" :aria-label="heading">
    <strong>{{ heading }}</strong>
    <div v-if="variant === 'menu'" class="trial-tiers" role="group" :aria-label="t('試煉階級')">
      <button v-for="tier in HERO_TRIAL_TIERS" :key="tier" type="button" class="es2-secondary" :data-trial-tier="tier" :aria-pressed="selectedTier === tier" @click="selectedTier = tier">{{ tierLabels[tier] }}</button>
    </div>
    <small>{{ t('英雄技巧：{role} {current}/{target}', { role: t(role), current: progress?.roleEvents ?? 0, target: criteria.roleTarget }) }}</small>
    <progress v-if="variant === 'hud' && progress" class="trial-progress" data-trial-role-progress :aria-label="t(role)" :max="criteria.roleTarget" :value="Math.min(progress.roleEvents, criteria.roleTarget)" />
    <small>{{ t('時間目標：{seconds} 秒內通關', { seconds: criteria.timeTargetSeconds }) }}</small>
    <template v-if="progress">
      <small v-if="variant === 'hud'" data-trial-time-left :data-time-available="progress.timeAvailable">{{ progress.timeAvailable ? t('時間星剩餘 {seconds} 秒', { seconds: progress.remainingSeconds }) : t('時間星已超時，仍可通關') }}</small>
      <small v-if="variant === 'result'" data-trial-elapsed>{{ t('實際用時 {seconds} 秒', { seconds: Math.ceil(progress.elapsedSeconds) }) }}</small>
      <small v-if="progress.roleAchieved" data-trial-role-achieved>{{ t('技巧目標已達成') }}</small>
    </template>
    <div v-if="variant !== 'hud'" class="trial-stars">
      <span v-for="entry in entries" :key="entry.label" :data-trial-earned="entry.earned"><span aria-hidden="true">{{ entry.earned ? '★' : '☆' }}</span> {{ t(entry.label) }}</span>
    </div>
    <template v-if="variant === 'menu'">
      <small v-if="encounter">{{ t('{assault} · 首領：{boss}', { assault: t(assaultLabels[encounter.assault]), boss: t(BOSS_DEFINITIONS[encounter.boss].title) }) }}</small>
      <small>{{ t('試煉只記錄星級，不提供永久獎勵。') }}</small>
      <button type="button" class="es2-secondary" data-ui-sfx="managed" data-hero-trial-start @click="engine.startHeroTrial?.(selectedTier)">{{ t('開始英雄試煉') }}</button>
    </template>
    <small v-if="variant === 'result' && ui.heroTrialResult" role="status">{{ t(ui.heroTrialResult.saved ? '星級已記錄' : '星級未儲存') }}</small>
  </section>
</template>
<style scoped>
.trial-panel{display:grid;gap:.25rem;min-width:0;max-width:100%;padding:.5rem .65rem;border:1px solid #bc9e6855;border-radius:8px;background:#152030;color:#f4e1ba;overflow-wrap:anywhere}
.trial-panel small{line-height:1.35;color:#c8ced5}
.trial-progress{width:100%;height:.4rem;accent-color:#eac88a}
.trial-panel [data-time-available="false"]{color:#ffb0a8}
.trial-panel [data-trial-role-achieved]{color:#b9e5ce}
.trial-panel button{min-height:44px;width:100%;white-space:normal}
.trial-tiers{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.35rem}
.trial-tiers button[aria-pressed="true"]{border-color:#eac88a;color:#fff0cc}
.trial-stars{display:flex;gap:.5rem;flex-wrap:wrap;font-size:.8rem}
.trial-stars span[data-trial-earned="true"]{color:#ffe2a2}
.trial-stars span[data-trial-earned="false"]{color:#aeb8c5}
.trial-panel[data-trial-variant="hud"]{font-size:.75rem;gap:.15rem}
</style>
