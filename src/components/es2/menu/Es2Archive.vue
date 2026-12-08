<script setup lang="ts">
import { t } from '../../../i18n'
import { computed } from 'vue'
import { ART_URLS } from '../../../game/art'
import { resolveHeroActiveArt, skillImageSrc } from '../../../game/ui-art'
import { getHeroActiveDefinition } from '../../../game/content/heroes/classic-active'
import { RELICS, RELIC_RARITY_LABELS } from '../../../game/content/relics/catalog'
import { relicArtUrl } from '../../../game/relic-art'
import { archiveMotionUrl } from './archive-motion-art'
import { vImageShimmer } from '../../shared/image-shimmer'
import { ACHIEVEMENTS } from '../../../meta/achievements'
import { COSMETICS, cosmeticStyle } from '../../../meta/cosmetics'
import { ACHIEVEMENTS as META_ACHIEVEMENTS } from '../../../game/content/meta/catalog'
import { HERO_DEFINITIONS, isSpecializationId } from '../../../game/content/heroes'
import HeroPortrait from '../hero-roster/HeroPortrait.vue'
import HeroActiveSummary from '../hero-roster/HeroActiveSummary.vue'
import { ACTIVE_HERO_IDS } from '../hero-roster/active-presentation'
import { WORLD_ART } from '../../../game/render/es2/production-world'
import { encyclopedia } from '../../../meta/compendium'
import type { Profile, PermanentUpgrade, CosmeticId } from '../../../meta/types'
import type { HeroId, JobId } from '../../../game/types'
import { isChapterBoss, isEnemyMonster, isEvolvedMonster, isFactionMonster, isNamedBoss } from '../../../game/monster-catalog'
import ProgressionPanel from '../progression/ProgressionPanel.vue'
import { createMetaState, type MetaState } from '../../../game/content/meta/state'
import type { MenuView, RelicEntry } from './model'
import HallGrowthBoard from '../progression/HallGrowthBoard.vue'
import { legacyHallNodes } from '../progression/hall-model'
import Es2CardDetails from './Es2CardDetails.vue'
import Es2ArchiveCard from './Es2ArchiveCard.vue'
import Es5ChapterBossPortrait from './Es5ChapterBossPortrait.vue'
import Es2MonsterPortrait from './Es2MonsterPortrait.vue'
import type { CardDetail } from './Es2CardDetails.vue'
import { monsterGroups } from './monster-details'
const props = defineProps<{
  view: Exclude<MenuView, 'main'>; profile: Profile; hero: JobId; heroId?: HeroId; relics?: readonly RelicEntry[]
  metaState?: MetaState | null; metaStatus?: 'ready' | 'blocked' | null; training?: boolean; still?: boolean
}>()
const emit = defineEmits<{
  purchase: [id: PermanentUpgrade]
  reset: []; cosmetic: [hero: JobId, skin: CosmeticId]
  research: [id: string]; equipment: [id: string]; bonus: [id: string]
  talent: [id:string,rank:number]; attune: [universal:string[],signature:string|null,resonance:string|null]
}>()
const entries = computed(() => encyclopedia(props.profile))
// Preview is read-only: it reveals dossiers, never fabricates kills or unlocks campaign progress.
const previewEs5Monsters = import.meta.env.DEV && import.meta.env.VITE_ES2_UNLOCKED === '1'
  && import.meta.env.VITE_ES5_ARCHIVE_PREVIEW === '1'
const monsterEntries = computed(() => entries.value.monsters.map(mob => {
  const es5 = isEvolvedMonster(mob.id) || isChapterBoss(mob.id)
  const preview = previewEs5Monsters && es5 && !mob.count
  return { ...mob, es5, preview, available: mob.count > 0 || preview }
}))
const visibleMonsterCards = computed(() => props.view === 'relics'
  ? monsterEntries.value.filter(mob => mob.es5) : monsterEntries.value)
