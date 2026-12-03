<script setup lang="ts">
import { ref, watchPostEffect } from 'vue'
import { t } from '../../../i18n'
import Es2Dialog from './Es2Dialog.vue'
import type { RunModeId } from '../../../meta/types'

const props = defineProps<{ active: boolean; title: string; subtitle?: string; anchor: HTMLElement | null; tooltipId: string; modeTheme?: RunModeId; resultSkill?: boolean; reading?: boolean }>()
const emit = defineEmits<{ cancel: []; hold: []; leave: [] }>()
const panel = ref<HTMLElement | null>(null)
const interactive=ref(false)
const position = ref({ left: '0px', top: '0px', visibility: 'hidden' as const } as { left: string; top: string; visibility: 'hidden' | 'visible' })
watchPostEffect(onCleanup => {
  const el = panel.value
  const anchor = props.anchor
  const resultSkill = props.resultSkill, reading = props.reading
  if (!el || !anchor) return
  const place = () => {
    const a = anchor.getBoundingClientRect()
    const board = anchor.closest(resultSkill ? '.es2-result-skills' : '.es2-hero-section, .es2-mode-grid, .es2-archive-grid')
    const boardRect = board?.getBoundingClientRect() ?? a
    const edge = 12, gap = 10
    const vw = document.documentElement.clientWidth
    // A hover dossier must never intercept the fixed expedition action dock.
    const dock = resultSkill ? anchor.closest('.es2-dialog-result')?.querySelector('.es2-dialog-actions') : anchor.closest('.es2-menu')?.querySelector('.es2-menu-action-bar')
    const viewportHeight = document.documentElement.clientHeight
    const dockTop = dock?.getBoundingClientRect().top ?? viewportHeight
    const vh = dockTop > edge * 2 ? Math.min(viewportHeight, dockTop) : viewportHeight
    const clamp = (v: number, max: number) => Math.max(edge, Math.min(v, Math.max(edge, max)))
    const preferredWidth = Math.max(0, Math.min(340, vw - edge * 2))
    if (resultSkill) {
      // The same archive dossier, placed outside the skill strip where possible.
      // A short landscape viewport may need a scrollable overlay above the dock.
      const sideLeft = Math.max(0, boardRect.left - edge - gap)
      const sideRight = Math.max(0, vw - edge - boardRect.right - gap)
      const above = Math.max(0, boardRect.top - edge - gap)
      const below = Math.max(0, vh - edge - boardRect.bottom - gap)
      const side = Math.max(sideLeft, sideRight) >= Math.min(260, preferredWidth)
      const useLeft = sideLeft >= sideRight, useAbove = above >= below
      const space = Math.max(above, below)
      const overlay = !side && space < (reading ? 150 : 100)
      el.style.boxSizing = 'border-box'
      el.style.maxWidth = (side ? Math.min(preferredWidth, Math.max(sideLeft, sideRight)) : preferredWidth) + 'px'
      el.style.maxHeight = Math.max(0, side || overlay ? vh - edge * 2 : space) + 'px'
      const p = el.getBoundingClientRect()
      const x = side ? (useLeft ? boardRect.left - gap - p.width : boardRect.right + gap) : a.left + (a.width - p.width) / 2
      const y = side ? a.top : overlay ? vh - edge - p.height : useAbove ? boardRect.top - gap - p.height : boardRect.bottom + gap
      interactive.value = !!reading || !overlay
      position.value = { left: clamp(x, vw - p.width - edge) + 'px', top: clamp(y, vh - p.height - edge) + 'px', visibility: 'visible' }
      return
    }
    const right = Math.max(0, vw - edge - a.right - gap)
    const left = Math.max(0, a.left - gap - edge)
    const above = Math.max(0, a.top - gap - edge)
    const below = Math.max(0, vh - edge - a.bottom - gap)
    // Shrink the scrollable panel to the available side before falling back
    // vertically. Clamping a full-size panel after placement can cover its own
    // trigger (especially at 200% zoom), making the card impossible to hover.
    const outsideRight = Math.max(0, vw - edge - boardRect.right - gap)
    const outsideLeft = Math.max(0, boardRect.left - gap - edge)
    const outside = outsideRight >= preferredWidth || outsideLeft >= preferredWidth
    const side = outside ? (outsideRight >= preferredWidth ? 'right' : 'left') : right >= preferredWidth || (left < preferredWidth && right >= left) ? 'right' : 'left'
    const sideWidth = outside ? (side === 'right' ? outsideRight : outsideLeft) : side === 'right' ? right : left
    const vertical = sideWidth < Math.min(160, preferredWidth) && Math.max(above, below) > 0
    const useBelow = below >= above
    el.style.boxSizing = 'border-box'
    el.style.maxWidth = Math.max(0, vertical ? preferredWidth : Math.min(preferredWidth, sideWidth)) + 'px'
    el.style.maxHeight = Math.max(0, vertical ? (useBelow ? below : above) : vh - edge * 2) + 'px'
    const p = el.getBoundingClientRect()
    const boundary = outside ? boardRect : a
    const x = vertical ? a.left + (a.width - p.width) / 2 : side === 'right' ? boundary.right + gap : boundary.left - gap - p.width
    const y = vertical ? (useBelow ? a.bottom + gap : a.top - p.height - gap) : a.top
    const px=clamp(x,vw-p.width-edge),py=clamp(y,vh-p.height-edge)
    // Only enable pointer input if the entire panel is outside the card board.
    // The compact fallback must never steal another card's hit target.
    interactive.value=!!board && (px+p.width<=boardRect.left || px>=boardRect.right)
    position.value = { left: px + 'px', top: py + 'px', visibility: 'visible' }
  }
  place()
  const onScroll = (event: Event) => {
    if (!(event.target instanceof Node && el.contains(event.target))) place()
  }
  window.addEventListener('scroll', onScroll, true)
  window.addEventListener('resize',place)
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
  observer?.observe(el)
  onCleanup(() => {
    observer?.disconnect()
    window.removeEventListener('scroll', onScroll, true)
    window.removeEventListener('resize',place)
  })
})
</script>

