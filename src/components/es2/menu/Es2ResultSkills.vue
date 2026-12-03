<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { t } from '../../../i18n'
import type { ResultSkill } from '../../../game/store'
import type { HeroId } from '../../../game/types'
import { RELIC_RARITY_LABELS, type RelicSummary } from '../../../game/content/relics/catalog'
import { relicArtUrl } from '../../../game/relic-art'
import { getHeroActiveDefinition } from '../../../game/content/heroes/classic-active'
import { resolveHeroActiveArt, resolveSkillChoiceArt } from '../../../game/ui-art'
import { vImageShimmer } from '../../shared/image-shimmer'
import HeroActiveSummary from '../hero-roster/HeroActiveSummary.vue'
import Es2DetailSurface from './Es2DetailSurface.vue'
import { useHoverDetails } from './useHoverDetails'

const props = defineProps<{ skills?: readonly ResultSkill[]; relics?: readonly RelicSummary[]; heroId: HeroId }>()
type Entry = {
  id: string; kind: 'active' | 'skill' | 'relic'; title: string; icon?: string; image?: string
  rarity: 'active' | RelicSummary['rarity']; rank: string; label: string
  badges: readonly string[]; description?: string; evolved?: boolean; cursed?: boolean
}
const details = useHoverDetails<string>('[data-result-item]', el => el.dataset.resultItem ?? null)
const { id: selected, anchor, tooltipId, events } = details
const clicked = ref<string | null>(null)
const activeSkill = computed(() => getHeroActiveDefinition(props.heroId))
const activeArt = computed(() => resolveHeroActiveArt(props.heroId, activeSkill.value.specialIconSrc))
const groups = computed(() => {
  const groups: { id: 'skill' | 'relic'; title: string; pages: string; prev: string; next: string; entries: Entry[] }[] = []
  if (props.skills) {
    const entries: Entry[] = [{
      id: 'hero-active', kind: 'active', title: t('主動技能'), image: activeArt.value.reducedMotionSrc,
      rarity: 'active', rank: 'Q', label: t('{name} 主動技能', { name: t(activeSkill.value.label) }), badges: [],
    }, ...props.skills.filter(skill => skill.level > 0).map((skill): Entry => ({
      id: skill.id, kind: 'skill', title: t(skill.title), icon: skill.icon,
      image: resolveSkillChoiceArt(skill.id, skill.iconSrc, true).imageSrc,
      rarity: skill.rarity, rank: 'Lv.' + skill.level,
      label: t('{name} · 等級 {level}/{max}', { name: t(skill.title), level: skill.level, max: skill.maxLevel }),
      badges: ['Lv.' + skill.level + ' / ' + skill.maxLevel, t(RELIC_RARITY_LABELS[skill.rarity]), ...(skill.evolved ? [t('已進化')] : [])],
      description: t(skill.description), evolved: skill.evolved,
    }))]
    groups.push({ id: 'skill', title: '本次遠征技能', pages: '技能分頁', prev: '上一頁技能', next: '下一頁技能', entries })
  }
  if (props.relics) {
    const entries = props.relics.map((relic): Entry => ({
      id: relic.id, kind: 'relic', title: t(relic.title), icon: relic.icon, image: relicArtUrl(relic.id),
      rarity: relic.rarity, rank: '×' + relic.stacks,
      label: t('{name} · 疊加 {count}/{max}', { name: t(relic.title), count: relic.stacks, max: relic.maxStacks }),
      badges: [t(RELIC_RARITY_LABELS[relic.rarity]), t('疊加層數：{count}/{max}', { count: relic.stacks, max: relic.maxStacks })],
      description: t(relic.description), cursed: relic.cursed,
    }))
    groups.push({ id: 'relic', title: '本次遠征聖物', pages: '聖物分頁', prev: '上一頁聖物', next: '下一頁聖物', entries })
  }
  return groups
})
const current = computed(() => groups.value.flatMap(group => group.entries).find(entry => entry.id === selected.value))
const reading = computed(() => !!selected.value && clicked.value === selected.value)
function toggle(event: MouseEvent, id: string): void {
  if (!(event.currentTarget instanceof HTMLElement)) return
  if (reading.value && selected.value === id) details.clear()
  else {
    details.openAnchored(event.currentTarget)
    clicked.value = id
  }
}
function pointerout(event: PointerEvent): void {
  if (event.pointerType !== 'touch' && event.pointerType !== 'pen') events.pointerout(event)
}
function scrollItems(event: MouseEvent, direction: number): void {
  details.clear()
  const el = (event.currentTarget as HTMLElement | null)?.closest('.es2-result-skills')?.querySelector<HTMLElement>('.es2-result-skill-grid')
  if (el) el.scrollBy({ left: direction * Math.max(48, el.clientWidth - 48), behavior: 'auto' })
}
watch(selected, id => { if (clicked.value !== id) clicked.value = null })
watch(current, entry => { if (!entry && selected.value) details.clear() })
watch(() => props.heroId, details.clear)
</script>
<template>
  <section v-for="group in groups" :key="group.id" class="es2-result-skills" :data-result-collection="group.id"
    :aria-label="t(group.title)" @pointerover="events.pointerover" @pointerout="pointerout" @focusin="events.focusin" @focusout="events.focusout">
    <header class="es2-result-skills-head">
      <h3>{{ t(group.title) }} <small>{{ group.entries.length }}</small></h3>
      <template v-if="group.entries.length">
        <span class="es2-result-skill-touch-hint">{{ t('點選圖示查看詳情') }}</span>
        <span class="es2-result-skill-mouse-hint">{{ t('懸停查看詳情') }}</span>
        <nav v-if="group.entries.length > (group.id === 'skill' ? 1 : 0)" class="es2-result-skill-pages" :aria-label="t(group.pages)">
          <button type="button" :data-result-skill-prev="group.id === 'skill' ? '' : undefined" :data-result-relic-prev="group.id === 'relic' ? '' : undefined" :aria-label="t(group.prev)" @click="scrollItems($event, -1)">‹</button>
          <button type="button" :data-result-skill-next="group.id === 'skill' ? '' : undefined" :data-result-relic-next="group.id === 'relic' ? '' : undefined" :aria-label="t(group.next)" @click="scrollItems($event, 1)">›</button>
        </nav>
      </template>
    </header>
    <div v-if="group.entries.length" class="es2-result-skill-grid">
      <button v-for="entry in group.entries" :key="entry.id" type="button" class="es2-result-skill"
        :data-result-item="entry.id" :data-result-skill="entry.kind !== 'relic' ? entry.id : undefined"
        :data-result-relic="entry.kind === 'relic' ? entry.id : undefined" :data-rarity="entry.rarity"
        :aria-label="entry.label" :aria-expanded="selected === entry.id && reading" :data-preview="selected === entry.id ? 'true' : undefined"
        @click.stop="toggle($event, entry.id)">
        <span class="es2-result-skill-icon">
          <span v-if="entry.icon" aria-hidden="true">{{ entry.icon }}</span>
          <img v-if="entry.image" v-image-shimmer="entry.image" :src="entry.image" alt="" decoding="async" draggable="false" />
          <b>{{ entry.rank }}</b><i v-if="entry.evolved || entry.cursed" :aria-label="t(entry.cursed ? '⚠ 詛咒遺物：包含負面代價' : '已進化')">{{ entry.cursed ? '⚠' : '✦' }}</i>
        </span>
        <span class="es2-result-skill-name">{{ entry.title }}</span>
      </button>
    </div>
    <p v-else class="es2-result-skill-empty">{{ t('本次遠征未獲得聖物') }}</p>
  </section>
  <Es2DetailSurface :active="!!current" :title="current?.title ?? ''"
    :anchor="anchor" :tooltip-id="tooltipId" result-skill :reading="reading"
    @cancel="details.clear()" @hold="details.hold()" @leave="details.leave()">
    <template #leading>
      <span class="es2-result-skill-detail-art" :data-rarity="current?.rarity ?? 'active'">
        <span v-if="current?.icon" aria-hidden="true">{{ current.icon }}</span>
        <img v-if="current?.image" v-image-shimmer="current.image" :src="current.image" alt="" decoding="async" draggable="false" />
      </span>
    </template>
    <div class="es2-result-skill-detail">
      <HeroActiveSummary v-if="current?.kind === 'active'" :hero-id="heroId" />
      <template v-else-if="current">
        <div class="es2-result-skill-badges">
          <span v-for="badge in current.badges" :key="badge">{{ badge }}</span>
        </div>
        <p v-if="current.description">{{ current.description }}</p>
        <p v-if="current.cursed">{{ t('⚠ 詛咒遺物：包含負面代價') }}</p>
      </template>
    </div>
  </Es2DetailSurface>
