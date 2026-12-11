<script setup lang="ts">
import { getLocale, t } from '../../../i18n'
import { computed, watch } from 'vue'
import { useTallyClock } from '../../shared/number-tally'
import HeroPortrait from '../hero-roster/HeroPortrait.vue'
import Es2ModeSigil from '../modes/Es2ModeSigil.vue'
import { MODES } from '../../../meta/modes'
import { ACHIEVEMENTS as META_ACHIEVEMENTS } from '../../../game/content/meta/catalog'
import { ACHIEVEMENTS as LEGACY_ACHIEVEMENTS } from '../../../meta/achievements'
import { COSMETICS } from '../../../meta/cosmetics'
import type { RunRewards, RunStats } from '../../../meta/types'
import Es2Dialog from './Es2Dialog.vue'
import Es2ResultSkills from './Es2ResultSkills.vue'
import type { ResultSkill } from '../../../game/store'
import type { RelicSummary } from '../../../game/content/relics/catalog'
import '../../../styles/es2/result-celebration.css'
import { formatDuration } from './model'
import { resultTallyValue } from './result-tally'
import { JOB } from '../../../game/constants'
import { BALANCE } from '../../../game/config'
import { HERO_DEFINITIONS } from '../../../game/content/heroes'
const props = defineProps<{ active: boolean; ending: string; summary: string; result?: RunStats | null; skills?: readonly ResultSkill[]; relics?: readonly RelicSummary[]; rewards?: RunRewards | null; still?: boolean }>()
const emit = defineEmits<{ again: []; home: [] }>()
const victory = computed(() => props.result?.victory === true)
// Keep the existing translated title (including any non-result fallback) and animate only its original glyph.
const heading = computed(() => {
  const localized = t(props.ending)
  const match = /^(🏆|💀)\s*/u.exec(localized)
  return { icon: match?.[1] ?? '', text: match ? localized.slice(match[0].length) : localized }
})
const heroName = computed(() => !props.result ? '' : t(props.result.specializationId
  ? HERO_DEFINITIONS[props.result.specializationId].label : JOB[props.result.hero].label))
const achievementNames = new Map([...LEGACY_ACHIEVEMENTS, ...META_ACHIEVEMENTS].map(item => [item.id, item.title]))
const cosmeticNames = new Map(COSMETICS.map(item => [item.id, item.name]))
const subtitle = computed(() => {
  if (!props.result) return t(props.summary)
  const summary = t('存活 {seconds} 秒 · 擊敗 {kills} 隻魔物 · 等級 {level}', {
    seconds: props.result.seconds, kills: props.result.kills, level: props.result.level,
  })
  return props.summary.includes('儲存未確認')
    ? summary + t(' · ⚠ 儲存未確認，未發放永久獎勵') : summary
})
const {progress,revealing,begin,finish:finishReveal}=useTallyClock()
// A fresh mouse press inside the result is required. Keyboard-generated
// clicks (detail=0), touch/pen and a click carried over from combat never skip.
let mousePress=false
function rememberMouse(event:PointerEvent){
  mousePress=event.pointerType==='mouse' && event.button===0
}
function skipByMouse(event:MouseEvent){
  const pressed=mousePress
  mousePress=false
  if(pressed&&event.button===0&&event.detail>0&&(!('pointerType' in event)||event.pointerType==='mouse'))finishReveal()
}
function cancelMousePress(){mousePress=false}
let revealedRun:string|undefined
watch(() => [props.active, props.result?.id, props.still] as const, ([active,id,still]) => {
  cancelMousePress()
  finishReveal()
  if(!active||!id||id===revealedRun)return
  revealedRun=id
  begin(1800,still)
}, {immediate:true})
type Highlight = 'record' | 'milestone' | 'reward'
const highlightLabels: Record<Highlight,string> = {record:'新紀錄',milestone:'里程碑',reward:'額外獎勵'}
// Cache the expensive formatter per locale, not per value or animation frame.
const numberFormat = computed(() => new Intl.NumberFormat(getLocale()).format)
const stat = (id: string, title: string, value: number, format: (n: number) => string = numberFormat.value, decimal = false, highlight?: Highlight) =>
  ({ id, title, value, format, decimal, highlight })
