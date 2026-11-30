<script setup lang="ts">
import { computed, ref } from 'vue'
import Es2Result from '../../../src/components/es2/menu/Es2Result.vue'
import type { RunRewards, RunStats } from '../../../src/meta/types'
import type { ResultSkill } from '../../../src/game/store'
import { UP } from '../../../src/game/constants'
const skills: ResultSkill[] = UP.slice(0, 11).map(def => ({ id: def.id, icon: def.icon, title: def.title, description: def.desc,
  rarity: def.rarity, level: Math.min(3,def.maxLevel), maxLevel: def.maxLevel, cooldown: 0, cooldownPct: 0, evolved: false }))

const victory=ref(true)
const sequence=ref(0)
const still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const result=computed<RunStats>(()=>({
  id:'qa-result-'+sequence.value, mode:'quick', hero:'knight', victory:victory.value,
  seconds:150, kills:2458, level:32, damageDealt:1834502, damageTaken:400,
  remainingHp:victory.value?50:0, bossDefeated:victory.value, enemies:{}, abilities:[],
  xpEarned:1200, firstUpgradeSeconds:8.2, bestKillStreak:500, bestMultiKill:20,
}))
const rewards:RunRewards={embers:1850,newAchievements:['first-blood'],newCosmetics:[],recordStats:['time','kills']}
function replay(){sequence.value++}
function switchOutcome(){victory.value=!victory.value;replay()}
</script>
<template>
  <Es2Result :key="sequence" active :ending="victory?'🏆 遠征勝利！':'💀 冒險結束'" summary=""
    :result="result" :skills="skills" :rewards="rewards" :still="still">
    <template #actions>
      <button type="button" class="es2-primary" data-result-preview-replay @click="replay">↻ 重新播放</button>
      <button type="button" class="es2-secondary" data-result-preview-outcome @click="switchOutcome">{{ victory?'💀 切換失敗':'🏆 切換勝利' }}</button>
    </template>
  </Es2Result>
</template>
