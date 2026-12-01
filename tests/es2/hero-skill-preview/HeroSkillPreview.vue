<script setup lang="ts">
import { computed, provide, ref } from 'vue'
import { t } from '../../../src/i18n'
import type { HeroId } from '../../../src/game/types'
import { getHeroActiveDefinition } from '../../../src/game/content/heroes/classic-active'
import { HERO_DEFINITIONS, HERO_SPECIALIZATIONS_PACK, isSpecializationId } from '../../../src/game/content/heroes'
import { resolveHeroActiveArt, resolveSkillChoiceArt } from '../../../src/game/ui-art'
import { UP } from '../../../src/game/constants'
import { tallyStillKey } from '../../../src/components/shared/number-tally'
import HeroSpecialAction from '../../../src/components/es2/hero-roster/HeroSpecialAction.vue'
import HeroActiveSummary from '../../../src/components/es2/hero-roster/HeroActiveSummary.vue'
import Es2ChoiceDialog from '../../../src/components/es2/menu/Es2ChoiceDialog.vue'
import type { MenuChoice } from '../../../src/components/es2/menu/model'
const heroes = ['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'] as const satisfies readonly HeroId[]
const heroId = ref<HeroId>('knight')
const open = ref(false)
const still = ref(false)
const cooldown = ref(0)
const activeSkill = computed(() => getHeroActiveDefinition(heroId.value))
provide(tallyStillKey, still)
const snapshot = computed(() => ({ cooldown: cooldown.value, stealth: 0, barrier: 0, companions: [] }))
const cards = computed<MenuChoice[]>(() => {
  const skill = activeSkill.value
  const art = resolveHeroActiveArt(heroId.value, skill.specialIconSrc)
  const activeCard: MenuChoice = { id: 'preview:hero-active', title: skill.special.split('：')[0]!, description: skill.special, rarity: 'rare', imageSrc: still.value ? art.reducedMotionSrc : art.imageSrc, reducedMotionSrc: art.reducedMotionSrc }
  const owned = isSpecializationId(heroId.value) ? HERO_DEFINITIONS[heroId.value] : undefined
  const choices: MenuChoice[] = owned ? (HERO_SPECIALIZATIONS_PACK.abilities ?? []).filter(a => a.id === owned.startingAbility || a.id === owned.progressionAbility).map(a => ({
    id: a.id, title: a.title, description: a.desc, rarity: a.rarity, level: 1, maxLevel: a.maxLevel, ...resolveSkillChoiceArt(a.id, a.iconSrc, still.value),
  })) : []
  const ordinary = UP.slice(0, 2).map(a => ({ id: a.id, title: a.title, description: a.desc, rarity: a.rarity, level: 1, maxLevel: a.maxLevel, ...resolveSkillChoiceArt(a.id, undefined, still.value) }))
  return [activeCard, ...choices, ...ordinary].slice(0, 3)
})
function cast() { cooldown.value = activeSkill.value.specialCooldown }
</script>
<template>
  <main class="hero-skill-preview es2-system">
    <h1>英雄技能 · DEV Preview</h1>
    <p>使用正式遊戲元件。此頁不啟動戰鬥、雲端或存檔。</p>
    <div class="preview-toolbar">
      <label>英雄 <select data-preview-hero v-model="heroId" @change="cooldown = 0"><option v-for="id in heroes" :key="id" :value="id">{{ t(getHeroActiveDefinition(id).label) }}</option></select></label>
      <label><input type="checkbox" v-model="still" /> 靜態圖片</label>
      <button class="es2-secondary" data-preview-upgrade @click="open = true">開啟升級三選一</button>
      <button class="es2-secondary" @click="cooldown = 0">Q 就緒</button>
      <button class="es2-secondary" @click="cast">Q 冷卻</button>
    </div>
    <div class="preview-summary"><HeroActiveSummary :hero-id="heroId" /></div>
    <p>右下角為正式 Q 技能控制；可點擊或按 Q，冷卻狀態可手動重設。升級頁可點選任一技能或設定按鈕返回。</p>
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
