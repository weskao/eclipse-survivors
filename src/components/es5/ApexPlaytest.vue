<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue'
import App from '../../App.vue'
import Es2Select from '../es2/menu/Es2Select.vue'
import { createEngine, type Engine } from '../../game/engine'
import type { AudioSystem } from '../../game/audio/types'
import { es5UiIndex } from '../../game/audio/es5-interface'
import { BALANCE } from '../../game/config'
import { BOSS_DEFINITIONS, type BossId } from '../../game/content/bosses/definitions'
import { createApexHostChallenge, createApexSnapshot, type ApexHostRequest, type ApexLoadout } from '../../game/content/difficulty/apex'
import { HALL_GROUPS, HALL_TALENTS, hallTalent } from '../../game/content/meta/hall-talents'
import { RESEARCH } from '../../game/content/meta/catalog'
import { accountStorage } from '../../cloud/account-storage'
import { isEs5Edition } from '../../game/content/es5-edition'
import { readApexPersonalBest } from '../../meta/apex-records'
import { applyDocumentLocale, currentLocale, getLocale, LOCALE_OPTIONS, setLocale, t } from '../../i18n'

const props = defineProps<{ embedded?: boolean; audio?: AudioSystem }>()
const emit = defineEmits<{ exit: [] }>()
onMounted(applyDocumentLocale)

const active = shallowRef<Engine | null>(null)
const launchButton = ref<HTMLButtonElement | null>(null)
const kind = ref<'fair' | 'hero' | 'mythic' | 'daily'>('fair')
const bossId = ref<BossId>('abyss-monarch')
const mythicBosses = Object.values(BOSS_DEFINITIONS)
const hero = ref('knight')
const budgets = BALANCE.modes.apex.budgets
const budget = ref(budgets[0]!)
const group = ref('core')
const seed = 42 // Explicit candidate seed; not a public leaderboard ruleset.
const utcDay = () => new Date().toISOString().slice(0,10)
const date = ref(utcDay())
const empty = (): ApexLoadout => ({ ranks: {}, universal: [], signature: null, resonance: null })
const build = shallowRef<ApexLoadout>(empty())
const revision = ref(0)
const launchFailed = ref(false)
const dailyUpdated = ref(false)
const recordStorage = (() => {
  try {
    const storage = accountStorage(localStorage, 'guest', isEs5Edition() ? 'es5.edition.apex' : 'es5.stage09.apex')
    return {
      getItem: storage.getItem,
      setItem(key: string, value: string) {
        storage.setItem(key, value)
        // Also refresh the launcher if the player returned before the queue drained.
        revision.value++
      },
    }
  } catch { return undefined }
})()
const categories = [{ id: 'fair', label: '公平遠征' }, { id: 'hero', label: '固定英雄試煉' }, { id: 'mythic', label: '神話首領試煉' }, { id: 'daily', label: '每日試煉' }] as const
const heroes = HALL_GROUPS.filter(g => g.kind === 'hero')
const groups = computed(() => HALL_GROUPS.filter(g => g.kind !== 'hero' || g.id === hero.value))
const nodes = computed(() => group.value === 'core'
  ? RESEARCH.map(n => ({ id: n.id, label: t(n.title), maxRank: n.maxRank, attunable: false }))
  : HALL_TALENTS.filter(n => n.group === group.value).map(n => ({ id: n.id, label: getLocale() === 'en' ? n.nameEn : n.name, maxRank: n.maxRank, attunable: n.maxRank === 1 })))
const request = computed<ApexHostRequest>(() => kind.value === 'daily'
  ? { kind: 'daily', utcDate: date.value, buildVersion: __APP_VERSION__ }
  : kind.value === 'hero' ? { kind: 'hero', hero: hero.value, seed, buildVersion: __APP_VERSION__ }
  : kind.value === 'mythic' ? { kind: 'mythic', bossId: bossId.value, hero: hero.value, seed, buildVersion: __APP_VERSION__ }
  : { kind: 'fair', hero: hero.value, budget: budget.value, seed, buildVersion: __APP_VERSION__, loadout: build.value })
