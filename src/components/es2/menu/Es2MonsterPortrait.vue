<script lang="ts">
import { isEnemyMonster, isEvolvedMonster, isFactionMonster, isNamedBoss, type EnemyMonsterId, type MonsterId } from '../../../game/monster-catalog'
import type { ChapterBossId } from '../../../game/content/chapters/encounter'
import { evolvedMonsterPortrait } from '../../../game/render/es2/evolved-monster-art'
import { factionVariantArtworkUrl } from '../../../game/render/es2/production-factions'

type Portrait = { src: string; columns?: number; rows?: number }
type Candidate = { value?: Portrait; ready: Promise<Portrait | undefined> }
// Share the outcome between the grid and the details dialog. A cached portrait
// can then be displayed on the *first* render, with no stale frame in between.
const candidates = new Map<EnemyMonsterId, Candidate>()

async function resolveCandidate(id: EnemyMonsterId): Promise<Portrait | undefined> {
  if (isEvolvedMonster(id)) {
    const portrait = await evolvedMonsterPortrait(id)
    if (portrait) return { src: portrait }
    const src = await factionVariantArtworkUrl(id)
    return src ? { src, columns: 6, rows: 1 } : undefined
  }
  if (isFactionMonster(id)) {
    const { resolveFactionLivingReviewPortrait } = await import('../../../game/render/es2/faction-living-review')
    return resolveFactionLivingReviewPortrait(id)
  }
  if (id === 'bat') {
    const { resolveBatLivingReviewPortrait } = await import('../../../game/render/bat-native-living-review')
    const src = await resolveBatLivingReviewPortrait()
    return src ? { src } : undefined
  }
  if (id === 'golem') {
    const { resolveGolemLivingReviewPortrait } = await import('../../../game/render/golem-native-living-review')
    const src = await resolveGolemLivingReviewPortrait()
    return src ? { src } : undefined
  }
}

function candidateFor(id: EnemyMonsterId): Candidate {
  const cached = candidates.get(id)
  if (cached) return cached
  const entry: Candidate = { ready: resolveCandidate(id).then(value => (entry.value = value)).catch(() => undefined) }
  candidates.set(id, entry)
  return entry
}
</script>
<script setup lang="ts">
import { computed, inject, onMounted, onBeforeUnmount, shallowRef, watchEffect } from 'vue'
import { ART_URLS } from '../../../game/art'
import { tallyStillKey } from '../../shared/number-tally'
import { FACTION_MASTER_URLS } from '../../../game/render/es2/production-factions'
import { WORLD_ART } from '../../../game/render/es2/production-world'
import { resolveLegacyBossPortraitUrl } from '../../../game/render/legacy-boss-art'
import { t } from '../../../i18n'
import { vImageShimmer } from '../../shared/image-shimmer'
import { measureMonsterPortrait } from './monster-portrait-fit'