// The vault is an encyclopedia, not the transient combat inventory. A ready
// account's settled discoveries are authoritative; legacy hosts without a
// meta store may still supply their current run's owned entries.
const relicEntries = computed(() => {
  const saved = new Set(props.metaStatus === 'blocked' ? [] : props.metaState?.discoveries.relics ?? [])
  const live = new Map((props.relics ?? []).map(relic => [relic.id, relic]))
  const hasMeta = !!props.metaStatus || !!props.metaState
  return RELICS.map(relic => ({
    ...relic,
    owned: saved.has(relic.id) || (!hasMeta && live.get(relic.id)?.owned === true),
    imageSrc: relicArtUrl(relic.id),
  }))
})
// Count exactly the same catalog entries that the player can see.
// The compatibility profile also contains newer meta achievements.
const achievements = computed(() => ACHIEVEMENTS.map(entry => ({
  ...entry, unlocked: props.profile.achievements.includes(entry.id),
})))
// Each numerator uses the same discovery predicate as its rendered cards.
const collectionProgress = computed(() => {
  switch (props.view) {
    case 'relics': return { count: relicEntries.value.filter(entry => entry.owned).length, total: relicEntries.value.length, label: '已收錄' }
    case 'monsters': return { count: entries.value.monsters.filter(entry => !!entry.count).length, total: entries.value.monsters.length, label: '已收錄' }
    case 'skills': return { count: entries.value.abilities.filter(entry => entry.discovered).length, total: entries.value.abilities.length, label: '已覺醒' }
    case 'achievements': return { count: achievements.value.filter(entry => entry.unlocked).length, total: achievements.value.length, label: '已達成' }
    default: return null
  }
})
const emptyMeta = createMetaState()
const cardDetails = computed<Record<string, CardDetail>>(() => {
  const result: Record<string, CardDetail> = {}
  for (const relic of relicEntries.value) {
    if (!relic.owned) continue
    result['relic:' + relic.id] = {
      title: t(relic.title), description: t(relic.description), subtitle: t(RELIC_RARITY_LABELS[relic.rarity]),
      imageSrc: relic.imageSrc,
      animatedImageSrc: archiveMotionUrl('relic', relic.id.slice('relics:'.length)),
      lines: [
        t('最大疊加層數：{count}', { count: relic.maxStacks }),
        ...(relic.cursed ? [t('⚠ 詛咒遺物：包含負面代價')] : []),
      ],
    }
  }
  for (const mob of monsterEntries.value) {
    if (!mob.available) continue
    const groups = monsterGroups(mob.id)
    result['monster:' + mob.id] = {
      title: t(mob.label),
      description: isFactionMonster(mob.id) ? (groups[0]?.skills[0]?.description ?? t(mob.description)) : t(mob.description),
      groups,
      portrait: isEnemyMonster(mob.id) ? mob.id : undefined,
      chapterPortrait: isChapterBoss(mob.id) ? mob.id : undefined,
      note: t(mob.id === 'boss' ? '歷史紀錄可能包含未區分的首領擊倒數。' : '基礎數值不含遠征難度、時間成長及菁英加成。'),
    }
  }
  for (const ability of entries.value.abilities) {
    if (ability.discovered) result['skill:' + ability.id] = { title: t(ability.title), description: t(ability.desc), imageSrc: skillImageSrc(ability.id) }
  }
  for (const id of ACTIVE_HERO_IDS) {
    const skill = getHeroActiveDefinition(id)
    result['active-skill:' + id] = {
      title: t(skill.special.split('：')[0]), description: t(skill.special, skill.specialParams), subtitle: t(skill.label),
      imageSrc: resolveHeroActiveArt(id, skill.specialIconSrc).reducedMotionSrc,
      lines: [t('冷卻 {seconds} 秒', { seconds: skill.specialCooldown })],
    }
  }
  for (const achievement of achievements.value) {
    result['achievement:' + achievement.id] = { title: t(achievement.title), description: t(achievement.hint),
      subtitle: t(achievement.unlocked ? '✓ 已達成' : '尚未達成'), imageSrc: achievementArt[achievement.id],
      animatedImageSrc: achievement.unlocked ? archiveMotionUrl('achievement', achievement.id) : undefined }
  }
  return result
})
const title: Record<Exclude<MenuView, 'main'>, string> = {
  relics: '聖物收藏庫', progression: '永久強化 · 英雄傳承',
  monsters: '魔物圖鑑', skills: '覺醒能力圖鑑', achievements: '遠征成就殿堂',
}
const selectedHeroId = computed(() => props.heroId ?? props.hero)
// Cosmetic ownership still uses the persisted legacy job; portraits use the real hero ID.
const cosmeticHero = computed(() => {
  const id = selectedHeroId.value
  return isSpecializationId(id) ? HERO_DEFINITIONS[id].legacyArtJob : id
})
const skins = computed(() => COSMETICS.filter(item => item.hero === cosmeticHero.value))
function unlockCondition(id: CosmeticId): string | undefined {
  return props.metaStatus
    ? META_ACHIEVEMENTS.find(a => a.cosmetic === id)?.description
    : ACHIEVEMENTS.find(a => a.cosmetic === id)?.hint
}
const legacyNodes = computed(() => legacyHallNodes(props.profile))
const achievementArt: Record<string, string> = {
  'first-blood': new URL('../../../assets/es2/production/achievement-dossier/first-blood@3x.webp', import.meta.url).href,
  'first-victory': new URL('../../../assets/es2/production/achievement-dossier/first-victory@3x.webp', import.meta.url).href,
  'monster-hunter': new URL('../../../assets/es2/production/achievement-dossier/monster-hunter@3x.webp', import.meta.url).href,
  'boss-slayer': new URL('../../../assets/es2/production/achievement-dossier/boss-slayer@3x.webp', import.meta.url).href,
  'survivor': new URL('../../../assets/es2/production/achievement-dossier/survivor@3x.webp', import.meta.url).href,
  'three-heroes': new URL('../../../assets/es2/production/achievement-dossier/three-heroes@3x.webp', import.meta.url).href,
}
</script>
<template>
  <section class="es2-archive-page" :data-es2-archive-page="view" aria-labelledby="es2ArchiveHeading">
    <header class="es2-archive-page-heading">
      <span class="es2-eyebrow">{{ t('冒險者殿堂') }} · ✦</span>
      <h2 id="es2ArchiveHeading">{{ t(title[view]) }}</h2>
      <p v-if="view === 'progression' && metaStatus" class="es2-archive-page-caption">{{ t('研究、裝備與祝福只在下一場遠征開始時生效。') }}</p>
    </header>
    <Es2CardDetails :entries="cardDetails" :scope="view" :still="still" v-slot="{ open }">
    <div v-if="collectionProgress" class="es2-stat-strip" data-es2-archive-progress>
      <div><b data-es2-archive-count :data-es2-achievement-count="view === 'achievements' ? '' : undefined">{{ collectionProgress.count }} / {{ collectionProgress.total }}</b><small>{{ t(collectionProgress.label) }}</small></div>
    </div>
    <section v-if="view === 'monsters' || (view === 'relics' && previewEs5Monsters)" class="es2-archive-section"
      :data-es5-vault-preview="view === 'relics' ? '' : undefined" :aria-label="t(view === 'relics' ? 'ES5 魔物圖鑑預覽' : '魔物圖鑑')">
      <h3 v-if="view === 'relics'" class="es2-archive-active-heading">{{ t('ES5 魔物圖鑑預覽') }}</h3>
      <div class="es2-archive-grid"><Es2ArchiveCard v-for="mob in visibleMonsterCards" :key="mob.id" :class="{ 'es2-locked': !mob.available }"
        :data-monster-entry="mob.id" :title="t(mob.available ? mob.label : '???')" :detail-id="mob.available ? 'monster:' + mob.id : undefined" @open="open">
        <template #art>
          <Es2MonsterPortrait v-if="mob.available && isEnemyMonster(mob.id)" :id="mob.id" :label="mob.label" />
          <Es5ChapterBossPortrait v-else-if="mob.available && isChapterBoss(mob.id)" :id="mob.id" :label="mob.label" />
          <span v-else-if="mob.available && isNamedBoss(mob.id)" class="es2-archive-atlas" data-monster-portrait role="img"
            :aria-label="t('{name} 插畫', { name: t(mob.label) })"
            :style="{ backgroundImage: 'url(' + WORLD_ART.bosses[mob.id] + ')', backgroundSize: '300% 100%', backgroundPosition: 'left top' }" />
          <img v-else-if="mob.available" data-monster-portrait :src="ART_URLS.boss" :alt="t('{name} 插畫', { name: t(mob.label) })" loading="lazy" />
          <span v-else class="es2-archive-glyph" aria-hidden="true">?</span>
        </template>
        <p v-if="!mob.available">{{ t('尚未遭遇') }}</p>
        <small v-else-if="mob.preview">{{ t('試玩預覽 · 未計擊倒') }}</small>
        <small v-else>{{ t("擊倒") }} {{ mob.count }}</small>
      </Es2ArchiveCard></div>
    </section>
    <section v-if="view === 'progression'" class="es2-archive-section" :aria-label="t('永久強化')">
      <div v-if="training" class="es2-hint">
        <p>{{ t('訓練配置使用虛擬餘燼，僅於下次訓練生效。') }}</p>
        <button class="es2-secondary" type="button" data-lab-hall-reset @click="emit('reset')">{{ t('清除訓練技能配置') }}</button>
      </div>
      <ProgressionPanel v-if="metaStatus" embedded :state="metaState ?? emptyMeta" :hero="hero" :hero-id="selectedHeroId"
        :status="metaStatus" @research="emit('research', $event)" @talent="(id,rank)=>emit('talent',id,rank)" @attune="(u,s,r)=>emit('attune',u,s,r)"
        @equipment="emit('equipment', $event)" @bonus="emit('bonus', $event)" />
      <div v-else>
      <div class="es2-stat-strip"><div><b>{{ profile.runs }}</b><small>{{ t("遠征次數") }}</small></div><div><b>{{ profile.wins }}</b><small>{{ t("勝利") }}</small></div></div>
      <p class="es2-hint">{{ t("目前職業：") }}{{ t(hero) }} {{ t("· 永久能力於下一次遠征生效。") }}</p>
      <HallGrowthBoard :nodes="legacyNodes" @purchase="emit('purchase', $event.id as PermanentUpgrade)" />
      </div>
      <h3>{{ t("英雄造型") }} <small>{{ t("目前為光環造型 · 不影響戰鬥數值") }}</small></h3>
      <div class="es2-skins" role="group" :aria-label="t('英雄造型')">
        <button v-for="skin in skins" :key="skin.id" type="button" data-ui-sfx="managed"
          :data-es2-cosmetic-option="skin.id" :style="cosmeticStyle(skin.id)"
          :disabled="!profile.unlockedCosmetics.includes(skin.id)"
          :aria-pressed="profile.equippedCosmetics[cosmeticHero] === skin.id"
          :aria-disabled="profile.equippedCosmetics[cosmeticHero] === skin.id ? true : undefined"
          @click="profile.equippedCosmetics[cosmeticHero] !== skin.id && emit('cosmetic', cosmeticHero, skin.id)">
          <span class="es2-skin-preview" aria-hidden="true"><HeroPortrait :hero-id="selectedHeroId" alt="" /><span class="es2-skin-ring"></span>
            <span v-if="profile.equippedCosmetics[cosmeticHero] === skin.id" class="es2-skin-equipped-mark" data-es2-skin-equipped-mark>✓</span>
          </span>
          <strong>{{ t(skin.name) }}</strong>
          <small v-if="!profile.unlockedCosmetics.includes(skin.id)" class="es2-skin-locked"><span aria-hidden="true">🔒</span> {{ t('未解鎖') }}</small>
          <small v-if="!profile.unlockedCosmetics.includes(skin.id) && unlockCondition(skin.id)" class="es2-skin-unlock" data-es2-cosmetic-unlock>{{ t('解鎖條件：{condition}', { condition: t(unlockCondition(skin.id)) }) }}</small>
          <span v-if="profile.unlockedCosmetics.includes(skin.id)" class="es2-skin-status"
             :data-es2-skin-status="profile.equippedCosmetics[cosmeticHero] === skin.id ? 'equipped' : 'available'">
             <span class="es2-skin-status-icon" aria-hidden="true">{{ profile.equippedCosmetics[cosmeticHero] === skin.id ? '✓' : '✦' }}</span>
             <span>{{ t(profile.equippedCosmetics[cosmeticHero] === skin.id ? '✓ 使用中' : '套用造型').replace(/^✓\s*/, '') }}</span>
           </span>
        </button>
      </div>
      <button v-if="!training" class="es2-danger" type="button" @click="emit('reset')">{{ t("重置永久進度…") }}</button>
    </section>
    <section v-else-if="view === 'relics'" class="es2-archive-section" :aria-label="t('聖物庫')">
      <div class="es2-archive-grid"><Es2ArchiveCard v-for="relic in relicEntries" :key="relic.id" :data-relic-entry="relic.id"
        :class="relic.owned ? `es2-rarity-${relic.rarity}` : 'es2-locked'"
        :title="t(relic.owned ? relic.title : '未知聖物')" :detail-id="relic.owned ? 'relic:' + relic.id : undefined" @open="open">
        <template #art>
          <img v-if="relic.owned && relic.imageSrc" v-image-shimmer="relic.imageSrc" :src="relic.imageSrc" :alt="t('{name} 插畫', { name: t(relic.title) })" loading="lazy" decoding="async" />
          <span v-else class="es2-archive-glyph" aria-hidden="true">{{ relic.owned ? relic.icon : '?' }}</span>
        </template>
        <p v-if="!relic.owned">{{ t('尚未發現') }}</p>
      </Es2ArchiveCard></div>
    </section>
    <section v-else-if="view === 'skills'" class="es2-archive-section" :aria-label="t('技能圖鑑')">
      <h3 class="es2-archive-active-heading">{{ t('英雄主動技能') }}</h3>
      <div class="es2-archive-active-grid" data-hero-active-catalog>
        <button v-for="id in ACTIVE_HERO_IDS" :key="id" type="button" class="es2-archive-active-card es2-context-card"
          :data-es2-context-card="'active-skill:' + id" aria-haspopup="dialog" data-ui-sfx="select" @click="open('active-skill:' + id)">
          <HeroActiveSummary :hero-id="id" show-hero />
        </button>
      </div>
      <div class="es2-archive-grid"><Es2ArchiveCard v-for="ability in entries.abilities" :key="ability.id" :class="{ 'es2-locked': !ability.discovered }"
        :title="t(ability.discovered ? ability.title : '???')" :detail-id="ability.discovered ? 'skill:' + ability.id : undefined" @open="open">
        <template #art>
          <img v-if="ability.discovered" :src="skillImageSrc(ability.id)" :alt="t('{name} 技能插畫', { name: t(ability.title) })" loading="lazy" decoding="async" />
          <span v-else class="es2-archive-glyph">{{ ability.icon }}</span>
        </template>
        <p v-if="!ability.discovered">{{ t('尚未覺醒') }}</p>
      </Es2ArchiveCard></div>
    </section>
    <section v-else-if="view === 'achievements'" class="es2-archive-section" :aria-label="t('成就')">
      <div class="es2-archive-grid"><Es2ArchiveCard v-for="achievement in achievements" :key="achievement.id" :class="{ 'es2-locked': !achievement.unlocked }"
        :title="t(achievement.title)" :detail-id="'achievement:' + achievement.id" @open="open">
        <template #art><img v-if="achievementArt[achievement.id]" class="es2-achievement-icon" :src="achievementArt[achievement.id]" :alt="t('{name} 成就徽章', { name: t(achievement.title) })" data-es2-achievement-badge loading="lazy" decoding="async" /><span v-else class="es2-archive-glyph" aria-hidden="true">{{ achievement.icon }}</span></template>
        <small>{{ t(achievement.unlocked ? '✓ 已達成' : '尚未達成') }}</small>
      </Es2ArchiveCard></div>
    </section>
    </Es2CardDetails>
  </section>
</template>

<style scoped>
.es2-archive-active-heading{color:#edcf97;margin:0 0 8px;font-size:1rem}
 .es2-archive-active-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr));gap:8px;margin-bottom:18px}
.es2-archive-active-card{appearance:none;display:grid;min-width:0;padding:0;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;text-align:start;cursor:pointer}
.es2-archive-active-card:focus-visible{outline:2px solid #edcf97;outline-offset:2px}

</style>