const challenge = computed(() => createApexHostChallenge(request.value))
const best = computed(() => { void revision.value; return challenge.value && recordStorage ? readApexPersonalBest(recordStorage, challenge.value) : null })
function resetBuild() { build.value = empty(); group.value = 'core'; launchFailed.value = false }
function chooseHero(id: string) { if (hero.value !== id) { hero.value = id; resetBuild() } }
function chooseBudget(value: number) { if (budget.value !== value) { budget.value = value; resetBuild() } }
function valid(next: ApexLoadout) { return !!createApexSnapshot(hero.value, budget.value, next) }
function rankCandidate(id: string, delta: number): ApexLoadout {
  const rank = (build.value.ranks[id] ?? 0) + delta
  const ranks = { ...build.value.ranks, [id]: rank }
  if (rank !== 0) return { ...build.value, ranks }
  return { ranks, universal: build.value.universal.filter(x => x !== id), signature: build.value.signature === id ? null : build.value.signature, resonance: build.value.resonance === id ? null : build.value.resonance }
}
function rankChange(id: string, delta: number) {
  const next = rankCandidate(id, delta)
  if (valid(next)) build.value = next
}
function attuned(id: string) { return build.value.universal.includes(id) || build.value.signature === id || build.value.resonance === id }
function attunementCandidate(id: string): ApexLoadout {
  const node = hallTalent(id)
  const kind = HALL_GROUPS.find(g => g.id === node?.group)?.kind
  if (kind === 'discipline') return { ...build.value, universal: attuned(id) ? build.value.universal.filter(x => x !== id) : [...build.value.universal, id] }
  if (kind === 'hero') return { ...build.value, signature: attuned(id) ? null : id }
  return { ...build.value, resonance: attuned(id) ? null : id }
}
function toggleAttune(id: string) { const next = attunementCandidate(id); if (valid(next)) build.value = next }
async function launch() {
  if (active.value || !challenge.value) return
  launchFailed.value = false
  const today = utcDay()
  if (kind.value === 'daily' && today !== date.value) {
    date.value = today
    dailyUpdated.value = true
    props.audio?.playSfx('es5-ui', es5UiIndex('inspect'))
    return
  }
  dailyUpdated.value = false
  try {
    const engine = createEngine({ apex: { ...request.value, recordStorage }, ...(props.audio ? { audio: props.audio, hostOwnsAudio: true } : {}) })
    active.value = engine
    await nextTick()
    engine.start()
    if (engine.ui.mode !== 'play') throw Error('Apex start rejected')
  } catch { active.value = null; launchFailed.value = true; props.audio?.playSfx('es5-ui', es5UiIndex('deny')) }
}
watch(kind, () => { dailyUpdated.value = false })
watch(() => active.value?.ui.mode, async (mode, previous) => {
  if (mode === 'menu' && previous !== undefined && previous !== 'menu') {
    active.value = null; revision.value++; date.value = utcDay()
    // The launcher is remounted after the battle view removes its focused control.
    await nextTick()
    launchButton.value?.focus()
  }
})
</script>

