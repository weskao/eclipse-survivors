<script setup lang="ts">
import { ref, watchPostEffect } from 'vue'
import type { ChapterBossId } from '../../../game/content/chapters/encounter'
import { t } from '../../../i18n'

const props = defineProps<{ id: ChapterBossId; label: string }>()
const canvas = ref<HTMLCanvasElement>()
const ready = ref(false)
watchPostEffect(onCleanup => {
  const target = canvas.value
  const id = props.id
  ready.value = false
  if (!target || !import.meta.env.DEV) return
  let live = true
  let observer: IntersectionObserver | undefined
  onCleanup(() => { live = false; observer?.disconnect() })
  const paint = async () => {
    try {
      const ctx = target.getContext('2d')
      if (!ctx) return
      ctx.clearRect(0, 0, target.width, target.height)
      const { loadChapterBattleArt } = await import('../../../game/content/chapters/art-admission')
      if (!live) return
      const art = await loadChapterBattleArt(id, true)
      try {
        if (live) ready.value = art.paint(ctx, 290, 382, { clip: 'idle', progress: 0, phase: 1, left: false, flash: false })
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
  <canvas ref="canvas" width="580" height="470" role="img" :aria-label="t('{name} 插畫', { name: t(label) })"
    class="es5-chapter-archive-portrait" data-monster-portrait :data-es5-portrait-ready="ready ? '' : undefined" />
</template>

<style scoped>
.es5-chapter-archive-portrait{display:block;width:100%;height:100%;min-width:0;min-height:0;object-fit:contain}
</style>
