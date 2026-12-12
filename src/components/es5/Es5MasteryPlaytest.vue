<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { BALANCE } from '../../game/config'
import { BOSS_DEFINITIONS, type BossId } from '../../game/content/bosses/definitions'
import { resolveMasteryScreening, type MasteryDifficultyId } from '../../game/content/difficulty/run-config'
import { currentLocale, t } from '../../i18n'
type Selection = { difficulty: MasteryDifficultyId; bossId: BossId; oaths: readonly string[] }
const emit = defineEmits<{ start: [selection: Selection]; exit: [] }>()
const heading = useTemplateRef<HTMLElement>('heading')
onMounted(() => heading.value?.focus())
const en = computed(() => currentLocale.value === 'en')
const tiers = ['d3', 'd4', 'd5'] as const
const bosses = Object.values(BOSS_DEFINITIONS)
const difficulty = ref<MasteryDifficultyId>('d3')
const boss = ref<BossId>('frost-sovereign')
const oaths = ref<string[]>([])
const options: readonly (readonly [string, string, string])[] = [
  ['furious-legion', '狂怒軍團', 'Furious Legion'], ['iron-legion', '鐵甲軍團', 'Iron Legion'],
  ['night-hunt', '暗夜狩獵', 'Night Hunt'], ['blood-moon-horde', '血月獸群', 'Blood Moon Horde'],
  ['barren-land', '荒蕪之地', 'Barren Land'], ['broken-pact', '破碎契約', 'Broken Pact'],
  ['soul-sanctum', '靈魂聖域', 'Soul Sanctum'], ['eternal-hunter', '永恆獵手', 'Eternal Hunter'],
  ['awakened-kings', '覺醒王者', 'Awakened Kings'], ['eclipse-corruption', '星蝕腐化', 'Eclipse Corruption'],
  ['chaos-gate', '混沌之門', 'Chaos Gate'], ['final-trial', '最終試煉', 'Final Trial'],
]
const resolved = computed(() => resolveMasteryScreening(difficulty.value, boss.value, oaths.value))
function chooseDifficulty(tier: MasteryDifficultyId) {
  if (difficulty.value === tier) return
  difficulty.value = tier
  if (!resolveMasteryScreening(tier, boss.value)) boss.value = bosses.find(item => resolveMasteryScreening(tier, item.id))?.id ?? 'abyss-monarch'
  oaths.value = []
}
function chooseBoss(id: BossId) {
  if (!resolveMasteryScreening(difficulty.value, id) || id === boss.value) return
  boss.value = id
  oaths.value = []
}
function nextOaths(id: string) {
  if (!oaths.value.includes(id)) return [...oaths.value, id]
  return oaths.value.filter(oath => oath !== id && (id !== 'awakened-kings' || oath !== 'final-trial'))
}
function allowed(id: string) { return resolveMasteryScreening(difficulty.value, boss.value, nextOaths(id)) !== null }
function toggle(id: string) { if (allowed(id)) oaths.value = nextOaths(id) }
function launch() {
  if (resolved.value) emit('start', { difficulty: difficulty.value, bossId: boss.value, oaths: Object.freeze([...oaths.value]) })
}
</script>

<template>
  <main class="es5-mastery-select" data-es5-mastery-selector data-es5-ui-config>
    <section>
      <button type="button" class="es2-secondary" data-es5-mastery-return data-ui-sfx="managed" @click="emit('exit')">{{ en ? 'Back to ES5 modes' : '返回 ES5 模式選單' }}</button>
      <h1 ref="heading" tabindex="-1">{{ en ? 'Mastery Bosses' : '首領精通' }}</h1>
      <p>{{ en ? 'Standard expedition. No permanent rewards. Changing tier or boss clears selected oaths.' : '固定標準遠征，不發放永久獎勵。切換難度或首領會清除已選誓約。' }}</p>
      <fieldset><legend>{{ en ? 'Tier' : '難度' }}</legend>
        <button v-for="tier in tiers" :key="tier" type="button" data-ui-sfx="tab" :data-es5-mastery-tier="tier" :aria-pressed="difficulty === tier" @click="chooseDifficulty(tier)">{{ tier.toUpperCase() }}</button>
      </fieldset>
      <fieldset><legend>{{ en ? 'Boss' : '首領' }}</legend>
        <button v-for="item in bosses" :key="item.id" type="button" data-ui-sfx="tab" :data-es5-mastery-boss="item.id" :disabled="!resolveMasteryScreening(difficulty,item.id)" :aria-pressed="boss === item.id" @click="chooseBoss(item.id)">{{ t(item.title) }}</button>
      </fieldset>
      <fieldset><legend>{{ en ? 'Oaths' : '誓約' }}</legend>
        <button v-for="[id,zh,label] in options" :key="id" type="button" data-ui-sfx="change" :data-es5-mastery-oath="id" :disabled="!allowed(id)" :aria-pressed="oaths.includes(id)" @click="toggle(id)">{{ en ? label : zh }}</button>
      </fieldset>
      <p role="status">{{ en ? 'Oath point cap:' : '誓約點數上限：' }} {{ BALANCE.difficulties.oathPointCap }}. {{ en ? 'Unavailable choices have unmet requirements or exceed the cap.' : '無法選取表示未符合條件，或超出點數上限。' }}</p>
      <button type="button" class="es2-primary" data-es5-mastery-launch data-ui-sfx="managed" :disabled="!resolved" @click="launch">{{ en ? 'Continue to expedition' : '前往遠征' }}</button>
    </section>
  </main>
</template>

<style scoped>
.es5-mastery-select{min-height:100dvh;max-width:46rem;margin:auto;padding:max(1rem,env(safe-area-inset-top)) 1rem;color:#f6e6bf;box-sizing:border-box}
section{display:grid;gap:1rem;border:1px solid #cbb58a57;border-radius:16px;background:#101a29;padding:clamp(12px,3vw,28px)}
h1,p{margin:0}
fieldset{display:flex;flex-wrap:wrap;gap:.55rem;min-width:0;border:1px solid #cbb58a57;border-radius:8px;padding:.6rem}
button{min-height:44px}
fieldset>button{border:1px solid #cbb58a80;border-radius:6px;color:inherit;background:#1d2633;padding:.35rem .65rem;min-width:42px}
button[aria-pressed=true]{border-color:#ffe4ab;background:#574731}
button:disabled{opacity:.52}
</style>
