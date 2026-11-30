<script setup lang="ts">
import { t } from '../../../i18n'
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import type { AccessibilityPreferences } from '../../../game/content/accessibility/preferences'
import { joystickVector } from '../../../game/content/accessibility/joystick'

const props = withDefaults(defineProps<{
  active: boolean
  blocked?: boolean
  /** Keep an existing movement contact during a frozen reward picker. */
  retain?: boolean
  preferences: Readonly<AccessibilityPreferences>
}>(), { blocked: false, retain: false })
const emit = defineEmits<{ stick: [value: { x: number; y: number } | null]; dash: [] }>()

const pad = shallowRef<HTMLDivElement | null>(null)
const knob = shallowRef({ x: 0, y: 0 })
const pressed = shallowRef(false)
const usable = computed(() => props.active && !props.blocked)
const knobTransform = computed(() =>
  'translate(-50%, -50%) translate(' + knob.value.x + 'px,' + knob.value.y + 'px)')
let activePointer: number | null = null
let activePointerType = ''
let captureTarget: Element | null = null
const floating = shallowRef<{ x: number; y: number; size: number } | null>(null)

function cancelStick(): void {
  if (activePointer === null) return
  const id = activePointer
  activePointer = null
  activePointerType = ''
  pressed.value = false
  knob.value = { x: 0, y: 0 }
  try { captureTarget?.releasePointerCapture(id) } catch { /* Unsupported or already released */ }
  captureTarget = null
  floating.value = null
  emit('stick', null)
}

function moveStick(event: PointerEvent): void {
  if ((!usable.value && !props.retain) || event.pointerId !== activePointer || !pad.value) return
  event.preventDefault()
  const rect = pad.value.getBoundingClientRect()
  const center = floating.value ?? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  const vector = joystickVector(event.clientX - center.x, event.clientY - center.y, floating.value?.size ?? rect.width)
  knob.value = { x: vector.knobX, y: vector.knobY }
  emit('stick', { x: vector.x, y: vector.y })
}

