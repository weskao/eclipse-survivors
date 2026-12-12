import type { SfxCue } from '../types'

export const ES5_UI_CUES = ['tap', 'tab', 'inspect', 'back', 'change', 'confirm', 'deny', 'glint'] as const
export type Es5UiCue = typeof ES5_UI_CUES[number]
export const es5UiIndex = (cue: Es5UiCue): number => ES5_UI_CUES.indexOf(cue)
export const es5UiEnabled = () => import.meta.env.VITE_ES5_EDITION === '1' ||
  (import.meta.env.DEV && import.meta.env.VITE_ES5_INTEGRATED === '1')

type Layer = readonly [at: number, hz: number, decay: number, amount: number]
type Design = { seconds: number; peak: number; paper: number; metal: number; layers: readonly Layer[] }
// One palette, not one sample per button: bronze hardware, old parchment and
// a restrained mineral resonance. The intervals and transient shape identify actions.
const designs: Record<Es5UiCue, Design> = {
  tap:     { seconds: .100, peak: .20, paper: .17, metal: .40, layers: [[0, 710, 31, .62], [0, 1380, 72, .28]] },
  tab:     { seconds: .168, peak: .25, paper: .53, metal: .24, layers: [[.012, 540, 29, .43], [.036, 966, 24, .49]] },
  inspect: { seconds: .224, peak: .28, paper: .37, metal: .21, layers: [[.009, 385, 24, .42], [.045, 773, 17, .52], [.052, 1554, 31, .19]] },
  back:    { seconds: .154, peak: .22, paper: .50, metal: .16, layers: [[.005, 730, 34, .46], [.042, 411, 27, .52]] },
  change:  { seconds: .147, peak: .24, paper: .13, metal: .52, layers: [[0, 435, 41, .49], [.033, 921, 30, .64]] },
  confirm: { seconds: .40,  peak: .39, paper: .27, metal: .43, layers: [[0, 287, 18, .51], [.044, 575, 12, .58], [.089, 863, 13, .55], [.092, 1149, 18, .17]] },
  deny:    { seconds: .21,  peak: .24, paper: .22, metal: .23, layers: [[0, 360, 27, .56], [.036, 235, 24, .68], [.043, 522, 58, .15]] },
  glint:   { seconds: .086, peak: .11, paper: .08, metal: .06, layers: [[0, 1060, 62, .55], [0, 1780, 97, .18]] },
}

export function renderEs5UiFoley(cue: Es5UiCue, rate: number): Float32Array {
  const d = designs[cue], out = new Float32Array(Math.ceil(d.seconds * rate))
  const reflections = [Math.round(rate * .017), Math.round(rate * .031)]
  let random = (es5UiIndex(cue) + 3) * 7919, last = 0, filtered = 0, dc = 0, peak = 0
  for (let i = 0; i < out.length; i++) {
    const time = i / rate
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0
    const noise = random / 2147483648 - 1
    filtered += (noise - filtered) * .13
    const rustle = (filtered - last) * Math.exp(-time * 34) * (1 - Math.exp(-time * 240)) * d.paper
    last = filtered
    const strike = (noise - filtered) * (1 - Math.exp(-time * 1000)) * Math.exp(-time * 147) * d.metal
    let sum = rustle + strike
    for (const [at, hz, decay, amount] of d.layers) {
      const t = time - at
      if (t < 0) continue
      const phase = 2 * Math.PI * hz * t
      sum += (Math.sin(phase) + .20 * Math.sin(phase * 2.76) + .075 * Math.sin(phase * 5.13)) *
        (1 - Math.exp(-t * 445)) * Math.exp(-t * decay) * amount
    }
    for (const [k, offset] of reflections.entries()) if (i >= offset) sum += out[i - offset]! * (k === 0 ? .17 : -.085)
    dc += (sum - dc) * .007
    const tail = Math.min(1, (out.length - 1 - i) / (rate * .015))
    const value = (sum - dc) * tail * tail
    out[i] = value; peak = Math.max(peak, Math.abs(value))
  }
  if (peak > 0) for (let i = 0; i < out.length; i++) out[i] = out[i]! * d.peak / peak
  return out
}

