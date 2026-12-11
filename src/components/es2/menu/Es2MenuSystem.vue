<script setup lang="ts">
import { t } from '../../../i18n'
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { tallyStillKey } from '../../shared/number-tally'
import { resolveSkillChoiceArt } from '../../../game/ui-art'
import { upgradeStatPreview } from '../../../game/upgrade-preview'
import { relicArtUrl } from '../../../game/relic-art'
import { RELIC_BY_ID, type RelicId, type RelicSummary } from '../../../game/content/relics/catalog'
import type { ResultSkill } from '../../../game/store'
import type { AbilityId, HeroId, JobId, UpgradeDef } from '../../../game/types'
import { DEFAULT_ACCESSIBILITY_PREFERENCES, updateAccessibilityPreferences, type AccessibilityPreferences } from '../../../game/content/accessibility/preferences'
import { emptyProfile } from '../../../meta/profile'
import type { MetaState } from '../../../game/content/meta/state'
import type { Profile, PermanentUpgrade, CosmeticId, RunModeId, RunRewards, RunStats } from '../../../meta/types'
import '../../../styles/es2/menu.css'
import '../../../styles/es2/skill-polish.css'
import Es2MainMenu from './Es2MainMenu.vue'
import Es2Archive from './Es2Archive.vue'
import Es2ChoiceDialog from './Es2ChoiceDialog.vue'
import Es2Result from './Es2Result.vue'
import Es2Settings from './Es2Settings.vue'
import Es2Message from './Es2Message.vue'
import Es2Loading from './Es2Loading.vue'
import { abilityChoiceId } from './model'
import type { MenuChoice, MenuView, RelicEntry } from './model'
import type { DifficultyId } from '../../../game/content/difficulty/run-config'

const props = withDefaults(defineProps<{
  screen: 'menu' | 'level' | 'result' | 'hidden'
  choice: JobId; heroId?: HeroId; runMode: RunModeId; version: string; previewDifficulty?: DifficultyId; difficultyUnlocks?: readonly DifficultyId[]; masteryPreview?: import('../../../game/store').UiState['masteryPreview']
  profile?: Profile; metaState?: MetaState | null; metaStatus?: 'ready' | 'blocked' | null
  upgrades?: readonly UpgradeDef[]
  ending?: string; summary?: string; runResult?: RunStats | null; rewards?: RunRewards | null
  resultSkills?: readonly ResultSkill[]
  resultRelics?: readonly RelicSummary[]
  settingsOpen?: boolean; upgradeEffect?: 'soft' | 'still'; cameraShake?: boolean; heroHpBar?: boolean; heroXpBar?: boolean
  audioUnlocked?: boolean; musicOn?: boolean; sfxOn?: boolean
  musicVolume?: number; sfxVolume?: number
  accessibilityPreferences?: AccessibilityPreferences
  temporaryLocale?: boolean | 'chapter'
  training?: boolean
  fixedCampaign?: { label: string; english: string; boss: string }
  specialChoice?: { kind: 'evolution' | 'treasure'; chestId?:number; rerolls?:number; tier?: import('../../../game/types').TreasureTier; items: readonly MenuChoice[] } | null
  relics?: readonly RelicEntry[]
  notification?: { title: string; message: string } | null
  loading?: { message?: string; hero?: JobId; progress?: number } | null
}>(), {
  upgrades: () => [], ending: '', summary: '', settingsOpen: false,
  upgradeEffect: 'soft', cameraShake: false, heroHpBar: true, heroXpBar: true, audioUnlocked: true,
  musicOn: true, sfxOn: true, musicVolume: 100, sfxVolume: 100,
})
const emit = defineEmits<{
  select: [job: JobId]; selectHero: [hero: HeroId]; mode: [mode: RunModeId]; start: []; choose: [id: AbilityId]
  difficulty: [difficulty: DifficultyId]
  specialChoose: [id: string]; specialCancel: []; reroll: [chestId:number, expectedRerolls:number]
  purchase: [upgrade: PermanentUpgrade]; cosmetic: [hero: JobId, skin: CosmeticId]
  research: [id: string]; equipment: [id: string]; bonus: [id: string]
  talent: [id:string,rank:number]; attune: [universal:string[],signature:string|null,resonance:string|null]
  enableAudio: []; reset: []; again: []; home: []; settings: []; closeSettings: []
  upgradeEffect: [effect: 'soft' | 'still']; cameraShake: [enabled: boolean]; heroHpBar: [enabled: boolean]; heroXpBar: [enabled: boolean]
  musicVolume: [value: number]; sfxVolume: [value: number]
  toggleMusic: []; toggleSfx: []; dismissNotification: []
  accessibility: [next: AccessibilityPreferences]
}>()
const systemMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined
const systemReducedMotion = ref(!!systemMotion?.matches)
function syncSystemMotion(event: MediaQueryListEvent): void { systemReducedMotion.value = event.matches }
onMounted(() => systemMotion?.addEventListener?.('change', syncSystemMotion))
onBeforeUnmount(() => systemMotion?.removeEventListener?.('change', syncSystemMotion))
const stillPresentation = computed(() => props.upgradeEffect === 'still' ||
  !!props.accessibilityPreferences?.reducedFlashing ||
  props.accessibilityPreferences?.reducedMotion === 'on' ||
  ((props.accessibilityPreferences?.reducedMotion ?? 'system') === 'system' && systemReducedMotion.value))