<template>
  <Teleport v-if="active && anchor" to="body">
    <aside :id="tooltipId" ref="panel" class="es2-hover-details" :class="{ 'es2-hover-details--result': resultSkill }" data-es2-hover-details :data-result-skill-detail="resultSkill ? '' : undefined" :data-es2-interactive="interactive ? 'true' : undefined" :data-es2-mode-theme="modeTheme" role="tooltip"
      :style="position" @pointerenter="emit('hold')" @pointerleave="emit('leave')">
      <header class="es2-hover-details__header">
        <slot name="leading"><span class="es2-hover-details__seal" aria-hidden="true">✧</span></slot>
        <div><h2>{{ title }}</h2><p v-if="subtitle">{{ subtitle }}</p></div>
      </header>
      <div class="es2-hover-details__body"><slot /></div>
      <footer v-if="!resultSkill" class="es2-hover-details__hint"><span v-if="interactive">{{ t('可捲動預覽 ·') }} </span>{{ t('點擊資訊圖示查看完整內容') }}</footer>
    </aside>
  </Teleport>
  <Es2Dialog v-else body-focusable :active="active" :title="title" :subtitle="subtitle" :mode-theme="modeTheme" @cancel="emit('cancel')">
    <template v-if="$slots.leading" #title-leading><slot name="leading" /></template>
    <slot />
  </Es2Dialog>
</template>

<style scoped>
/* The hall dossier sits below ordinary dialogs; result skills need the same
   surface above the result modal, without inserting anything into its grid. */
.es2-hover-details--result{z-index:340;padding:10px 12px;}
.es2-hover-details--result .es2-hover-details__header{padding-bottom:6px;margin-bottom:6px;}
.es2-hover-details--result .es2-hover-details__header h2{font-size:1rem;}
</style>
