<script setup lang="ts">
import { es5UiEnabled } from '../../../game/audio/es5-interface'
import { t } from '../../../i18n'
import type { RunModeId } from '../../../meta/types'
import { upgradeKeyIndex } from '../../../game/input'
import { nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
const props = withDefaults(defineProps<{
  active: boolean; title: string; subtitle?: string; dismissible?: boolean; cancelBlocked?: boolean; modeTheme?: RunModeId
  wide?: boolean; bodyFocusable?: boolean; managedDismiss?: boolean; variant?: 'default' | 'choice' | 'settings' | 'result'; tone?: 'neutral' | 'legendary' | 'victory' | 'defeat'
}>(), { dismissible: true, wide: false, variant: 'default', tone: 'neutral' })
const emit = defineEmits<{ cancel: []; shortcut: [event: KeyboardEvent] }>()
const headingId = useId()
const dialog = ref<HTMLElement | null>(null)
let previousFocus: HTMLElement | null = null
const focusable = (): HTMLElement[] => Array.from(dialog.value?.querySelectorAll<HTMLElement>(
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
) ?? []).filter(element => element.tabIndex >= 0 && element.getAttribute('aria-hidden') !== 'true')
async function focusIn(): Promise<void> {
  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  await nextTick()
  // Combat dialogs must not focus an action while a gameplay key is held.
  if (props.active) (props.variant === 'result' || props.variant === 'choice' ? dialog.value : focusable()[0] ?? dialog.value)?.focus()
}
function restoreFocus(): void {
  if (previousFocus?.isConnected) previousFocus.focus()
  previousFocus = null
}
// Choice dialogs allow physical number shortcuts only. Suppress browser activation,
// scrolling and focus navigation, but let keyup reach the engine to release held controls.
function onKeyup(event: KeyboardEvent): void {
  if (props.active && props.variant === 'choice') event.preventDefault()
}
function onKeydown(event: KeyboardEvent): void {
  if (!props.active) return
  if (props.variant === 'choice') {
    event.preventDefault()
    event.stopImmediatePropagation()
    if (upgradeKeyIndex(event.code) >= 0) emit('shortcut', event)
    return
  }
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopImmediatePropagation()
    dismiss(true)
    return
  }
  if (event.key === 'Tab') {
    const controls = focusable()
    if (!controls.length) { event.preventDefault(); dialog.value?.focus() }
    else {
      const first = controls[0]!
      const last = controls[controls.length - 1]!
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.value || !dialog.value?.contains(document.activeElement))) {
        event.preventDefault(); last.focus()
      } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog.value || !dialog.value?.contains(document.activeElement))) {
        event.preventDefault(); first.focus()
      }
    }
    event.stopPropagation()
    return
  }
  // Horizontal arrows never navigate dialog choices; editable controls keep native behavior.
  if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') &&
    !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement ||
      (event.target instanceof HTMLElement && event.target.isContentEditable))) {
    event.preventDefault()
    event.stopPropagation()
    return
  }
  // The engine listens on window; stop modal keystrokes at document.
  event.stopPropagation()
  emit('shortcut', event)
}
function dismiss(nonButton: boolean): void {
  if (!props.dismissible || props.cancelBlocked) return
  if (nonButton && props.variant !== 'settings' && !props.managedDismiss && es5UiEnabled())
    dialog.value?.dispatchEvent(new Event('es5-ui-dismiss', { bubbles: true }))
  emit('cancel')
}
let backdropPointer: number | null = null
let backdropReleased = false
function clearBackdropPress(): void {
  backdropPointer = null
  backdropReleased = false
}
function onBackdropPointerDown(event: PointerEvent): void {
  clearBackdropPress()
  if (event.target === event.currentTarget && event.button === 0 && event.isPrimary &&
    props.dismissible && !props.cancelBlocked) backdropPointer = event.pointerId
}
function onBackdropPointerUp(event: PointerEvent): void {
  const onBackdrop = event.target === event.currentTarget &&
    (event.pointerType !== 'touch' || document.elementFromPoint(event.clientX, event.clientY) === event.currentTarget)
  backdropReleased = event.pointerId === backdropPointer && onBackdrop
  backdropPointer = null
}
function onBackdropClick(event: MouseEvent): void {
  // Keep the overlay through the complete gesture; an unfinished press must
  // never expose a different game control underneath the release.
  const completed = backdropReleased && event.target === event.currentTarget
  clearBackdropPress()
  if (completed) dismiss(true)
}
watch(() => props.active, active => {
  clearBackdropPress()
  if (active) void focusIn(); else restoreFocus()
}, { flush: 'post' })
onMounted(() => {
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('keyup', onKeyup)
  if (props.active) void focusIn()
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('keyup', onKeyup)
  restoreFocus()
})
</script>
<template>
  <Teleport to="body">
    <div v-if="active" class="es2-backdrop" :class="{ 'es2-backdrop-preferences': variant === 'settings', 'es2-backdrop-result': variant === 'result' }" :data-es2-dialog-dismiss-surface="dismissible && !cancelBlocked ? '' : undefined" @pointerdown.capture="onBackdropPointerDown" @pointerdown.self.stop @pointerup.capture="onBackdropPointerUp" @pointercancel.capture="clearBackdropPress" @click.stop="onBackdropClick">
      <section ref="dialog" class="es2-dialog" data-es5-audio-dismiss :data-es2-mode-theme="modeTheme" :class="[`es2-tone-${tone}`, { 'es2-dialog-wide': wide, 'es2-dialog-choice': variant === 'choice', 'es2-dialog-preferences': variant === 'settings', 'es2-dialog-result': variant === 'result' }]"
        role="dialog" aria-modal="true" :aria-labelledby="headingId" tabindex="-1" @pointerdown.stop>
        <header class="es2-dialog-header">
          <div><span class="es2-eyebrow">✦ ECLIPSE SURVIVORS ✦</span><h2 :id="headingId" :class="{ 'es2-dialog-title-with-leading': $slots['title-leading'] }"><slot name="title-leading" /><span v-if="$slots['title-leading']">{{ title }}</span><template v-else>{{ title }}</template></h2><p v-if="subtitle">{{ subtitle }}</p></div>
          <div class="es2-dialog-header-actions"><slot name="header-actions" /><button v-if="dismissible" type="button" class="es2-close" :data-ui-sfx="(variant === 'settings' || managedDismiss) && es5UiEnabled() ? 'managed' : 'back'" :disabled="cancelBlocked" :aria-label="t('關閉對話視窗')" @click="dismiss(false)">×</button></div>
        </header>
        <slot name="before-body" />
        <div class="es2-dialog-body" :tabindex="bodyFocusable ? 0 : undefined" :role="bodyFocusable ? 'region' : undefined" :aria-label="bodyFocusable ? title : undefined"><slot /></div>
        <footer v-if="$slots.actions" class="es2-dialog-actions"><slot name="actions" /></footer>
      </section>
    </div>
  </Teleport>
</template>
