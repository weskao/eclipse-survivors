// This callback runs via page.evaluate. It reads one live snapshot and never
// decides whether to send input, alter a UI state, or admit playback evidence.
export function sampleTerminalJoystick() {
  const { innerWidth, innerHeight, visualViewport } = window
  const pads = [...document.querySelectorAll('[data-testid="es2-stick"]')].map(pad => {
    const { x, y, width, height } = pad.getBoundingClientRect()
    const centerX = x + width / 2
    const centerY = y + height / 2
    const inViewport = width > 0 && height > 0 && centerX >= 0 && centerY >= 0 &&
      centerX < innerWidth && centerY < innerHeight
    const target = inViewport ? document.elementFromPoint(centerX, centerY) : null
    const style = getComputedStyle(pad)
    const controls = pad.parentElement
    const controlStyle = controls && getComputedStyle(controls)
    return {
      connected: pad.isConnected,
      box: { x, y, width, height },
      display: style.display, visibility: style.visibility, opacity: style.opacity,
      pointerEvents: style.pointerEvents,
      controls: controls ? {
        active: controls.dataset.active ?? null,
        retain: controls.dataset.retain ?? null,
        ariaHidden: controls.getAttribute('aria-hidden'),
        display: controlStyle.display, visibility: controlStyle.visibility, opacity: controlStyle.opacity,
      } : null,
      center: { x: centerX, y: centerY, inViewport },
      centerHit: {
        hitsPad: !!target && (target === pad || pad.contains(target)),
        target: target ? { tag: target.tagName, id: target.id, class: target.getAttribute('class') } : null,
      },
    }
  })
  const overlaySelectors = {
    dialog: '[role="dialog"]',
    reward: '.relic-rewards',
    worldChoice: '.world-event-panel',
    settings: '.es2-settings',
  }
  const visibleOverlays = Object.entries(overlaySelectors).filter(([, selector]) =>
    [...document.querySelectorAll(selector)].some(node => {
      const box = node.getBoundingClientRect()
      return box.width > 0 && box.height > 0 && getComputedStyle(node).visibility !== 'hidden'
    })).map(([kind]) => kind)
  return {
    mode: window.__test?.mode ?? null,
    time: window.__test?.time ?? null,
    tick: window.__test?.frames ?? null,
    visibility: document.visibilityState,
    pointerCoarse: matchMedia('(pointer:coarse)').matches,
    anyPointerCoarse: matchMedia('(any-pointer:coarse)').matches,
    maxTouchPoints: navigator.maxTouchPoints,
    viewport: { width: innerWidth, height: innerHeight,
      visual: visualViewport ? { width: visualViewport.width, height: visualViewport.height,
        scale: visualViewport.scale, offsetLeft: visualViewport.offsetLeft, offsetTop: visualViewport.offsetTop } : null },
    pads,
    visibleOverlays,
  }
}

/** A second geometry reader for real native CDP touch, not a substitute
 * control. A visible central hit on the one actual enabled joystick is
 * mandatory. Never recover through dialogs, hidden/offscreen nodes or
 * pinch/scroll transforms where CSS coordinates are ambiguous. */
export function activeNativeJoystickBox(snapshot) {
  if (snapshot?.mode !== 'play' || snapshot.visibility !== 'visible' ||
      snapshot.pointerCoarse !== true || !(snapshot.maxTouchPoints > 0) ||
      snapshot.visibleOverlays?.length !== 0 || snapshot.pads?.length !== 1) return null
  const {width, height, visual} = snapshot.viewport ?? {}
  if (!visual || visual.scale !== 1 || (visual.offsetLeft ?? 0) !== 0 || (visual.offsetTop ?? 0) !== 0) return null
  const [pad] = snapshot.pads
  const controls = pad.controls, box = pad.box
  if (!pad.connected || !pad.center?.inViewport || !pad.centerHit?.hitsPad ||
      pad.pointerEvents !== 'auto' || pad.display === 'none' || pad.visibility !== 'visible' ||
      Number(pad.opacity) <= 0 || controls?.active !== 'true' || controls.ariaHidden !== 'false' ||
      controls.display === 'none' || controls.visibility !== 'visible' || Number(controls.opacity) <= 0 ||
      !box || ![width,height,box.x,box.y,box.width,box.height].every(Number.isFinite) ||
      box.width <= 0 || box.height <= 0 || box.x < 0 || box.y < 0 ||
      box.x + box.width > width || box.y + box.height > height) return null
  return box
}