type ResultValue = ReturnType<typeof stat>
const recordHighlight = (id: 'time' | 'kills'): Highlight | undefined => props.rewards?.recordStats?.includes(id) ? 'record' : undefined
// Existing combat milestones define exceptional combos; do not invent personal bests.
const milestone = (value: number, milestones: readonly number[]): Highlight | undefined =>
  milestones.some(threshold => value >= threshold) ? 'milestone' : undefined
const stats = computed(() => props.result ? [
  stat('time','存活時間',props.result.seconds,formatDuration,false,recordHighlight('time')),
  stat('kills','魔物擊殺',props.result.kills,String,false,recordHighlight('kills')),
  stat('level','英雄等級',props.result.level,n => `LV. ${n}`),
  stat('damage','造成傷害',props.result.damageDealt),
  stat('taken','承受傷害',props.result.damageTaken),
  stat('hp','剩餘生命',props.result.remainingHp,String),
  ...(props.result.xpEarned === undefined ? [] : [
    stat('xp','經驗值獲得',props.result.xpEarned),
    stat('dps','平均每秒傷害',Math.round(props.result.damageDealt / Math.max(1,props.result.seconds))),
    stat('kpm','每分鐘擊殺',Math.round(props.result.kills * 60 / Math.max(1,props.result.seconds))),
  ]),
  ...(props.result.firstUpgradeSeconds === undefined ? [] : [stat('first-upgrade','首次升級時間',props.result.firstUpgradeSeconds,n => n.toFixed(1) + 's',true)]),
  ...(props.result.bestKillStreak === undefined ? [] : [stat('streak','最高連殺',props.result.bestKillStreak,numberFormat.value,false,milestone(props.result.bestKillStreak,BALANCE.combat.killStreakMilestones))]),
  ...(props.result.bestMultiKill === undefined ? [] : [stat('multikill','最高瞬間多殺',props.result.bestMultiKill,numberFormat.value,false,milestone(props.result.bestMultiKill,BALANCE.combat.multiKillMilestones))]),
] : [])
const rewardValue = computed(() => stat('embers','暮光餘燼',props.rewards?.embers ?? 0,String,false,
  props.rewards && props.rewards.embers > 0 && (props.rewards.newAchievements.length || props.rewards.newCosmetics.length) ? 'reward' : undefined))
