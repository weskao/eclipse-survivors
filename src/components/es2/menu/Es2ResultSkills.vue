<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { t } from '../../../i18n'
import type { ResultSkill } from '../../../game/store'
import type { HeroId } from '../../../game/types'
import { getHeroActiveDefinition } from '../../../game/content/heroes/classic-active'
import { resolveHeroActiveArt, resolveSkillChoiceArt } from '../../../game/ui-art'
import { vImageShimmer } from '../../shared/image-shimmer'
import HeroActiveSummary from '../hero-roster/HeroActiveSummary.vue'

const props = defineProps<{ skills: readonly ResultSkill[]; heroId: HeroId }>()
const detailId = useId()
const pinned = ref<string | null>(null)
const preview = ref<string | null>(null)
const selected = computed(() => pinned.value ?? preview.value)
const PAGE_SIZE = 6
const page = ref(0)
const activeSkill = computed(() => getHeroActiveDefinition(props.heroId))
const activeArt = computed(() => resolveHeroActiveArt(props.heroId, activeSkill.value.specialIconSrc))
const entries = computed(() => props.skills.filter(skill => skill.level > 0).map(skill => ({
  ...skill, image: resolveSkillChoiceArt(skill.id, skill.iconSrc, true).imageSrc,
})))
const pageCount = computed(() => Math.ceil((entries.value.length + 1) / PAGE_SIZE))
const visibleSkills = computed(() => entries.value.slice(Math.max(0, page.value * PAGE_SIZE - 1), (page.value + 1) * PAGE_SIZE - 1))
const current = computed(() => entries.value.find(skill => skill.id === selected.value))
const rarityLabels = { common: '普通', rare: '稀有', legendary: '傳說' } as const
const skillLabel = (skill: ResultSkill) => t('{name} · 等級 {level}/{max}', {
  name: t(skill.title), level: skill.level, max: skill.maxLevel,
})
function clearPreview(): void { preview.value = null }
function previewSkill(event: PointerEvent, id: string): void {
  if (event.pointerType === 'mouse' && !pinned.value) preview.value = id
}
function close(): void {
  pinned.value = null
  clearPreview()
}
function toggle(id: string): void {
  pinned.value = pinned.value === id ? null : id
  clearPreview()
}
function changePage(next: number): void {
  page.value = Math.max(0, Math.min(pageCount.value - 1, next))
  clearPreview()
}
watch(entries, list => {
  changePage(page.value)
  if (pinned.value && pinned.value !== 'hero-active' && !list.some(skill => skill.id === pinned.value)) close()
})
</script>
<template>
  <section class="es2-result-skills" :aria-label="t('本次遠征技能')" @pointerleave="clearPreview">
    <header class="es2-result-skills-head">
      <h3>{{ t('本次遠征技能') }} <small>{{ entries.length + 1 }}</small></h3>
      <span class="es2-result-skill-touch-hint">{{ t('點選圖示查看詳情') }}</span>
      <span class="es2-result-skill-mouse-hint">{{ t('懸停預覽 · 點選固定') }}</span>
    </header>
    <div class="es2-result-skill-grid" :data-paged="pageCount > 1 ? 'true' : undefined">
      <button v-if="page === 0" type="button" data-result-skill="hero-active" class="es2-result-skill" data-rarity="active"
        :aria-label="t('{name} 主動技能', { name: t(activeSkill.label) })"
        :aria-expanded="selected === 'hero-active'" :aria-controls="selected === 'hero-active' ? detailId : undefined"
        :aria-pressed="pinned === 'hero-active'" @pointerenter="previewSkill($event, 'hero-active')" @click="toggle('hero-active')">
        <span class="es2-result-skill-icon"><img v-image-shimmer="activeArt.reducedMotionSrc" :src="activeArt.reducedMotionSrc" alt="" decoding="async" draggable="false" /><b>Q</b></span>
        <span class="es2-result-skill-name">{{ t('主動技能') }}</span>
      </button>
      <button v-for="skill in visibleSkills" :key="skill.id" type="button" class="es2-result-skill"
        :data-result-skill="skill.id" :data-rarity="skill.rarity"
        :aria-label="skillLabel(skill)" :aria-expanded="selected === skill.id" :aria-controls="selected === skill.id ? detailId : undefined"
        :aria-pressed="pinned === skill.id" @pointerenter="previewSkill($event, skill.id)" @click="toggle(skill.id)">
        <span class="es2-result-skill-icon">
          <span aria-hidden="true">{{ skill.icon }}</span>
          <img v-if="skill.image" v-image-shimmer="skill.image" :src="skill.image" alt="" decoding="async" draggable="false" />
          <b>Lv.{{ skill.level }}</b><i v-if="skill.evolved" :aria-label="t('已進化')">✦</i>
        </span>
        <span class="es2-result-skill-name">{{ t(skill.title) }}</span>
      </button>
    </div>
    <nav v-if="pageCount > 1" class="es2-result-skill-pages" :aria-label="t('技能分頁')">
      <button type="button" data-result-skill-prev :disabled="page === 0" :aria-label="t('上一頁技能')" @click="changePage(page - 1)">‹</button>
      <span aria-live="polite">{{ t('第 {page} / {total} 頁', { page: page + 1, total: pageCount }) }}</span>
      <button type="button" data-result-skill-next :disabled="page === pageCount - 1" :aria-label="t('下一頁技能')" @click="changePage(page + 1)">›</button>
    </nav>
    <div v-if="selected === 'hero-active' || current" :id="detailId" class="es2-result-skill-detail" data-result-skill-detail :data-pinned="pinned ? 'true' : undefined" aria-live="polite">
      <div class="es2-result-skill-detail-head">
        <strong>{{ t('技能詳情') }} <small v-if="pinned" class="es2-result-skill-pinned">{{ t('已固定') }}</small></strong>
        <button type="button" :aria-label="t('關閉技能詳情')" @click="close">×</button>
      </div>
      <template v-if="selected === 'hero-active'">
        <HeroActiveSummary :hero-id="heroId" />
      </template>
      <template v-else-if="current">
        <div class="es2-result-skill-detail-main">
          <span class="es2-result-skill-detail-art">
            <span aria-hidden="true">{{ current.icon }}</span>
            <img v-if="current.image" v-image-shimmer="current.image" :src="current.image" alt="" decoding="async" draggable="false" />
          </span>
          <div>
            <h4>{{ t(current.title) }}</h4>
            <div class="es2-result-skill-badges">
              <span>Lv.{{ current.level }} / {{ current.maxLevel }}</span>
              <span>{{ t(rarityLabels[current.rarity]) }}</span>
              <span v-if="current.evolved">{{ t('已進化') }}</span>
            </div>
          </div>
        </div>
        <p v-if="current.description">{{ t(current.description) }}</p>
      </template>
    </div>
  </section>
