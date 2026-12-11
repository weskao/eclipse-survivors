<script setup lang="ts">
import { ref, shallowRef, watchPostEffect } from 'vue'
import type { ChapterBossId } from '../../../game/content/chapters/encounter'
import { t } from '../../../i18n'
import { measureMonsterPortrait } from './monster-portrait-fit'

const props = defineProps<{ id: ChapterBossId; label: string }>()
// Compose the original rig parts at a higher raster density for the tighter framing.
const rasterScale = 1.5
const canvas = ref<HTMLCanvasElement>()
const ready = ref(false)
const fit = shallowRef<ReturnType<typeof measureMonsterPortrait>>()
watchPostEffect(onCleanup => {
  const target = canvas.value
  const id = props.id
  ready.value = false
  fit.value = undefined
  if (!target || (!import.meta.env.DEV && import.meta.env.VITE_ES5_EDITION !== '1')) return
  let live = true
  let observer: IntersectionObserver | undefined
  onCleanup(() => { live = false; observer?.disconnect() })
  const paint = async () => {
    try {
      const ctx = target.getContext('2d')
      if (!ctx) return
      ctx.setTransform(rasterScale, 0, 0, rasterScale, 0, 0)
      ctx.clearRect(0, 0, 580, 470)
      const { loadChapterBattleArt } = await import('../../../game/content/chapters/art-admission')
      if (!live) return
      const art = await loadChapterBattleArt(id, true)
      try {
        if (live && art.paint(ctx, 290, 382, { clip: 'idle', progress: 0, phase: 1, left: false, flash: false })) {
          fit.value = measureMonsterPortrait(target)
          ready.value = true
        }
      } finally { art.dispose() }
    } catch { /* Keep the labeled card readable if the art could not be loaded. */ }
  }
  if (typeof IntersectionObserver === 'undefined') void paint()
  else {
    observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      observer?.disconnect()
      void paint()
    }, { rootMargin: '96px' })
    observer.observe(target)
  }
})
</script>

<template>
  <canvas ref="canvas" :width="580 * rasterScale" :height="470 * rasterScale" role="img" :aria-label="t('{name} 插畫', { name: t(label) })"
    class="es5-chapter-archive-portrait" data-monster-portrait :data-es5-portrait-ready="ready ? '' : undefined"
    :data-monster-portrait-fit="fit ? '' : undefined" :style="fit" />
</template>

<style scoped>
.es5-chapter-archive-portrait{display:block;width:100%;height:100%;min-width:0;min-height:0;object-fit:contain}
</style>
