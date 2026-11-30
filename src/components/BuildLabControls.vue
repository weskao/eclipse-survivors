<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Engine } from '../game/engine'
import { UP, MAX_LEVEL } from '../game/constants'
import { eligibleEvolutions } from '../game/evolutions'
import { MONSTER_IDS, isFactionMonster, isNamedBoss } from '../game/monster-catalog'
import { ENEMY_DEFINITIONS } from '../game/content/enemies/definitions'
import { BOSS_DEFINITIONS } from '../game/content/bosses/definitions'
import { t } from '../i18n'

const props = defineProps<{ engine: Engine }>()
type Lab = NonNullable<Engine['buildLab']>
type Target = Parameters<Lab['spawnTarget']>[0]
const group = ref<'targets' | 'skills'>('targets')
const rejected = ref(false)
const legacyNames = { slime: '異界史萊姆', bat: '幽暮蝙蝠', goblin: '荒野哥布林', golem: 'Golem', warlock: '深淵術士' }
const targets = MONSTER_IDS.filter((id): id is Target => id !== 'boss').map(id => ({
  id, label: isFactionMonster(id) ? ENEMY_DEFINITIONS[id].title : isNamedBoss(id) ? BOSS_DEFINITIONS[id].title : legacyNames[id],
}))
const skills = computed(() => {
  void props.engine.ui.hud
  const state = props.engine.state
  const hero = state.hero
  if (!hero) return []
  return [...UP.filter(up => (hero.skills[up.id] ?? 0) < MAX_LEVEL[up.id]), ...eligibleEvolutions(hero), ...props.engine.contentRegistry.eligible(state)]
})
// The real spawn/upgrade owners require play. A training selection resumes the
// existing simulation; failed actions return to the same pause surface.
function act(action: (lab: Lab) => boolean): void {
  const lab = props.engine.buildLab
  if (!lab || props.engine.ui.mode !== 'paused' || props.engine.ui.settingsOpen) return
  props.engine.togglePause()
  if (!action(lab)) {
    props.engine.togglePause()
    rejected.value = true
  }
}
function finish(): void { act(lab => { lab.finish(); return true }) }
</script>

<template>
  <section data-build-lab-controls :aria-label="t('訓練控制')" class="lab-controls">
    <h3>{{ t('訓練場（無獎勵）') }}</h3>
    <p>{{ t('選擇操作後將繼續戰鬥，不會獲得獎勵。') }}</p>
    <div class="lab-grid" role="group" :aria-label="t('訓練控制')">
      <button type="button" class="es2-secondary" :aria-pressed="group === 'targets'" @click="group = 'targets'">{{ t('測試魔物') }}</button>
      <button type="button" class="es2-secondary" :aria-pressed="group === 'skills'" @click="group = 'skills'">{{ t('可用技能') }}</button>
    </div>
    <div v-if="group === 'targets'" class="lab-grid" role="group" :aria-label="t('測試魔物')">
      <button v-for="target in targets" :key="target.id" type="button" class="es2-secondary" data-ui-sfx="managed" :data-lab-target="target.id" @click="act(lab => lab.spawnTarget(target.id))">{{ t(target.label) }}</button>
    </div>
    <div v-else class="lab-grid" role="group" :aria-label="t('可用技能')">
      <button v-for="skill in skills" :key="skill.id" type="button" class="es2-secondary" data-ui-sfx="managed" :data-lab-skill="skill.id" @click="act(lab => lab.upgrade(skill.id))">{{ t(skill.title) }}</button>
    </div>
    <p v-if="rejected" role="status">{{ t('操作未成功，請調整目標或配置。') }}</p>
    <div class="lab-grid">
      <button type="button" class="es2-secondary" data-lab-reset data-ui-sfx="managed" @click="act(lab => lab.reset())">{{ t('重置訓練') }}</button>
      <button type="button" class="es2-secondary" data-lab-finish data-ui-sfx="managed" @click="finish">{{ t('結束訓練') }}</button>
    </div>
  </section>
</template>

<style scoped>
.lab-controls { display: grid; gap: .65rem; text-align: start; }
.lab-controls p { margin: 0; overflow-wrap: anywhere; }
.lab-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%, 8rem),1fr)); gap: .5rem; }
.lab-grid button { min-height: 44px; white-space: normal; overflow-wrap: anywhere; }
.lab-grid button[aria-pressed="true"] { border-color: #eac88a; color: #fff0cc; }
</style>
