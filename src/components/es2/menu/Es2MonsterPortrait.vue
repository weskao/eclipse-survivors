<script lang="ts">
import { isEvolvedMonster, isFactionMonster, type EnemyMonsterId } from '../../../game/monster-catalog'

type Portrait = { src: string; size?: string }
type Candidate = { value?: Portrait; ready: Promise<Portrait | undefined> }
// Share the outcome between the grid and the details dialog. A cached portrait
// can then be displayed on the *first* render, with no stale frame in between.
const candidates = new Map<EnemyMonsterId, Candidate>()

async function resolveCandidate(id: EnemyMonsterId): Promise<Portrait | undefined> {
  if (!import.meta.env.DEV) return
  if (isEvolvedMonster(id)) {
    const { factionVariantArtworkUrl } = await import('../../../game/render/es2/production-factions')
    const src = await factionVariantArtworkUrl(id)
    return src ? { src, size: '600% 100%' } : undefined
  }
  if (isFactionMonster(id)) {
    const { resolveFactionLivingReviewPortrait } = await import('../../../game/render/es2/faction-living-review')
    const grid = await resolveFactionLivingReviewPortrait(id)
    return grid && { src: grid.src, size: grid.columns * 100 + '% ' + grid.rows * 100 + '%' }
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
import { t } from '../../../i18n'
import { vImageShimmer } from '../../shared/image-shimmer'

const props = defineProps<{ id: EnemyMonsterId; label: string }>()
const reviewed = shallowRef<Portrait>()
const surface = shallowRef<HTMLElement | null>(null)
if (import.meta.env.DEV && typeof window !== 'undefined') {
  const query = new URLSearchParams(window.location.search)
  if (query.get('es4HeroRigQa') === '1' && query.get('es4BossRigManualQa') !== '1') {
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
      if (isEvolvedMonster(id)) return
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
}
watchEffect(onInvalidate => {
  const id = props.id
  if (!isEvolvedMonster(id)) return
  let live = true
  onInvalidate(() => { live = false })
  const candidate = candidateFor(id)
  reviewed.value = candidate.value
  void candidate.ready.then(value => { if (live) reviewed.value = value })
})
const portrait = computed<Portrait | undefined>(() => {
  if (reviewed.value) return reviewed.value
  const id = props.id
  if (isEvolvedMonster(id)) return
  if (!isFactionMonster(id)) {
    return { src: ART_URLS[id === 'warlock' ? 'wizard' : id] }
  }
  const master = FACTION_MASTER_URLS[id]
  return {
    src: master ?? WORLD_ART.enemies[id].body,
    size: master ? '300% 200%' : '600% 100%',
  }
})
const label = computed(() => t('{name} 插畫', { name: t(props.label) }))
</script>
<template>
  <span v-if="portrait?.size" ref="surface" v-image-shimmer="portrait.src" data-monster-portrait class="es2-archive-atlas" role="img"
    :aria-label="label" :style="{ backgroundImage: 'url(' + portrait.src + ')', backgroundSize: portrait.size, backgroundPosition: 'left top' }" />
  <img v-else-if="portrait" ref="surface" v-image-shimmer="portrait.src" data-monster-portrait :class="{ 'es2-warlock-portrait': id === 'warlock' }"
    :src="portrait.src" :alt="label" loading="lazy" decoding="async" />
</template>