<template>
  <App v-if="active" :engine="active" />
  <main v-else class="es5-apex-launcher" data-es5-apex-launcher data-es5-ui-config>
    <section class="es5-apex-panel">
      <header><small>ES5 · APEX</small><h1>{{ t('巔峰試煉') }}</h1><p>{{ t('獨立試煉 · 不發放永久獎勵') }}</p></header>
      <button v-if="props.embedded" type="button" class="es2-secondary" data-es5-apex-return data-ui-sfx="managed" @click="emit('exit')">{{ t('返回 ES5 模式選單') }}</button>
      <Es2Select id="es5-apex-language" :label="t('介面語言')" :model-value="currentLocale"
        :options="LOCALE_OPTIONS" es5-apex-audio @update:model-value="setLocale" />
      <div class="apex-buttons" role="group" :aria-label="t('選擇遠征試煉')">
        <button v-for="option in categories" :key="option.id" type="button" data-ui-sfx="tab" :data-apex-kind="option.id" :aria-pressed="kind === option.id" @click="kind = option.id">{{ t(option.label) }}</button>
      </div>
      <template v-if="kind !== 'daily'">
        <h2>{{ t('選擇英雄') }}</h2>
        <div class="apex-buttons" role="group" :aria-label="t('選擇英雄')">
          <button v-for="item in heroes" :key="item.id" type="button" data-ui-sfx="tab" :data-apex-hero="item.id" :aria-pressed="hero === item.id" @click="chooseHero(item.id)">{{ getLocale() === 'en' ? item.nameEn : item.name }}</button>
        </div>
      </template>
      <template v-if="kind === 'mythic'">
        <h2>{{ t('選擇神話首領') }}</h2>
        <div class="apex-buttons" role="group" :aria-label="t('選擇神話首領')">
          <button v-for="boss in mythicBosses" :key="boss.id" type="button" data-ui-sfx="tab" :data-apex-boss="boss.id" :aria-pressed="bossId === boss.id" @click="bossId = boss.id">{{ t(boss.title) }}</button>
        </div>
        <p>{{ t('固定配裝 · 直接對戰 · 三階段 · {seconds} 秒內擊敗首領', { seconds: BALANCE.bosses.mythicTrial.timeLimitSeconds }) }}</p>
      </template>
      <template v-if="kind === 'fair'">
        <h2>{{ t('虛擬配裝預算') }}</h2>
        <div class="apex-buttons" role="group" :aria-label="t('虛擬配裝預算')"><button v-for="value in budgets" :key="value" type="button" data-ui-sfx="tab" :data-apex-budget="value" :aria-pressed="budget === value" @click="chooseBudget(value)">{{ value }}</button></div>
        <p>{{ t('更換英雄或預算會重置配裝') }}</p>
        <p role="status">{{ challenge?.snapshot.spent ?? 0 }} / {{ budget }}</p>
        <div class="apex-buttons" role="group" :aria-label="t('技能分類')">
          <button type="button" data-ui-sfx="tab" :aria-pressed="group === 'core'" @click="group = 'core'">{{ t('核心研究') }}</button>
          <button v-for="item in groups" :key="item.id" type="button" data-ui-sfx="tab" :aria-pressed="group === item.id" @click="group = item.id">{{ getLocale() === 'en' ? item.nameEn : item.name }}</button>
        </div>
        <div v-for="node in nodes" :key="node.id" class="apex-rank">
          <span>{{ node.label }}</span>
          <button type="button" data-ui-sfx="change" :aria-label="t('降低{name}等級', { name: node.label })" :disabled="!valid(rankCandidate(node.id,-1))" @click="rankChange(node.id,-1)">−</button>
          <strong :data-apex-rank="node.id">{{ build.ranks[node.id] ?? 0 }}</strong>
          <button type="button" :data-apex-add="node.id" data-ui-sfx="change" :aria-label="t('提升{name}等級', { name: node.label })" :disabled="!valid(rankCandidate(node.id,1))" @click="rankChange(node.id,1)">+</button>
          <button v-if="node.attunable" type="button" data-ui-sfx="change" :aria-label="t('調和{name}', { name: node.label })" :aria-pressed="attuned(node.id)" :disabled="!valid(attunementCandidate(node.id))" @click="toggleAttune(node.id)">{{ t('調和') }}</button>
        </div>
      </template>
      <div v-if="challenge" class="apex-details" data-apex-rules>
        <strong>{{ challenge.ruleset }}</strong><span>{{ t('種子 {seed} · v{version}', { seed: challenge.seed, version: challenge.buildVersion }) }}</span>
        <span>{{ heroes.find(h => h.id === challenge?.snapshot.hero)?.[getLocale() === 'en' ? 'nameEn' : 'name'] }} · {{ challenge.snapshot.spent }}/{{ challenge.snapshot.budget }}</span>
        <template v-if="kind === 'daily'">
          <span>{{ date }} UTC</span>
          <span class="apex-daily-notice" role="status">{{ dailyUpdated ? t('每日試煉已更新。請確認新規則後再開始。') : '' }}</span>
        </template>
        <span>{{ t('個人最佳紀錄') }}: {{ best ? (kind === 'mythic' ? t(best.victory ? '最快通關 {seconds} 秒' : '最長生存 {seconds} 秒', { seconds: best.seconds }) : t('擊敗 {kills} · 存活 {seconds} 秒', { kills: best.kills, seconds: best.seconds })) : '—' }}</span>
      </div>
      <p v-if="launchFailed" role="alert">{{ t('無法啟動試煉') }}</p>
      <button ref="launchButton" class="apex-launch" data-apex-launch data-ui-sfx="managed" type="button" :disabled="!challenge" @click="launch">{{ t('踏入幽暮之門') }}</button>
    </section>
  </main>
</template>

<style scoped>
.es5-apex-launcher{position:fixed;inset:0;overflow:auto;overscroll-behavior:contain;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(24px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));background:radial-gradient(ellipse at top,#26354a,#0a121d 70%);color:#f7f0e1;font-family:var(--es2-font-numeric),system-ui,sans-serif}
.es5-apex-panel{display:grid;gap:14px;max-width:780px;margin:auto;padding:clamp(12px,3vw,28px);border:1px solid #cbb58a57;border-radius:16px;background:#101a29}
header small,h1,h2{color:#e5c48e}h1,h2,p{margin:0;overflow-wrap:anywhere}h1{font-size:1.75rem}h2{font-size:1.1rem}p{color:#afbdc9;font-size:.9rem}
.apex-buttons{display:flex;gap:8px;flex-wrap:wrap}.apex-buttons button{flex:1 1 110px}
button{min-height:44px;min-width:44px;background:#18283a;border:1px solid #cbb58a57;border-radius:8px;color:inherit;font:inherit;padding:7px 10px;cursor:pointer;overflow-wrap:anywhere}button[aria-pressed="true"]{border-color:#e5c48e;color:#e5c48e;box-shadow:inset 0 0 0 1px #e5c48e}button:focus-visible{outline:2px solid #e5c48e;outline-offset:2px}button:disabled{opacity:.55;cursor:not-allowed}
.apex-rank {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(2ch, max-content) auto;
  align-items: center;
  gap: 8px;
  padding: 6px;
  border-bottom: 1px solid #cbb58a35;
}
.apex-rank > span { overflow-wrap: anywhere; }
.apex-rank strong { text-align: center; font-variant-numeric: tabular-nums; }
.apex-rank button[aria-pressed] { grid-column: 1 / -1; justify-self: end; }
.apex-details{display:grid;gap:5px;border:1px solid #cbb58a57;padding:12px;border-radius:10px;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.apex-daily-notice:empty{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.apex-launch{background:#e5c48e;color:#101a29;font-weight:800}
</style>
