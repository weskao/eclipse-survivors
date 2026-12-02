<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue'
import { t } from '../../../src/i18n'
import type { HeroId } from '../../../src/game/types'
import { getHeroActiveDefinition } from '../../../src/game/content/heroes/classic-active'
import { HERO_DEFINITIONS, HERO_SPECIALIZATIONS_PACK, isSpecializationId } from '../../../src/game/content/heroes'
import { heroMasteryPreview } from '../../../src/game/content/heroes/mastery-preview'
import { resolveHeroActiveArt, resolveSkillChoiceArt } from '../../../src/game/ui-art'
import { UP } from '../../../src/game/constants'
import { tallyStillKey } from '../../../src/components/shared/number-tally'
import HeroSpecialAction from '../../../src/components/es2/hero-roster/HeroSpecialAction.vue'
import HeroActiveSummary from '../../../src/components/es2/hero-roster/HeroActiveSummary.vue'
import Es2ChoiceDialog from '../../../src/components/es2/menu/Es2ChoiceDialog.vue'
import type { MenuChoice } from '../../../src/components/es2/menu/model'
const heroes = ['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'] as const satisfies readonly HeroId[]
// Preview-only candidate assets: no registration in the gameplay ability pool or production art glob.
const classicArt = import.meta.glob('../../../src/assets/es2/production/heroes/classic-mastery-preview/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const heroId = ref<HeroId>('knight')
const open = ref(false)
const still = ref(false)
const cooldown = ref(0)
const stage = ref<'overview' | 'active' | 'equipment' | 'mastery'>('overview')
const rank = ref(0)
const activeSkill = computed(() => getHeroActiveDefinition(heroId.value))
const owned = computed(() => isSpecializationId(heroId.value) ? HERO_DEFINITIONS[heroId.value] : undefined)
const abilities = HERO_SPECIALIZATIONS_PACK.abilities ?? []
const mastery = computed(() => abilities.find(a => a.id === owned.value?.progressionAbility))
const maxRank = computed(() => mastery.value?.maxLevel ?? 3)
const ranks = computed(() => Array.from({length: maxRank.value + 1}, (_, i) => i))
watch(heroId, () => { rank.value = 0; cooldown.value = 0; open.value = false; if (!owned.value && stage.value === 'equipment') stage.value = 'overview' })
provide(tallyStillKey, still)
const snapshot = computed(() => ({ cooldown: cooldown.value, stealth: 0, barrier: 0, companions: [] }))
const cards = computed<MenuChoice[]>(() => {
  const skill = activeSkill.value
  const art = resolveHeroActiveArt(heroId.value, skill.specialIconSrc)
  const activeCard: MenuChoice = { id: 'preview:hero-active', title: skill.special.split('：')[0]!, description: t(skill.special, skill.specialParams), rarity: 'rare', imageSrc: still.value ? art.reducedMotionSrc : art.imageSrc, reducedMotionSrc: art.reducedMotionSrc }
  const starter = abilities.find(a => a.id === owned.value?.startingAbility)
  const starterCard: MenuChoice | undefined = starter ? { id: starter.id, title: starter.title, description: starter.desc, rarity: starter.rarity, level: 0, maxLevel: starter.maxLevel, ...resolveSkillChoiceArt(starter.id, starter.iconSrc, still.value) } : undefined
  const a = mastery.value
  const maxed = rank.value >= maxRank.value
  const path = `../../../src/assets/es2/production/heroes/classic-mastery-preview/${heroId.value}-mastery@3x-cutout`
  const staticSrc = classicArt[path + '.webp']
  const animatedSrc = classicArt[path + '-animated.webp']
  const masteryCard: MenuChoice = a ? {
    id: a.id, title: maxed ? a.title + ' · MAX' : a.title, description: a.desc, rarity: a.rarity,
    level: maxed ? undefined : rank.value, maxLevel: a.maxLevel, disabled: maxed,
    statChanges: heroMasteryPreview(a.id, rank.value, a.maxLevel),
    ...resolveSkillChoiceArt(a.id, a.iconSrc, still.value),
  } : {
    id: `preview:${heroId.value}-mastery`, title: skill.label + ' · 專精美術預覽',
    description: '僅供美術檢查，尚無正式局內專精等級或戰鬥效果。',
    rarity: 'rare', icon: '✧', imageSrc: still.value ? staticSrc : animatedSrc ?? staticSrc, reducedMotionSrc: staticSrc,
  }
  const ordinary = UP.filter(a => ['damage', 'multi'].includes(a.id)).map(a => ({ id: a.id, title: a.title, description: a.desc, rarity: a.rarity, level: 0, maxLevel: a.maxLevel, ...resolveSkillChoiceArt(a.id, undefined, still.value) }))
  if (stage.value === 'active') return [activeCard]
  if (stage.value === 'equipment') return starterCard ? [starterCard] : []
  if (stage.value === 'mastery') return [masteryCard]
  return [activeCard, ...(starterCard ? [starterCard] : []), masteryCard, ...ordinary].slice(0, 3)
})
function cast() { cooldown.value = activeSkill.value.specialCooldown }
</script>
<template>
  <main class="hero-skill-preview es2-system">
    <h1>英雄技能 · DEV Preview</h1>
    <p>使用正式遊戲元件。此頁不啟動戰鬥、雲端或存檔。</p>
    <div class="preview-toolbar">
      <label>英雄 <select data-preview-hero v-model="heroId" @change="cooldown = 0"><option v-for="id in heroes" :key="id" :value="id">{{ t(getHeroActiveDefinition(id).label) }}</option></select></label>
      <label>階段 <select data-preview-stage v-model="stage">
        <option value="overview">總覽 · 三選一</option>
        <option value="active">主動技能 Q</option>
        <option v-if="owned" value="equipment">初始裝備</option>
        <option value="mastery">專精技能</option>
      </select></label>
      <label v-if="mastery">專精等級 <select data-preview-rank v-model.number="rank">
        <option v-for="r in ranks" :key="r" :value="r">{{ r === maxRank ? 'Lv.' + r + ' · MAX' : 'Lv.' + r + ' → ' + (r + 1) }}</option>
      </select></label>
      <label><input type="checkbox" v-model="still" /> 靜態圖片</label>
      <button class="es2-secondary" data-preview-upgrade @click="open = true">{{ stage === "overview" ? "開啟升級三選一" : "開啟階段預覽" }}</button>
      <button class="es2-secondary" @click="cooldown = 0">Q 就緒</button>
      <button class="es2-secondary" @click="cast">Q 冷卻</button>
    </div>
    <p data-preview-mastery-status>{{ mastery ? "正式局內專精 · Lv.0–" + maxRank : "前三位英雄：專精美術預覽，未啟用正式局內機制" }}</p>
    <div class="preview-summary"><HeroActiveSummary :hero-id="heroId" /></div>
    <p>右下角為正式 Q 技能控制；可點擊或按 Q，冷卻狀態可手動重設。升級頁可點選技能或設定按鈕返回；滿級狀態請按設定返回。預覽不改變實際遊戲等級。</p>
    <HeroSpecialAction :key="heroId" :hero-id="heroId" :snapshot="snapshot" :active="!open" @activate="cast" />
    <Es2ChoiceDialog :active="open" kind="level" :items="cards" :still="still" @choose="open = false" @settings="open = false" />
  </main>
</template>
<style scoped>
.hero-skill-preview{height:100dvh;overflow:auto;padding:clamp(12px,3vw,36px);background:radial-gradient(ellipse at 50% 45%,#26303a,#0b1018 72%);color:#eee4d0;touch-action:pan-y}
.preview-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin-block:20px}
.preview-toolbar label{display:flex;align-items:center;gap:8px}
.preview-toolbar select{min-height:44px;background:#1c2837;color:#f4e4bd;border:1px solid #b79b65;border-radius:6px;padding:8px}
.preview-summary{max-width:440px}
</style>
