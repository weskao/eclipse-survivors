<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Engine } from '../game/engine'
import { UP, MAX_LEVEL } from '../game/constants'
import { eligibleEvolutions } from '../game/evolutions'
import { BASE_MONSTER_IDS, isFactionMonster, isNamedBoss } from '../game/monster-catalog'
import { ENEMY_DEFINITIONS } from '../game/content/enemies/definitions'
import { BOSS_DEFINITIONS } from '../game/content/bosses/definitions'
import { getLocale, t } from '../i18n'

const props = defineProps<{ engine: Engine }>()
type Lab = NonNullable<Engine['buildLab']>
type Target = Parameters<Lab['spawnTarget']>[0]
const group = ref<'targets' | 'skills'>('targets')
const rejected = ref(false)
const legacyNames = { slime: '異界史萊姆', bat: '幽暮蝙蝠', goblin: '荒野哥布林', golem: '遠古巨像', warlock: '深淵術士' }
const targets = BASE_MONSTER_IDS.filter((id): id is Target => id !== 'boss').map(id => ({
  id, label: isFactionMonster(id) ? ENEMY_DEFINITIONS[id].title : isNamedBoss(id) ? BOSS_DEFINITIONS[id].title : legacyNames[id],
}))
const skills = computed(() => {
  void props.engine.ui.hud
  const state = props.engine.state
  const hero = state.hero
  if (!hero) return []
  return [...UP.filter(up => (hero.skills[up.id] ?? 0) < MAX_LEVEL[up.id]), ...eligibleEvolutions(hero), ...props.engine.contentRegistry.eligible(state)]
})
// Read actual bounded telemetry only while this pause panel is mounted.
const metrics = computed(() => {
  void props.engine.ui.mode
  void props.engine.ui.hud
  const s = props.engine.state, telemetry = s.combatTelemetry
  const bodyContact = telemetry.bodyContactDamage
  const otherIncoming = Math.max(0, s.damageTaken - bodyContact)
  const perMinute = (hp: number) => s.time > 0 ? hp * 60 / s.time : 0
  return [
    { id:'time', label:'測試時間（秒）', value:s.time },
    { id:'damage', label:'造成傷害', value:s.damageDealt },
    { id:'dps', label:'平均每秒傷害', value:s.time > 0 ? s.damageDealt / s.time : 0 },
    { id:'kills', label:'魔物擊殺', value:s.kill },
    { id:'taken', label:'承受傷害', value:s.damageTaken },
    { id:'body-contact', label:'碰撞失血', value:bodyContact },
    { id:'other-incoming', label:'其他失血', value:otherIncoming },
    { id:'body-contact-per-minute', label:'每分鐘碰撞失血', value:perMinute(bodyContact) },
    { id:'other-incoming-per-minute', label:'每分鐘其他失血', value:perMinute(otherIncoming) },
    { id:'healing', label:'實際恢復生命', value:telemetry.healing },
    { id:'shield', label:'實際護盾吸收', value:telemetry.shieldAbsorbed },
    { id:'overkill', label:'溢出傷害', value:telemetry.overkill },
    { id:'casts', label:'主動技能施放', value:telemetry.specialCasts },
  ]
})
const numberFormat = computed(() => new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }))
// The real spawn/upgrade owners require play. A training selection resumes the
// existing simulation; failed actions return to the same pause surface.
function act(action: (lab: Lab) => boolean): void {
  const lab = props.engine.buildLab
  if (!lab || props.engine.ui.mode !== 'paused' || props.engine.ui.settingsOpen) return
  props.engine.togglePause(false)
  if (!action(lab)) {
    props.engine.togglePause(false)
    rejected.value = true
  }
}
function finish(): void { act(lab => { lab.finish(); return true }) }
</script>

<template>
  <section data-build-lab-controls :aria-label="t('訓練控制')" class="lab-controls">
    <h3>{{ t('訓練場（無獎勵）') }}</h3>
    <p>{{ t('選擇操作後將繼續戰鬥，不會獲得獎勵。') }}</p>
    <details class="lab-metrics" data-lab-metrics>
      <summary data-ui-sfx="inspect">{{ t('戰鬥測量') }}</summary>
      <dl class="lab-metric-grid">
        <div v-for="metric in metrics" :key="metric.id">
          <dt>{{ t(metric.label) }}</dt>
          <dd :data-lab-metric="metric.id" :data-value="metric.value">{{ numberFormat.format(metric.value) }}</dd>
        </div>
      </dl>
    </details>
    <div class="lab-grid" role="group" :aria-label="t('訓練控制')">
      <button type="button" class="es2-secondary" data-ui-sfx="tab" :aria-pressed="group === 'targets'" @click="group = 'targets'">{{ t('測試魔物') }}</button>
      <button type="button" class="es2-secondary" data-ui-sfx="tab" :aria-pressed="group === 'skills'" @click="group = 'skills'">{{ t('可用技能') }}</button>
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
.lab-metrics { min-width:0; border:1px solid #bc9e6844; border-radius:8px; padding:0 .6rem; }
.lab-metrics summary { min-height:44px; line-height:44px; cursor:pointer; overflow-wrap:anywhere; }
.lab-metric-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,7rem),1fr)); gap:.5rem; margin:0 0 .6rem; }
.lab-metric-grid div { min-width:0; }
.lab-metric-grid dt { font-size:.75rem; overflow-wrap:anywhere; }
.lab-metric-grid dd { margin:0; font-weight:600; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; }
</style>
