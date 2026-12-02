<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { t } from '../../../i18n'
import type { ResultSkill } from '../../../game/store'
import type { HeroId } from '../../../game/types'
import { getHeroActiveDefinition } from '../../../game/content/heroes/classic-active'
import { resolveHeroActiveArt, resolveSkillChoiceArt } from '../../../game/ui-art'
import { vImageShimmer } from '../../shared/image-shimmer'
import HeroActiveSummary from '../hero-roster/HeroActiveSummary.vue'
import Es2DetailSurface from './Es2DetailSurface.vue'
import { useHoverDetails } from './useHoverDetails'

const props = defineProps<{ skills: readonly ResultSkill[]; heroId: HeroId }>()
const details = useHoverDetails<string>('[data-result-skill]', el => el.dataset.resultSkill ?? null)
const { id: selected, anchor, tooltipId, events } = details
const clicked = ref<string | null>(null)
const strip = ref<HTMLElement | null>(null)
const activeSkill = computed(() => getHeroActiveDefinition(props.heroId))
const activeArt = computed(() => resolveHeroActiveArt(props.heroId, activeSkill.value.specialIconSrc))
const entries = computed(() => props.skills.filter(skill => skill.level > 0).map(skill => ({
  ...skill, image: resolveSkillChoiceArt(skill.id, skill.iconSrc, true).imageSrc,
})))
const current = computed(() => entries.value.find(skill => skill.id === selected.value))
const rarityLabels = { common: '普通', rare: '稀有', legendary: '傳說' } as const
const skillLabel = (skill: ResultSkill) => t('{name} · 等級 {level}/{max}', {
  name: t(skill.title), level: skill.level, max: skill.maxLevel,
})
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
  // A tap has no hover lifecycle; dismiss it on another tap, outside or Escape.
  if (event.pointerType !== 'touch' && event.pointerType !== 'pen') events.pointerout(event)
}
function scrollSkills(direction: number): void {
  details.clear()
  const el = strip.value
  if (el) el.scrollBy({ left: direction * Math.max(48, el.clientWidth - 48), behavior: 'auto' })
}
watch(selected, id => { if (clicked.value !== id) clicked.value = null })
watch(entries, list => {
  if (selected.value && selected.value !== 'hero-active' && !list.some(skill => skill.id === selected.value)) details.clear()
})
watch(() => props.heroId, details.clear)
</script>
<template>
  <section class="es2-result-skills" :aria-label="t('本次遠征技能')" @pointerover="events.pointerover" @pointerout="pointerout" @focusin="events.focusin" @focusout="events.focusout">
    <header class="es2-result-skills-head">
      <h3>{{ t('本次遠征技能') }} <small>{{ entries.length + 1 }}</small></h3>
      <span class="es2-result-skill-touch-hint">{{ t('點選圖示查看詳情') }}</span>
      <span class="es2-result-skill-mouse-hint">{{ t('懸停查看詳情') }}</span>
      <nav v-if="entries.length > 0" class="es2-result-skill-pages" :aria-label="t('技能分頁')">
        <button type="button" data-result-skill-prev :aria-label="t('上一頁技能')" @click="scrollSkills(-1)">‹</button>
        <button type="button" data-result-skill-next :aria-label="t('下一頁技能')" @click="scrollSkills(1)">›</button>
      </nav>
    </header>
    <div ref="strip" class="es2-result-skill-grid">
      <button type="button" data-result-skill="hero-active" class="es2-result-skill" data-rarity="active"
        :aria-label="t('{name} 主動技能', { name: t(activeSkill.label) })"
        :aria-expanded="selected === 'hero-active' && reading" :data-preview="selected === 'hero-active' ? 'true' : undefined"
        @click.stop="toggle($event, 'hero-active')">
        <span class="es2-result-skill-icon"><img v-image-shimmer="activeArt.reducedMotionSrc" :src="activeArt.reducedMotionSrc" alt="" decoding="async" draggable="false" /><b>Q</b></span>
        <span class="es2-result-skill-name">{{ t('主動技能') }}</span>
      </button>
      <button v-for="skill in entries" :key="skill.id" type="button" class="es2-result-skill"
        :data-result-skill="skill.id" :data-rarity="skill.rarity"
        :aria-label="skillLabel(skill)" :aria-expanded="selected === skill.id && reading" :data-preview="selected === skill.id ? 'true' : undefined"
        @click.stop="toggle($event, skill.id)">
        <span class="es2-result-skill-icon">
          <span aria-hidden="true">{{ skill.icon }}</span>
          <img v-if="skill.image" v-image-shimmer="skill.image" :src="skill.image" alt="" decoding="async" draggable="false" />
          <b>Lv.{{ skill.level }}</b><i v-if="skill.evolved" :aria-label="t('已進化')">✦</i>
        </span>
        <span class="es2-result-skill-name">{{ t(skill.title) }}</span>
      </button>
    </div>
    <Es2DetailSurface :active="!!selected" :title="current ? t(current.title) : t('主動技能')"
      :anchor="anchor" :tooltip-id="tooltipId" result-skill :reading="reading"
      @cancel="details.clear()" @hold="details.hold()" @leave="details.leave()">
      <template #leading>
        <span class="es2-result-skill-detail-art" :data-rarity="current?.rarity ?? 'active'">
          <span v-if="current" aria-hidden="true">{{ current.icon }}</span>
          <img v-if="current?.image || selected === 'hero-active'" v-image-shimmer="current?.image || activeArt.reducedMotionSrc"
            :src="current?.image || activeArt.reducedMotionSrc" alt="" decoding="async" draggable="false" />
        </span>
      </template>
      <div class="es2-result-skill-detail">
        <HeroActiveSummary v-if="selected === 'hero-active'" :hero-id="heroId" />
        <template v-else-if="current">
          <div class="es2-result-skill-badges">
            <span>Lv.{{ current.level }} / {{ current.maxLevel }}</span>
            <span>{{ t(rarityLabels[current.rarity]) }}</span>
            <span v-if="current.evolved">{{ t('已進化') }}</span>
          </div>
          <p v-if="current.description">{{ t(current.description) }}</p>
        </template>
      </div>
    </Es2DetailSurface>
  </section>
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
.es2-result-skill-detail{min-width:0;text-align:start}
.es2-result-skill-detail :deep(.es2-active-summary){border:0;background:transparent;box-shadow:none}
.es2-result-skill-detail :deep(.es2-active-summary__cooldown){background:transparent}
.es2-result-skill-detail-art{width:42px;flex:none}
.es2-result-skill-badges{display:flex;flex-wrap:wrap;gap:4px 8px;color:#d5dce4;font-size:.8rem;font-variant-numeric:tabular-nums}
.es2-result-skill-detail p{margin:8px 0 0;color:#e4e0d9;line-height:1.55;font-size:.9rem;overflow-wrap:anywhere}
@media(orientation:landscape) and (max-height:520px){.es2-result-skills{padding:5px 7px}.es2-result-skill-grid{gap:5px}.es2-result-skill{flex-basis:48px}.es2-result-skill-icon{width:44px}}
</style>
