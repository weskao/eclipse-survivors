<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Engine } from '../game/engine'
import { HERO_TRIAL_TIERS, getHeroTrialCriteria, getHeroTrialDefinition, type HeroTrialId, type HeroTrialTier, type TrialStars } from '../game/content/objectives/hero-trials'
import type { HeroId } from '../game/types'
import { JOB } from '../game/constants'
import { HERO_DEFINITIONS, isSpecializationId } from '../game/content/heroes'
import HeroPortrait from './es2/hero-roster/HeroPortrait.vue'
import { BOSS_DEFINITIONS } from '../game/content/bosses/definitions'
import { t } from '../i18n'
import { resolveTrialPanelId, trialStarsEarned } from './hero-trial-panel-model'
const props = defineProps<{ engine: Engine; variant: 'menu' | 'hud' | 'result' }>()
const ui = props.engine.ui
const empty: TrialStars = { clear: false, role: false, time: false }
const selectedTier = ref<HeroTrialTier>(1)
const id = computed(() => resolveTrialPanelId(props.variant, ui.heroId, selectedTier.value, ui.heroTrialProgress?.trialId, ui.heroTrialResult?.evaluation.trialId))
const criteria = computed(() => getHeroTrialCriteria(id.value))
const encounter = computed(() => getHeroTrialDefinition(id.value))
const tierLabels = { 1: 'I', 2: 'II', 3: 'III' } as const
const tiers = computed(() => HERO_TRIAL_TIERS.map(tier => ({ tier, label: tierLabels[tier], earned: trialStarsEarned(ui.metaState?.heroTrialRecords?.[`hero-trial:${ui.heroId}:${tier}` as HeroTrialId]) })))
const heading = computed(() => t('英雄試煉 {tier}（測試）', { tier: tierLabels[encounter.value?.tier ?? 1] }))
const assaultLabels = { 'titan-march': '重甲攻勢', 'elite-invasion': '菁英入侵', 'swarm-rush': '魔物群襲', encirclement: '包圍攻勢', 'ranged-assault': '遠程攻勢', 'treasure-rush': '寶藏攻勢', 'eclipse-surge': '星蝕攻勢' } as const
const labels: Record<HeroId, string> = { knight: '抵擋有效攻擊', ranger: '命中不同菁英與首領', wizard: '多目標主動技能傷害', shadowblade: '有效突襲目標', 'spirit-summoner': '召喚物命中不同目標', 'crimson-paladin': '實際屏障吸收' }
const displayedHero = computed(() => encounter.value?.hero ?? ui.heroId)
const heroName = computed(() => isSpecializationId(displayedHero.value)
  ? HERO_DEFINITIONS[displayedHero.value].label : JOB[displayedHero.value].label)