export type UiSignal = [SfxCue, number?]
const inoperable = (control: HTMLElement) => control.matches(':disabled, [aria-disabled="true"]') ||
  !!control.closest('[inert], [hidden]')
const interfaceSignal = (cue: Es5UiCue): UiSignal => ['es5-ui', es5UiIndex(cue)]
export function resolveUiControl(control: HTMLElement, es5: boolean): UiSignal | null {
  if (inoperable(control)) return null
  const marked = control.dataset.uiSfx
  if (marked === 'silent' || marked === 'managed') return null
  if (marked === 'hall-inspect') return ['select', 1]
  if (marked === 'es5-gate') return ['scene', 5]
  if (!es5) return [marked === 'select' || marked === 'scene' || marked === 'pause' ? marked : 'ui']
  if (marked === 'sound-toggle') return null // accepted unmute owns its chirp
  const role = control.getAttribute('role')
  const nav = marked === 'tab' || role === 'tab' || control.matches('.es2-hall-links button, [data-monster-category]')
  const already = (nav || marked === 'select' || role === 'option') &&
    (control.matches('[aria-current="page"], [aria-selected="true"], [aria-pressed="true"]'))
  if (already) return null
  if (marked === 'pause') return ['pause']
  if (marked === 'back' || control.matches('.es2-close, [data-es2-return-lobby], [data-es2-info-close]')) return interfaceSignal('back')
  // Native details toggles after the click dispatch, so open means closing.
  if (marked === 'inspect' && control.matches('summary') && control.parentElement?.matches('details[open]')) return interfaceSignal('back')
  if (marked === 'scene' || marked === 'confirm') return interfaceSignal('confirm')
  if (nav) return interfaceSignal('tab')
  if (marked === 'change' || (role === 'switch' || role === 'checkbox')) return interfaceSignal('change')
  if (marked === 'inspect' || control.getAttribute('aria-haspopup') === 'dialog') return interfaceSignal('inspect')
  if (marked === 'select' || role === 'option') return interfaceSignal('tab')
  return interfaceSignal('tap')
}

/** Same delegated path for native mouse/touch/keyboard and for the detached
 * ES5 selectors. No audio element, game loop, or pointerdown note is created. */
export function attachUiFeedback(doc: Document, opts: {
  es5: boolean; wake(): void; play(...signal: UiSignal): void; scope?(control: HTMLElement): boolean
}): () => void {
  const controlFor = (target: EventTarget | null, selector: string) => {
    const control = target instanceof Element ? target.closest<HTMLElement>(selector) : null
    return control && !inoperable(control) && (!opts.scope || opts.scope(control)) ? control : null
  }
  const activate = (event: Event) => {
    const control = controlFor(event.target, opts.es5
      ? 'button, [role="option"], summary, article[data-es2-context-card][data-ui-sfx], [role="button"][data-ui-sfx]'
      : 'button, [role="option"]')
    if (!control || control.dataset.uiSfx === 'silent') return
    opts.wake()
    const signal = resolveUiControl(control, opts.es5)
    if (signal) opts.play(...signal)
  }
  const pointerover = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    const control = controlFor(event.target, 'button')
    if (!control || control.dataset.uiSfx === 'silent' ||
        (event.relatedTarget instanceof Node && control.contains(event.relatedTarget))) return
    if (control.closest('.hall-growth')) opts.play('hover', 1)
    else if (!opts.es5) opts.play('hover')
    // Quiet hover only where learning repeated selectable cards is useful.
    else if (control.matches('.es5-mode-card, [data-ui-sfx="tab"], [role="tab"], .es2-hall-links button'))
      opts.play(...interfaceSignal('glint'))
  }
  const dismiss = (event: Event) => {
    // Emitted synchronously only after a real non-button dismissal accepts the gesture.
    if (!opts.es5 || !controlFor(event.target, '[data-es5-audio-dismiss]')) return
    opts.wake(); opts.play(...interfaceSignal('back'))
  }
  doc.addEventListener('click', activate, true)
  doc.addEventListener('pointerover', pointerover)
  doc.addEventListener('es5-ui-dismiss', dismiss, true)
  return () => {
    doc.removeEventListener('click', activate, true)
    doc.removeEventListener('pointerover', pointerover)
    doc.removeEventListener('es5-ui-dismiss', dismiss, true)
  }
}