function downStick(event: PointerEvent): void {
  if (!usable.value || activePointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return
  event.preventDefault()
  event.stopPropagation()
  startStick(event, pad.value)
}

function startStick(event: PointerEvent, target: Element | null): void {
  activePointer = event.pointerId
  activePointerType = event.pointerType
  captureTarget = target
  pressed.value = true
  try { target?.setPointerCapture(event.pointerId) } catch { /* Still release via global cancellation */ }
  moveStick(event)
}

// Start anywhere on the unobstructed combat canvas. Offset the floating pad
// toward the screen centre so a held tap immediately moves in that direction.
function downCanvas(event: PointerEvent): void {
  if (!usable.value || activePointer !== null || !pad.value ||
    (event.pointerType !== 'touch' && event.pointerType !== 'pen') ||
    !(event.target instanceof HTMLCanvasElement) || event.target.id !== 'game') return
  const rect = event.target.getBoundingClientRect()
  const size = pad.value.getBoundingClientRect().width
  const vector = joystickVector(event.clientX - rect.left - rect.width / 2,
    event.clientY - rect.top - rect.height * 0.53, size)
  floating.value = { x: event.clientX - vector.knobX, y: event.clientY - vector.knobY, size }
  startStick(event, event.target)
}

function endStick(event: PointerEvent): void {
  if (event.pointerId === activePointer) cancelStick()
}
// WebKit can cancel the legacy touch stream too. Never clear another finger
// while contacts remain; pointercancel supplies the individual pointer identity.
function onTouchCancel(event: TouchEvent): void {
  if (activePointerType === 'touch' && !event.touches?.length) cancelStick()
}

function lostStick(event: PointerEvent): void {
  if (!props.retain) endStick(event)
}

// Pointer capture can fail in embedded browsers; keep dragging and release outside the pad.
function moveOutside(event: PointerEvent): void {
  if (event.target instanceof Node && pad.value?.contains(event.target)) return
  moveStick(event)
}

function onVisibilityChange(): void {
  if (document.hidden) cancelStick()
}

function triggerDash(): void {
  if (usable.value) emit('dash')
}

// A second thumb held on the joystick is not guaranteed a synthesized click on iOS.
let skipTouchClick = false
function pressDash(event: PointerEvent): void {
  if (event.pointerType !== 'touch' && event.pointerType !== 'pen') {
    skipTouchClick = false
    return
  }
  event.preventDefault()
  skipTouchClick = true
  triggerDash()
}

function clickDash(event: MouseEvent): void {
  if (skipTouchClick && event.detail > 0) {
    skipTouchClick = false
    return // Suppress the click synthesized after the touch pointerdown.
  }
  skipTouchClick = false
  triggerDash() // Native mouse, keyboard (detail=0), and assistive technology.
}

// Browser toolbar resize is not a finger release. Real orientation changes,
// geometry preferences and navigation still reset ownership.
watch(() => [props.active, props.blocked, props.retain], () => {
  if (!props.active || (props.blocked && !props.retain)) cancelStick()
}, { flush: 'post' })
watch(() => [props.preferences.touchScale, props.preferences.joystickSide,
  props.preferences.joystickBottom], cancelStick, { flush: 'sync' })

onMounted(() => {
  window.addEventListener('blur', cancelStick)
  window.addEventListener('orientationchange', cancelStick)
  window.addEventListener('pagehide', cancelStick)
  window.addEventListener('pointerdown', downCanvas, true)
  window.addEventListener('pointermove', moveOutside, true)
  window.addEventListener('pointerup', endStick, true)
  window.addEventListener('pointercancel', endStick, true)
  window.addEventListener('lostpointercapture', lostStick, true)
  window.addEventListener('touchcancel', onTouchCancel, true)
  document.addEventListener('visibilitychange', onVisibilityChange)
})
onBeforeUnmount(() => {
  cancelStick()
  window.removeEventListener('blur', cancelStick)
  window.removeEventListener('orientationchange', cancelStick)
  window.removeEventListener('pagehide', cancelStick)
  window.removeEventListener('pointerdown', downCanvas, true)
  window.removeEventListener('pointermove', moveOutside, true)
  window.removeEventListener('pointerup', endStick, true)
  window.removeEventListener('pointercancel', endStick, true)
  window.removeEventListener('lostpointercapture', lostStick, true)
  window.removeEventListener('touchcancel', onTouchCancel, true)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
</script>

<template>
  <div
    class="es2-mobile-controls"
    :data-active="usable"
    :data-retain="active && retain"
    :data-side="preferences.joystickSide"
    :style="{ '--es2-touch-scale': preferences.touchScale, '--es2-stick-offset': preferences.joystickBottom + 'px' }"
    :aria-hidden="!usable"
    @contextmenu.prevent
  >
    <div
      ref="pad"
      data-testid="es2-stick"
      class="es2-stick"
      :class="{ pressed, floating: !!floating }"
      :style="floating ? { left: floating.x + 'px', top: floating.y + 'px', width: floating.size + 'px' } : undefined"
      role="group"
      :aria-label="t('虛擬方向搖桿，鍵盤仍可使用方向鍵或 WASD')"
      @pointerdown="downStick"
      @pointermove="moveStick"
      @pointerup="endStick"
      @pointercancel="endStick"
      @touchcancel="onTouchCancel"
      @lostpointercapture="lostStick"
    >
      <div class="es2-stick-ring" aria-hidden="true"></div>
      <div class="es2-stick-knob" aria-hidden="true" :style="{ transform: knobTransform }"></div>
    </div>
    <button
      data-testid="es2-dash"
      class="es2-dash"
      type="button"
      :aria-label="t('衝刺，鍵盤可用空白鍵')"
      :disabled="!usable"
      @keydown.space.stop
      @keyup.space.stop
      @pointerdown="pressDash"
      @click.stop="clickDash"
    ><span aria-hidden="true">✧</span> {{ t("衝刺") }}</button>
  </div>
</template>

<style scoped>
.es2-mobile-controls {
  --es2-touch-scale: 1;
  --es2-stick-offset: 30px;
  position: fixed;
  z-index: 3;
  left: max(12px, env(safe-area-inset-left));
  right: max(12px, env(safe-area-inset-right));
  bottom: calc(env(safe-area-inset-bottom) + 24px);
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: end;
  gap: clamp(12px, 4vw, 32px);
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
.es2-mobile-controls[data-active="false"] { display: none; }
.es2-mobile-controls[data-active="false"][data-retain="true"] { display: grid; opacity: 0; }
.es2-mobile-controls[data-active="false"][data-retain="true"] > * { pointer-events: none; }
.es2-stick, .es2-dash {
  box-sizing: border-box;
  touch-action: none;
  pointer-events: auto;
  -webkit-tap-highlight-color: transparent;
}
.es2-stick {
  position: relative;
  grid-column: 1;
  grid-row: 1;
  justify-self: start;
  width: min(calc(122px * var(--es2-touch-scale)), 100%);
  aspect-ratio: 1;
  border: 2px solid #dac191;
  border-radius: 50%;
  background: radial-gradient(circle, #34485dc9, #0f192cdd 76%);
  box-shadow: inset 0 0 22px #000a, 0 0 0 6px #d4ba8a24, 0 6px 18px #0009;
  cursor: grab;
  transform: translateY(calc(24px - var(--es2-stick-offset)));
}
.es2-stick.floating { position: fixed; transform: translate(-50%, -50%); }
.es2-stick.pressed {
  border-color: #fff2cb;
  background: radial-gradient(circle, #4b6480e8, #152139eb 76%);
  cursor: grabbing;
}
.es2-stick-ring {
  position: absolute;
  inset: 17%;
  border: 1px solid #d7d3ba66;
  border-radius: 50%;
  pointer-events: none;
}
.es2-stick-knob {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 30%;
  aspect-ratio: 1;
  border: 2px solid #fff1c9;
  border-radius: 50%;
  background: linear-gradient(155deg, #98abb9, #344358);
  box-shadow: inset 0 2px 6px #fff3, 0 5px 13px #0009;
  pointer-events: none;
}
.es2-dash {
  grid-column: 2;
  grid-row: 1;
  justify-self: end;
  width: min(calc(82px * var(--es2-touch-scale)), 100%);
  aspect-ratio: 1;
  padding: 3px;
  border: 2px solid #e3bd7e;
  border-radius: 50%;
  background: radial-gradient(circle at 33% 25%, #6c6473, #2a2d3c 65%, #151821);
  box-shadow: 0 0 0 5px #d6b17824, 0 7px 17px #000b;
  color: #fff0cf;
  font: 800 clamp(11px, 2.6vw, 15px)/1.3 var(--es2-font-numeric), system-ui, sans-serif;
  text-shadow: 0 1px 5px #000c;
}
.es2-dash span { display: block; color: #f4c67b; font-size: 18px; }
.es2-dash:active:not(:disabled) { background: #66513a; }
.es2-dash:disabled { opacity: .35; pointer-events: none; }
.es2-stick:focus-visible, .es2-dash:focus-visible {
  outline: 3px solid #fff1bf;
  outline-offset: 5px;
}
.es2-mobile-controls[data-side="right"] .es2-stick { grid-column: 2; justify-self: end; }
.es2-mobile-controls[data-side="right"] .es2-dash { grid-column: 1; justify-self: start; }
@media (max-height: 440px) {
  .es2-mobile-controls { bottom: max(5px, env(safe-area-inset-bottom)); }
  .es2-stick { width: min(calc(122px * var(--es2-touch-scale)), max(44px, 23dvh), 100%); }
  .es2-dash { width: min(calc(82px * var(--es2-touch-scale)), max(44px, 21dvh), 100%); }
}
@media (prefers-reduced-motion: reduce) {
  .es2-stick, .es2-dash { animation: none; transition: none; }
}
</style>