provide(tallyStillKey,stillPresentation)
function skipRewardReveal(skip: boolean): void {
  emit('accessibility', updateAccessibilityPreferences(props.accessibilityPreferences ?? DEFAULT_ACCESSIBILITY_PREFERENCES, { skipRewardReveal: skip }))
}
const fallbackProfile = emptyProfile()
const currentProfile = computed(() => props.profile ?? fallbackProfile)
const archive = ref<MenuView>('main')
const resetOpen = ref(false)
watch(() => props.screen, screen => { if (screen !== 'menu') { archive.value = 'main'; resetOpen.value = false } })
const archiveActive = computed(() => props.screen === 'menu' && archive.value !== 'main' && !props.loading)
const levelActive = computed(() => props.screen === 'level' && !props.specialChoice && !props.settingsOpen && !props.notification && !props.loading)
const specialActive = computed(() => !!props.specialChoice && !props.settingsOpen && !props.notification && !props.loading)
const levelCards = computed<MenuChoice[]>(() => props.upgrades.map(upgrade => ({
  id: upgrade.id, title: upgrade.title, description: upgrade.desc, icon: upgrade.icon,
  ...resolveSkillChoiceArt(upgrade.id, upgrade.iconSrc, stillPresentation.value),
  rarity: upgrade.rarity, level: upgrade.level, maxLevel: upgrade.maxLevel,
  requirements: upgrade.requirements, evolution: upgrade.isEvolution,
  statChanges: upgradeStatPreview(upgrade.id, upgrade.level, upgrade.maxLevel),
})))
const specialCards = computed(() => {
  const offer = props.specialChoice
  if (!offer) return offer
  if (offer.kind === 'evolution') return { ...offer, items: offer.items.map(item => ({
    ...item,
    ...resolveSkillChoiceArt(item.id as AbilityId, item.imageSrc, stillPresentation.value),
    statChanges: item.statChanges ?? upgradeStatPreview(item.id, item.level ?? 0, item.maxLevel ?? 1),
  })) }
  return { ...offer, items: offer.items.map(item => ({
    ...item,
    cursed: RELIC_BY_ID.get(item.id as RelicId)?.cursed,
    imageSrc: relicArtUrl(item.id, item.rarity, item.cursed),
  })) }
})
function chooseUpgrade(id: string): void {
  const valid = abilityChoiceId(id, props.upgrades)
  if (valid !== null) emit('choose', valid)
}
function navigate(view: MenuView): void { archive.value = view }
function confirmReset(): void { resetOpen.value = false; emit('reset') }
</script>
<template>
  <div class="es2-system" :class="{ 'es2-system-still': stillPresentation }">
    <Es2MainMenu v-if="screen === 'menu' && !loading" :choice="choice" :hero-id="heroId" :run-mode="runMode" :version="version"
      :profile="currentProfile" :needs-audio-unlock="musicOn && !audioUnlocked" :archive-view="archive" :preview-difficulty="previewDifficulty" :difficulty-unlocks="difficultyUnlocks" :mastery-preview="masteryPreview" :fixed-campaign="fixedCampaign"
      @select="emit('select', $event)" @select-hero="emit('selectHero', $event)" @mode="emit('mode', $event)" @difficulty="emit('difficulty', $event)" @start="emit('start')"
      @navigate="navigate" @settings="emit('settings')" @enable-audio="emit('enableAudio')">
      <template #account><slot name="account" /></template>
      <template v-if="$slots['hero-action']" #hero-action><slot name="hero-action" /></template>
      <template v-if="$slots['preview-return']" #preview-return><slot name="preview-return" /></template>
      <template v-if="$slots.trial" #trial><slot name="trial" /></template>
      <template #archive>
        <Es2Archive v-if="archiveActive" :key="archive" :view="archive === 'main' ? 'progression' : archive" :profile="currentProfile"
          :hero="choice" :hero-id="heroId" :relics="relics" :meta-state="metaState" :meta-status="metaStatus" :training="training" :still="stillPresentation"
          @purchase="emit('purchase', $event)" @cosmetic="(hero, skin) => emit('cosmetic', hero, skin)"
          @research="emit('research', $event)" @talent="(id,rank)=>emit('talent',id,rank)" @attune="(u,s,r)=>emit('attune',u,s,r)" @equipment="emit('equipment', $event)"
          @bonus="emit('bonus', $event)" @reset="training ? emit('reset') : resetOpen = true" />
      </template>
    </Es2MainMenu>
    <Es2ChoiceDialog :active="levelActive" kind="level" :items="levelCards" :still="stillPresentation" :skip-reveal="accessibilityPreferences?.skipRewardReveal"
      @choose="chooseUpgrade" @settings="emit('settings')" @skip-reveal="skipRewardReveal" />
    <Es2ChoiceDialog v-if="specialCards" :active="specialActive" :kind="specialCards.kind" :tier="specialCards.tier" :items="specialCards.items"
      :still="stillPresentation" :skip-reveal="accessibilityPreferences?.skipRewardReveal" @skip-reveal="skipRewardReveal" :chest-id="specialCards.chestId" :rerolls="specialCards.rerolls" @reroll="(id,count)=>emit('reroll',id,count)" @choose="emit('specialChoose', $event)" @cancel="emit('specialCancel')" />
    <Es2Result :active="screen === 'result' && !settingsOpen && !notification && !loading" :ending="ending"
      :summary="summary" :result="runResult" :skills="resultSkills" :relics="resultRelics" :rewards="rewards" :still="stillPresentation" @again="emit('again')" @home="emit('home')">
      <template #cloud><slot name="result-cloud" /></template>
      <template v-if="$slots['preview-return']" #preview-return><slot name="preview-return" /></template>
    </Es2Result>
    <Es2Message :active="resetOpen && !settingsOpen" kind="confirmation" :title="t('重置所有遠征紀錄？')"
      :message="t('成就、餘燼、戰績、造型及永久升級將全部刪除。')" :confirm-label="t('永久刪除')" destructive
      @confirm="confirmReset" @cancel="resetOpen = false" />
    <Es2Message :active="!!notification && !settingsOpen" kind="notification"
      :title="t(notification?.title ?? '')" :message="t(notification?.message ?? '')"
      @confirm="emit('dismissNotification')" @cancel="emit('dismissNotification')" />
    <Es2Settings :temporary-locale="temporaryLocale" :active="settingsOpen && !loading" :upgrade-effect="upgradeEffect" :camera-shake="cameraShake"
      :hero-hp-bar="heroHpBar" :hero-xp-bar="heroXpBar"
      :music-on="musicOn" :sfx-on="sfxOn" :music-volume="musicVolume" :sfx-volume="sfxVolume"
      :accessibility-preferences="accessibilityPreferences"
      @close="emit('closeSettings')" @upgrade-effect="emit('upgradeEffect', $event)"
      @camera-shake="emit('cameraShake', $event)" @hero-hp-bar="emit('heroHpBar', $event)" @hero-xp-bar="emit('heroXpBar', $event)" @toggle-music="emit('toggleMusic')" @toggle-sfx="emit('toggleSfx')"
      @music-volume="emit('musicVolume', $event)" @sfx-volume="emit('sfxVolume', $event)"
      @accessibility="emit('accessibility', $event)" />
    <Es2Loading :active="!!loading" :message="t(loading?.message)" :hero="loading?.hero" :progress="loading?.progress" />
  </div>
</template>