</template>
<style scoped>
.es2-result-skills{container:result-skills / inline-size;min-width:0;text-align:start;padding:7px 8px;border:1px solid #b99c663f;border-radius:10px;background:#0b1522b3;color:#f2e5cb}
.es2-result-skills-head{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:4px 12px;margin-bottom:4px}
.es2-result-skills-head h3{margin:0;font-size:clamp(.82rem,2.4vw,.95rem);color:#f3d79d;line-height:1.3}
.es2-result-skills-head small{margin-inline-start:4px;font-size:.8em;color:#b7c6d0;font-variant-numeric:tabular-nums}
.es2-result-skills-head>span{font-size:.75rem;color:#bec9d2}
.es2-result-skill-grid{display:flex;gap:6px;align-items:start;min-width:0;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;touch-action:pan-x pan-y;scrollbar-width:thin;scrollbar-color:#947d56 #152131;padding:4px 4px 6px}
.es2-result-skill-mouse-hint{display:none}
.es2-result-skill-pages{display:none;align-items:center;gap:3px;margin-inline-start:auto}
.es2-result-skill-pages button{display:grid;place-items:center;width:26px;height:26px;border:1px solid #b99c6666;border-radius:7px;background:#1a2839;color:#ffe5b1;font-size:1.2rem;line-height:1;cursor:pointer}
.es2-result-skill-pages button:disabled{opacity:.35;cursor:default}
.es2-result-skill-pages button:focus-visible,.es2-result-skill-detail-head button:focus-visible{outline:2px solid #fff0c7;outline-offset:2px}
.es2-result-skill{display:grid;justify-items:center;align-content:start;gap:3px;flex:0 0 54px;min-width:0;min-height:44px;padding:0;border:0;background:none;color:#eee6d6;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;--skill-edge:#b7a58a}
.es2-result-skill[data-rarity="rare"]{--skill-edge:#8ac4f4}
.es2-result-skill[data-rarity="epic"]{--skill-edge:#c895ff}
.es2-result-skill[data-rarity="legendary"]{--skill-edge:#f4c368}
.es2-result-skill[data-rarity="active"]{--skill-edge:#c6a2f4}
.es2-result-skill-icon,.es2-result-skill-detail-art{position:relative;display:grid;place-items:center;width:48px;aspect-ratio:1;border:1px solid var(--skill-edge,#b7a58a);border-radius:8px;overflow:hidden;background:#1c293a;color:#e7cb93;font-size:25px}
.es2-result-skill-icon img,.es2-result-skill-detail-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.es2-result-skill-icon img[data-es2-image-state="error"],.es2-result-skill-detail-art img[data-es2-image-state="error"]{display:none}
.es2-result-skill-icon b,.es2-result-skill-icon i{position:absolute;z-index:1;line-height:1.2;padding:2px 4px;background:#080d18eb;color:#fff0d1;font:750 .73rem/1.2 var(--es2-font-numeric),system-ui,sans-serif}
.es2-result-skill-icon b{bottom:0;right:0;border-top-left-radius:5px}
.es2-result-skill-icon i{left:0;top:0;color:#ffda7e;border-bottom-right-radius:5px}
.es2-result-skill-name{display:block;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.68rem;line-height:1.3}
.es2-result-skill[data-preview="true"] .es2-result-skill-icon{outline:2px solid #ffe0a5;outline-offset:2px;box-shadow:0 0 10px #e3c18750}
.es2-result-skill:focus-visible{outline:none}
.es2-result-skill:focus-visible .es2-result-skill-icon{outline:2px solid #fff0c7;outline-offset:3px}
.es2-result-skill:is(:active,[aria-expanded="true"]){background:transparent}
@media(hover:hover) and (pointer:fine){
  .es2-result-skill:hover .es2-result-skill-icon{border-color:#fff0ce;filter:brightness(1.12)}
  .es2-result-skill-touch-hint{display:none}
  .es2-result-skill-mouse-hint{display:inline}
  .es2-result-skill-pages{display:flex}
}
.es2-result-skill[aria-pressed="true"] .es2-result-skill-icon{border-color:#ffe0a5;outline-style:double;outline-width:3px}
.es2-result-skill-empty{margin:4px 0;color:#bec9d2;font-size:.8rem}
.es2-result-skill-detail{min-width:0;text-align:start}
.es2-result-skill-detail :deep(.es2-active-summary){border:0;background:transparent;box-shadow:none}
.es2-result-skill-detail :deep(.es2-active-summary__cooldown){background:transparent}
.es2-result-skill-detail-art{width:42px;flex:none}
.es2-result-skill-badges{display:flex;flex-wrap:wrap;gap:4px 8px;color:#d5dce4;font-size:.8rem;font-variant-numeric:tabular-nums}
.es2-result-skill-detail p{margin:8px 0 0;color:#e4e0d9;line-height:1.55;font-size:.9rem;overflow-wrap:anywhere}
@media(orientation:landscape) and (max-height:520px){.es2-result-skills{padding:5px 7px}.es2-result-skill-grid{gap:5px}.es2-result-skill{flex-basis:48px}.es2-result-skill-icon{width:44px}}
</style>