const role = computed(() => labels[displayedHero.value])
const progress = computed(() => props.variant !== 'menu' && ui.heroTrialProgress?.trialId === id.value ? ui.heroTrialProgress : null)
const stars = computed(() => props.variant === 'result' ? ui.heroTrialResult?.evaluation ?? empty : ui.metaState?.heroTrialRecords?.[id.value] ?? empty)
const entries = computed(() => [{ label: '通關星', earned: stars.value.clear }, { label: '技巧星', earned: stars.value.role }, { label: '時間星', earned: stars.value.time }])
</script>
<template>
  <section v-if="criteria" data-hero-trial-preview :data-trial-variant="variant" class="trial-panel" :aria-label="heading">
    <header class="trial-heading">
      <strong>{{ heading }}</strong>
      <span v-if="variant === 'result'" class="trial-total" :aria-label="t('已取得 {earned}/3 顆星', { earned: trialStarsEarned(stars) })"><span aria-hidden="true">★</span> {{ trialStarsEarned(stars) }}/3</span>
    </header>
    <div v-if="variant === 'menu'" class="trial-hero" data-trial-selected-hero :data-trial-hero="displayedHero">
      <HeroPortrait :hero-id="displayedHero" alt="" />
      <span><small>{{ t('目前英雄') }}</small><b>{{ t(heroName) }}</b></span>
    </div>
    <div v-if="variant === 'menu'" class="trial-tiers" role="group" :aria-label="t('試煉階級')">
      <button v-for="option in tiers" :key="option.tier" type="button" class="es2-secondary" data-ui-sfx="tab" :data-trial-tier="option.tier" :aria-pressed="selectedTier === option.tier" :aria-label="t('試煉 {tier}：{earned}/3 顆星', { tier: option.label, earned: option.earned })" @click="selectedTier = option.tier">
        <span class="trial-tier-name">{{ option.label }}</span>
        <span class="trial-tier-stars" data-trial-tier-stars aria-hidden="true">★ {{ option.earned }}/3</span>
      </button>
    </div>
    <div class="trial-criteria">
      <small v-if="variant === 'menu'">{{ t('英雄技巧：{role}（目標 {target}）', { role: t(role), target: criteria.roleTarget }) }}</small>
      <small v-else>{{ t('英雄技巧：{role} {current}/{target}', { role: t(role), current: progress?.roleEvents ?? 0, target: criteria.roleTarget }) }}</small>
      <progress v-if="variant === 'hud' && progress" class="trial-progress" data-trial-role-progress :aria-label="t(role)" :max="criteria.roleTarget" :value="Math.min(progress.roleEvents, criteria.roleTarget)" />
      <small data-trial-time-target>{{ t('時間星條件：{seconds} 秒內通關', { seconds: criteria.timeTargetSeconds }) }}</small>
    </div>
    <template v-if="progress">
      <small v-if="variant === 'hud'" data-trial-time-left :data-time-available="progress.timeAvailable">{{ progress.timeAvailable ? t('時間星剩餘 {seconds} 秒', { seconds: progress.remainingSeconds }) : t('時間星已超時，仍可通關') }}</small>
      <small v-if="variant === 'result'" data-trial-elapsed>{{ t('實際用時 {seconds} 秒', { seconds: Math.ceil(progress.elapsedSeconds) }) }}</small>
      <small v-if="progress.roleAchieved" data-trial-role-achieved>{{ t('技巧目標已達成') }}</small>
    </template>
    <small v-if="variant === 'result' && progress && stars.clear && !stars.time && !progress.timeAvailable" data-trial-late-clear>{{ t('超過時間目標只影響時間星，通關星仍有效。') }}</small>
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
.trial-heading{display:flex;align-items:center;justify-content:space-between;gap:.5rem;min-width:0}
.trial-heading strong{font-size:clamp(.85rem,2vw,1rem);line-height:1.35}
.trial-total{flex-shrink:0;color:#ffe2a2;font-size:.85rem;font-variant-numeric:tabular-nums}
.trial-panel[data-trial-variant="menu"]{max-width:52rem;gap:.65rem;padding:clamp(.65rem,2vw,1rem)}
.trial-hero{display:flex;align-items:center;gap:.65rem;min-width:0;padding:.45rem .55rem;border:1px solid #bc9e6833;border-radius:.5rem;background:#111b28}
.trial-hero img{width:2.75rem;height:2.75rem;flex:0 0 2.75rem;object-fit:contain}
.trial-hero span{display:grid;gap:.08rem;min-width:0}
.trial-hero b{color:#fff0cc}
.trial-criteria{display:grid;gap:.25rem}
.trial-panel[data-trial-variant="menu"] .trial-criteria{grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.35rem .7rem;padding:.5rem .55rem;border-radius:.5rem;background:#111b28}
.trial-panel small{font-size:max(11px,.75rem);line-height:1.4;color:#c8ced5}
.trial-progress{width:100%;height:.5rem;accent-color:#eac88a}
.trial-panel [data-time-available="false"]{color:#ffb0a8}
.trial-panel [data-trial-role-achieved]{color:#b9e5ce}
.trial-panel button{min-height:44px;width:100%;white-space:normal}
.trial-tiers{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.35rem}
.trial-tiers button{display:grid;place-content:center;justify-items:center;gap:.1rem;padding:.35rem .25rem;min-width:0;border:1px solid #8d806444;background:#202c3b;cursor:pointer}
.trial-tier-name{font-size:.95rem;font-weight:700;line-height:1.15}
.trial-tier-stars{color:#c6b28a;font-size:max(11px,.72rem);font-variant-numeric:tabular-nums;white-space:nowrap}
.trial-tiers button[aria-pressed="true"]{border-color:#eac88a;color:#fff0cc;background:#453b2b;box-shadow:inset 0 -2px #eac88a}
.trial-tiers button[aria-pressed="true"] .trial-tier-stars{color:#ffe2a2}
.trial-panel button:focus-visible{outline:2px solid #ffe2a2;outline-offset:2px}
@media(hover:hover) and (pointer:fine){.trial-tiers button:hover{border-color:#eac88a;background:#354050}}
.trial-stars{display:flex;gap:.5rem;flex-wrap:wrap;font-size:.8rem}
.trial-stars span[data-trial-earned="true"]{color:#ffe2a2}
.trial-stars span[data-trial-earned="false"]{color:#aeb8c5}
.trial-panel[data-trial-variant="menu"] [data-hero-trial-start]{background:#55442b;border:1px solid #eac88a;color:#fff0cc;font-weight:700;cursor:pointer}
@media(hover:hover) and (pointer:fine){.trial-panel[data-trial-variant="menu"] [data-hero-trial-start]:hover{background:#6b5434}}
.trial-panel[data-trial-variant="hud"]{font-size:max(11px,.75rem);gap:.2rem}
</style>
