<script setup lang="ts">
import { computed, ref, watch, watchPostEffect } from 'vue'
import { fallbackSkillImage } from '../../../game/ui-art'
import { es5UiEnabled } from '../../../game/audio/es5-interface'
import { t } from '../../../i18n'
import { vImageShimmer } from '../../shared/image-shimmer'
import type { MonsterGroup } from './monster-details'
import type { MonsterId } from '../../../game/monster-catalog'
import type { ChapterBossId } from '../../../game/content/chapters/encounter'
import Es5ChapterBossPortrait from './Es5ChapterBossPortrait.vue'
import Es2MonsterPortrait from './Es2MonsterPortrait.vue'
import Es2DetailSurface from './Es2DetailSurface.vue'
import Es2StatStrip from './Es2StatStrip.vue'
import Es2SkillSummary from './Es2SkillSummary.vue'
import { useHoverDetails } from './useHoverDetails'

export interface CardDetail { title: string; description: string; subtitle?: string; lines?: readonly string[]; groups?: readonly MonsterGroup[]; note?: string; portrait?: Exclude<MonsterId, ChapterBossId>; chapterPortrait?: ChapterBossId; imageSrc?: string; animatedImageSrc?: string }
const props = defineProps<{ entries: Readonly<Record<string, CardDetail>>; scope?: string; still?: boolean }>()
const details = useHoverDetails<string>('[data-es2-context-card]', el => {
  const id = el.getAttribute('data-es2-context-card')
  return id && props.entries[id] ? id : null
})
const { id, anchor, tooltipId, events } = details
const current = computed(() => id.value === null ? undefined : props.entries[id.value])
watch(() => props.scope, () => details.clear())
watch(current, entry => { if (!entry && id.value !== null) details.clear() })
function open(key: string): void { if (props.entries[key]) details.openModal(key) }
// One playing row per dossier, with a single observer only while it is selected.
const hoveredMotion = ref<string>()
const pinnedMotion = ref<string | null>()
const content = ref<HTMLElement | null>(null)
const motionVisible = ref(true)
const motionKey = (group: string, skill: string) => `${group}:${skill}`
const loadedIcons = ref<Record<string, string>>({})
watch(current, (entry, _, onCleanup) => {
  let active = true
  onCleanup(() => { active = false })
  loadedIcons.value = {}
  for (const group of entry?.groups ?? []) for (const skill of group.skills) {
    const loading = skill.loadIcon?.()
    if (!loading) continue
    const key = motionKey(group.id, skill.id)
    void loading.then(url => { if (active) loadedIcons.value[key] = url }).catch(() => {})
  }
}, { immediate: true })
const chosenMotion = computed(() => {
  if (props.still || !current.value) return undefined
  if (hoveredMotion.value) return hoveredMotion.value
  if (pinnedMotion.value !== undefined) return pinnedMotion.value ?? undefined
  const groups = current.value.groups ?? []
  const rows = groups.flatMap(group => group.skills.filter(skill => skill.animatedIcon).map(skill => motionKey(group.id, skill.id)))
  return rows.length === 1 ? rows[0] : undefined
})
watch([id, anchor, () => props.still], () => { hoveredMotion.value = undefined; pinnedMotion.value = undefined })
function hoverMotion(event: PointerEvent, key: string): void {
  if (!props.still && event.pointerType !== 'touch') hoveredMotion.value = key
}
function leaveMotion(key: string): void { if (hoveredMotion.value === key) hoveredMotion.value = undefined }
function toggleMotion(key: string): void {
  if (props.still) return
  hoveredMotion.value = undefined
  pinnedMotion.value = pinnedMotion.value === key ? null : key
}
function keyToggleMotion(event: KeyboardEvent, key: string): void {
  if (!es5UiEnabled()) toggleMotion(key)
  else if (!event.repeat) (event.currentTarget as HTMLElement).click()
}
watchPostEffect(onCleanup => {
  const key = chosenMotion.value, root = content.value
  motionVisible.value = true
  if (!key || !root || typeof IntersectionObserver === 'undefined') return
  const row = Array.from(root.querySelectorAll<HTMLElement>('[data-archive-motion-key]')).find(el => el.dataset.archiveMotionKey === key)
  if (!row) return
  const observer = new IntersectionObserver(entries => { motionVisible.value = !!entries[0]?.isIntersecting }, { threshold: 0.1 })
  observer.observe(row)
  onCleanup(() => observer.disconnect())
})
const playingMotion = computed(() => motionVisible.value ? chosenMotion.value : undefined)
</script>
<template>
  <div class="es2-context-board" v-on="events">
    <slot :open="open" />
  </div>
  <Es2DetailSurface :active="!!current" :title="current?.title ?? ''" :subtitle="current?.subtitle"
    :anchor="anchor" :tooltip-id="tooltipId" @cancel="details.clear()" @hold="details.hold()" @leave="details.leave()">
    <div v-if="current" ref="content" class="es2-hero-detail-content es2-context-description">
      <div v-if="!anchor && (current.portrait || current.chapterPortrait || current.imageSrc)" class="es2-monster-dossier-intro">
        <p>{{ current.description }}</p>
        <div class="es2-archive-art" :data-monster-dossier-portrait="(current.portrait || current.chapterPortrait) ? '' : undefined"
          :data-archive-dossier-art="!current.portrait && current.imageSrc ? '' : undefined">
          <Es2MonsterPortrait v-if="current.portrait" :key="current.portrait" :id="current.portrait" :label="current.title" />
          <Es5ChapterBossPortrait v-else-if="current.chapterPortrait" :id="current.chapterPortrait" :label="current.title" />
          <picture v-else-if="!still && current.imageSrc && current.animatedImageSrc" :key="current.animatedImageSrc" class="es2-archive-motion-picture">
            <source media="(prefers-reduced-motion: reduce)" :srcset="current.imageSrc" />
            <img v-image-shimmer="current.animatedImageSrc" :src="current.animatedImageSrc"
              :alt="t('{name} 插畫', { name: current.title })" decoding="async" loading="lazy" draggable="false"
              @error="fallbackSkillImage($event, current.imageSrc, true)" />
          </picture>
          <img v-else-if="current.imageSrc" v-image-shimmer="current.imageSrc" :src="current.imageSrc"
            :alt="t('{name} 插畫', { name: current.title })" decoding="async" loading="lazy" draggable="false" />
        </div>
      </div>
      <p v-else>{{ current.description }}</p>
      <p v-for="(line, index) in current.lines" :key="index">{{ line }}</p>
      <template v-if="current.groups">
        <p v-if="current.note" class="es2-monster-note">{{ current.note }}</p>
        <section v-for="group in current.groups" :key="group.id" class="es2-monster-dossier" :data-monster-group="group.id">
          <h3 v-if="group.title">{{ group.title }}</h3>
          <h4>{{ t('魔物基礎數值') }}</h4>
          <Es2StatStrip :values="group.stats.map(stat => ({ ...stat, id: stat.label }))" kind="monster" :label="t('魔物基礎數值')" show-names />
          <h4>{{ t('魔物招式') }}</h4>
          <Es2SkillSummary v-for="skill in group.skills" :key="skill.id" class="es2-hero-detail-special es2-monster-skill"
             :data-monster-skill="skill.id" :icon="loadedIcons[motionKey(group.id, skill.id)] ?? skill.icon"
            :data-archive-motion-key="skill.animatedIcon ? motionKey(group.id, skill.id) : undefined"
            :animated-icon="playingMotion === motionKey(group.id, skill.id) ? skill.animatedIcon : undefined"
            :role="skill.animatedIcon && !still ? 'button' : undefined" :tabindex="skill.animatedIcon && !still ? 0 : undefined"
            :data-ui-sfx="skill.animatedIcon && !still ? 'change' : undefined"
            :aria-pressed="skill.animatedIcon && !still ? pinnedMotion === motionKey(group.id, skill.id) : undefined"
            @pointerenter="skill.animatedIcon && hoverMotion($event, motionKey(group.id, skill.id))"
            @pointerleave="leaveMotion(motionKey(group.id, skill.id))"
            @click="skill.animatedIcon && toggleMotion(motionKey(group.id, skill.id))"
            @keydown.enter.prevent.stop="skill.animatedIcon && keyToggleMotion($event, motionKey(group.id, skill.id))"
            @keydown.space.prevent.stop="skill.animatedIcon && keyToggleMotion($event, motionKey(group.id, skill.id))"
            :keep-icon-slot-on-error="!!skill.animatedIcon" :title="skill.title" :description="skill.description" :detail="skill.detail"
            :style="group.color ? { '--es2-special-accent': group.color } : undefined" />
        </section>
      </template>
    </div>
  </Es2DetailSurface>
</template>

<style scoped>
.es2-monster-dossier-intro { display:grid; gap:10px; min-width:0; }
.es2-archive-motion-picture { display:grid; place-items:center; width:100%; height:100%; min-width:0; min-height:0; }
.es2-archive-motion-picture img { display:block; width:100%; height:100%; min-height:0; object-fit:contain; }
.es2-monster-skill[role="button"] { cursor:pointer; }
.es2-monster-skill[role="button"]:focus-visible { outline:2px solid #edcf97; outline-offset:2px; }
@media (orientation:landscape) and (max-height:480px) {
  .es2-monster-dossier-intro { grid-template-columns:minmax(0,1fr) 68px; align-items:center; }
  .es2-monster-dossier-intro > .es2-archive-art { height:68px; }
}
</style>