const highlightIds = computed(() => [...stats.value, rewardValue.value].filter(entry => entry.highlight).map(entry => entry.id))
// Prepare invariant text and timing once per result/locale. Only the live number
// and its one-shot impact state depend on the shared requestAnimationFrame clock.
function prepareValue(entry: ResultValue, delay: number) {
  const index = highlightIds.value.indexOf(entry.id)
  const end = index < 0 ? .92 : .49 + index * .065
  return {...entry, title:t(entry.title), delay, end,
    target:entry.format(entry.value),
    label:entry.highlight ? t(highlightLabels[entry.highlight]) : '',
  }
}
const preparedStats = computed(() => stats.value.map((entry,index) => prepareValue(entry,Math.min(index,5)*.012)))
const preparedReward = computed(() => prepareValue(rewardValue.value,.1))
function valuePresentation(entry: ReturnType<typeof prepareValue>) {
  const value = resultTallyValue(entry.value,progress.value,entry.delay,entry.end)
  const settled = progress.value>=entry.end
  return {...entry,
    text:settled ? entry.target : entry.decimal ? String(value)+'s' : entry.format(value),
    impact:revealing.value && !!entry.highlight && progress.value>=entry.end ? 'true' : undefined,
  }
}
const presentedStats = computed(() => preparedStats.value.map(valuePresentation))
const presentedReward = computed(() => valuePresentation(preparedReward.value))
</script>
<template>
  <Es2Dialog :active="active" :title="heading.text" :subtitle="subtitle" wide variant="result" :dismissible="false" :tone="victory ? 'victory' : 'defeat'">
    <template v-if="heading.icon" #title-leading><span class="es2-result-outcome-icon" data-result-outcome-icon :data-result-icon-revealing="revealing ? 'true' : undefined" aria-hidden="true">{{ heading.icon }}</span></template>
    <template #header-actions>
      <button type="button" class="es2-close es2-result-skip" :disabled="!revealing" :style="{ visibility: revealing ? 'visible' : 'hidden' }" :aria-label="t('跳過結算動畫')" :title="t('跳過結算動畫')" tabindex="-1" @pointerdown="rememberMouse" @pointercancel="cancelMousePress" @click="skipByMouse">»</button>
      <p v-if="result" class="es2-result-mode" :data-es2-mode-theme="result.mode"><Es2ModeSigil :mode="result.mode" class="es2-result-mode-sigil" /><span>{{ t(MODES[result.mode].label).split(' · ')[0] }}</span></p>
    </template>
    <template #before-body><div class="es2-result-account-dock"><slot name="cloud" /></div></template>
    <div class="es2-result" :class="{ 'es2-result--victory': victory }" :data-result-revealing="revealing ? 'true' : undefined" @pointerdown="rememberMouse" @pointercancel="cancelMousePress" @click="skipByMouse">
      <div v-if="active && victory" class="es2-victory-celebration" data-es2-victory-celebration aria-hidden="true">
        <span class="es2-victory-halo"></span>
        <span v-for="index in 16" :key="index" class="es2-victory-spark" data-es2-victory-spark
          :style="{ '--spark-angle': `${(index - 1) * 22.5}deg`, '--spark-distance': `${110 + (index % 3) * 23}px`, '--spark-delay': `${(index % 4) * 0.07}s` }"></span>
      </div>
      <div class="es2-result-banner">
        <span class="es2-result-crown" aria-hidden="true">{{ victory ? '♛' : '⚔' }}</span>
        <div class="es2-result-hero"><HeroPortrait v-if="result" :hero-id="result.specializationId ?? result.hero" :alt="t('本次遠征英雄：{name}', { name: heroName })" /></div>
      </div>
      <div class="es2-result-report">
        <div class="es2-stat-strip es2-result-stats"><div v-for="(entry,index) in presentedStats" :key="entry.id" v-memo="[entry.text,entry.target,entry.title,entry.label,entry.highlight,entry.impact,index]" :data-result-stat="entry.id" :style="{ '--result-delay': Math.min(index,5)*16 + 'ms' }"><b class="es2-result-number tally-number" :aria-label="entry.target" :data-result-target="entry.target" :data-result-highlight="entry.highlight" :data-result-impact="entry.impact"><span class="es2-result-number-text tally-number-text">{{ entry.text }}</span></b><small>{{ entry.title }}<span v-if="entry.label" class="es2-result-highlight-label" :data-result-highlight-label="entry.highlight">{{ entry.label }}</span></small></div></div>
        <Es2ResultSkills v-if="result && (skills || relics)" :key="result.id" :skills="skills" :relics="relics" :hero-id="result.specializationId ?? result.hero" />
        <div v-if="rewards" class="es2-reward-strip"><strong>✧ +<span class="es2-result-ember-value es2-result-number tally-number" data-result-reward :aria-label="presentedReward.target" :data-result-target="presentedReward.target" :data-result-highlight="presentedReward.highlight" :data-result-impact="presentedReward.impact"><span class="es2-result-number-text tally-number-text">{{ presentedReward.text }}</span></span> {{ t("暮光餘燼") }}<span v-if="presentedReward.label" class="es2-result-highlight-label" data-result-highlight-label="reward">{{ presentedReward.label }}</span></strong>
          <p v-if="rewards.newAchievements.length" class="es2-reward-group"><small>{{ t("新成就：") }}</small><span v-for="id in rewards.newAchievements" :key="id">{{ t(achievementNames.get(id) ?? id) }}</span></p>
          <p v-if="rewards.newCosmetics.length" class="es2-reward-group"><small>{{ t("新造型：") }}</small><span v-for="id in rewards.newCosmetics" :key="id">{{ t(cosmeticNames.get(id) ?? id) }}</span></p>
        </div>
      </div>
    </div>
    <template #actions><slot name="actions"><button type="button" class="es2-primary" data-ui-sfx="managed" @click="emit('again')">{{ t("再次挑戰 ✦") }}</button><button type="button" class="es2-secondary" data-ui-sfx="managed" @click="emit('home')">{{ t("返回主選單") }}</button></slot><slot name="preview-return" /></template>
  </Es2Dialog>
</template>