</template>
<style scoped>
.es2-result-skills{container:result-skills / inline-size;min-width:0;text-align:start;padding:10px;border:1px solid #b99c663f;border-radius:10px;background:#0b1522b3;color:#f2e5cb}
.es2-result-skills-head{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:4px 12px;margin-bottom:8px}
.es2-result-skills-head h3{margin:0;font-size:clamp(.9rem,2.4vw,1.05rem);color:#f3d79d;line-height:1.3}
.es2-result-skills-head small{margin-inline-start:4px;font-size:.8em;color:#b7c6d0;font-variant-numeric:tabular-nums}
.es2-result-skills-head>span{font-size:.75rem;color:#bec9d2}
.es2-result-skill-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:start}
@container result-skills (min-width:400px){.es2-result-skill-grid{grid-template-columns:repeat(6,minmax(0,1fr))}}
.es2-result-skill-mouse-hint{display:none}
.es2-result-skill-pages{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:6px;color:#c3ccd5;font-size:.8rem;font-variant-numeric:tabular-nums}
.es2-result-skill-pages button{display:grid;place-items:center;width:44px;height:44px;border:1px solid #b99c6666;border-radius:7px;background:#1a2839;color:#ffe5b1;font-size:1.5rem;line-height:1;cursor:pointer}
.es2-result-skill-pages button:disabled{opacity:.35;cursor:default}
.es2-result-skill-pages button:focus-visible,.es2-result-skill-detail-head button:focus-visible{outline:2px solid #fff0c7;outline-offset:2px}
.es2-result-skill-pinned{display:inline-block;margin-inline-start:5px;color:#ffe4a7;font-size:.72rem;font-weight:600}
.es2-result-skill{display:grid;justify-items:center;align-content:start;gap:4px;min-width:0;min-height:44px;padding:0;border:0;background:none;color:#eee6d6;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;--skill-edge:#b7a58a}
.es2-result-skill[data-rarity="rare"]{--skill-edge:#8ac4f4}
.es2-result-skill[data-rarity="legendary"]{--skill-edge:#f4c368}
.es2-result-skill[data-rarity="active"]{--skill-edge:#c6a2f4}
.es2-result-skill-icon,.es2-result-skill-detail-art{position:relative;display:grid;place-items:center;width:100%;max-width:66px;aspect-ratio:1;border:1px solid var(--skill-edge,#b7a58a);border-radius:8px;overflow:hidden;background:#1c293a;color:#e7cb93;font-size:25px}
.es2-result-skill-icon img,.es2-result-skill-detail-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.es2-result-skill-icon img[data-es2-image-state="error"],.es2-result-skill-detail-art img[data-es2-image-state="error"]{display:none}
.es2-result-skill-icon b,.es2-result-skill-icon i{position:absolute;z-index:1;line-height:1.2;padding:2px 4px;background:#080d18eb;color:#fff0d1;font:750 .73rem/1.2 var(--es2-font-numeric),system-ui,sans-serif}
.es2-result-skill-icon b{bottom:0;right:0;border-top-left-radius:5px}
.es2-result-skill-icon i{left:0;top:0;color:#ffda7e;border-bottom-right-radius:5px}
.es2-result-skill-name{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:.72rem;line-height:1.25;max-width:100%;overflow-wrap:anywhere}
.es2-result-skill-grid[data-paged] .es2-result-skill-name{min-height:2.5em}
.es2-result-skill[aria-expanded="true"] .es2-result-skill-icon{outline:2px solid #ffe0a5;outline-offset:2px;box-shadow:0 0 10px #e3c18750}
.es2-result-skill:focus-visible{outline:none}
.es2-result-skill:focus-visible .es2-result-skill-icon{outline:2px solid #fff0c7;outline-offset:3px}
.es2-result-skill:is(:active,[aria-pressed="true"]){background:transparent}
@media(hover:hover) and (pointer:fine){
  .es2-result-skill:hover .es2-result-skill-icon{border-color:#fff0ce;filter:brightness(1.12)}
  .es2-result-skill-touch-hint{display:none}
  .es2-result-skill-mouse-hint{display:inline}
}
.es2-result-skill[aria-pressed="true"] .es2-result-skill-icon{border-color:#ffe0a5;outline-style:double;outline-width:3px}
.es2-result-skill-detail{margin-top:10px;padding:9px 10px;border:0;border-top:1px solid #d5b77b66;border-radius:0;background:transparent;min-width:0;text-align:start}
.es2-result-skill-detail :deep(.es2-active-summary){border:0;background:transparent;box-shadow:none}
.es2-result-skill-detail :deep(.es2-active-summary__cooldown){background:transparent}
.es2-result-skill-detail-head{display:flex;align-items:center;justify-content:space-between;gap:6px;color:#f0d6a4;font-size:.8rem}
.es2-result-skill-detail-head button{width:44px;height:44px;flex:none;border:0;background:transparent;color:#f0d6a4;font-size:1.4rem;cursor:pointer}
.es2-result-skill-detail-main{display:flex;align-items:center;gap:10px}
.es2-result-skill-detail-art{width:56px;flex:none}
.es2-result-skill-detail-main>div{min-width:0}
.es2-result-skill-detail-main h4{margin:0 0 5px;color:#fff0d0;font-size:1rem;overflow-wrap:anywhere}
.es2-result-skill-badges{display:flex;flex-wrap:wrap;gap:4px 8px;color:#d5dce4;font-size:.8rem;font-variant-numeric:tabular-nums}
.es2-result-skill-detail p{margin:8px 0 0;color:#e4e0d9;line-height:1.55;font-size:.9rem;overflow-wrap:anywhere}
@media(orientation:landscape) and (max-height:520px){.es2-result-skills{padding:7px}.es2-result-skill-grid{gap:6px}}
</style>