const props = defineProps<{ id: Exclude<MonsterId, ChapterBossId>; label: string }>()
const reviewed = shallowRef<Portrait>()
// An asynchronously resolved image belongs to one identity, not the component
// instance. Reusing a card must never lend that image to its next monster.
const reviewedId = shallowRef<EnemyMonsterId>()
const surface = shallowRef<HTMLElement | null>(null)
if (import.meta.env.PROD || (import.meta.env.DEV && typeof window !== 'undefined' && (() => {
  const query = new URLSearchParams(window.location.search)
  return query.get('es4HeroRigQa') === '1' && query.get('es4BossRigManualQa') !== '1'
})())) {
  // The menu provides the user's effective preference (including system changes).
  const still = inject(tallyStillKey, undefined)
  // A grid can contain ten large sources. Decode only the rows near the
  // scroll viewport, rather than allocating all textures on opening the menu.
  const near = shallowRef(typeof IntersectionObserver === 'undefined')
  if (!near.value) {
    let observer: IntersectionObserver | undefined
    onMounted(() => {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          near.value = true
          observer?.disconnect()
        }
      }, { rootMargin: '96px' })
      if (surface.value) observer.observe(surface.value)
    })
    onBeforeUnmount(() => observer?.disconnect())
  }
  watchEffect(onInvalidate => {
    const id = props.id
    if (!isEnemyMonster(id) || isEvolvedMonster(id)) return
    reviewedId.value = id
    reviewed.value = undefined
    if (still?.value ?? (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) return
    if (!candidates.has(id) && !near.value) return
    const candidate = candidateFor(id)
    if (candidate.value) { reviewed.value = candidate.value; return }
    let live = true
    onInvalidate(() => { live = false })
    void candidate.ready.then(value => { if (live) reviewed.value = value })
  })
}
watchEffect(onInvalidate => {
  const id = props.id
  if (!isEvolvedMonster(id)) return
  reviewedId.value = id
  let live = true
  onInvalidate(() => { live = false })
  const candidate = candidateFor(id)
  reviewed.value = candidate.value
  void candidate.ready.then(value => { if (live) reviewed.value = value })
})
const nativeBossPortrait = shallowRef<{ id: MonsterId; src: string }>()
watchEffect(onInvalidate => {
  const id = props.id
  if (import.meta.env.VITE_ES5_EDITION !== '1' || (id !== 'boss' && !isNamedBoss(id))) return
  let live = true
  onInvalidate(() => { live = false })
  const request = id === 'boss' ? resolveLegacyBossPortraitUrl()
    : import('../../../game/render/es2/named-boss-native').then(module => module.namedBossPortrait(id))
  void request.then(src => { if (live && src) nativeBossPortrait.value = { id, src } }).catch(() => { /* Keep the same Boss fallback. */ })
})
const portrait = computed<Portrait | undefined>(() => {
  if (reviewed.value && reviewedId.value === props.id) return reviewed.value
  const id = props.id
  if (isEvolvedMonster(id)) return
  if (nativeBossPortrait.value?.id === id) return { src: nativeBossPortrait.value.src }
  if (isNamedBoss(id)) return { src: WORLD_ART.bosses[id], columns: 3, rows: 1 }
  if (!isFactionMonster(id)) {
    return { src: ART_URLS[id === 'warlock' ? 'wizard' : id] }
  }
  const master = FACTION_MASTER_URLS[id]
  return {
    src: master ?? WORLD_ART.enemies[id].body,
    columns: master ? 3 : 6,
    rows: master ? 2 : 1,
  }
})
const measured = shallowRef<{ src: string; style: ReturnType<typeof measureMonsterPortrait> }>()
const fit = computed(() => measured.value?.src === portrait.value?.src ? measured.value?.style : undefined)
const shimmer = computed(() => {
  const frame = portrait.value
  if (frame) return {
    src: frame.src,
    onLoad(image: HTMLImageElement) {
      measured.value = { src: frame.src, style: measureMonsterPortrait(image, frame.columns, frame.rows) }
    },
  }
})
const atlasStyle = computed(() => {
  const frame = portrait.value
  if (frame?.columns) return {
    backgroundImage: `url(${frame.src})`,
    backgroundSize: `${frame.columns * 100}% ${(frame.rows ?? 1) * 100}%`,
    backgroundPosition: 'left top',
  }
})
const label = computed(() => t('{name} 插畫', { name: t(props.label) }))
</script>
<template>
  <span v-if="atlasStyle" ref="surface" v-image-shimmer="shimmer" data-monster-portrait class="es2-archive-atlas" role="img"
    :data-monster-portrait-fit="fit ? '' : undefined" :aria-label="label" :style="[atlasStyle, fit]" />
  <img v-else-if="portrait" ref="surface" v-image-shimmer="shimmer" data-monster-portrait :class="{ 'es2-warlock-portrait': id === 'warlock' }"
    :data-monster-portrait-fit="fit ? '' : undefined" :style="fit" :src="portrait.src" :alt="label" loading="lazy" decoding="async" />
</template>
