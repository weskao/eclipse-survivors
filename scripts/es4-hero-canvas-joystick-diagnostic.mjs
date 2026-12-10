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
    const rimHits = inViewport ? [[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy]) => {
      const px=centerX+dx*width*.18, py=centerY+dy*height*.18
      const exposed=px>=0 && py>=0 && px<innerWidth && py<innerHeight
        ? document.elementFromPoint(px,py) : null
      return {x:px,y:py,hitsPad:!!exposed&&(exposed===pad||pad.contains(exposed))}
    }) : []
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
      rimHits,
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
 * control. Require a hit on the enabled pad. If an ordinary small world
 * marker covers the center we may use a verified exposed portion of that
 * same pad, but never recover through dialogs, hidden/offscreen nodes or
 * pinch/scroll transforms where CSS coordinates are ambiguous. */
export function activeNativeJoystickBox(snapshot) {
  if (snapshot?.mode !== 'play' || snapshot.visibility !== 'visible' ||
      snapshot.pointerCoarse !== true || !(snapshot.maxTouchPoints > 0) ||
      snapshot.visibleOverlays?.length !== 0 || snapshot.pads?.length !== 1) return null
  const {width, height, visual} = snapshot.viewport ?? {}
  if (!visual || visual.scale !== 1 || (visual.offsetLeft ?? 0) !== 0 || (visual.offsetTop ?? 0) !== 0) return null
  const [pad] = snapshot.pads
  const controls = pad.controls, box = pad.box
  if (!pad.connected || !pad.center?.inViewport ||
      pad.pointerEvents !== 'auto' || pad.display === 'none' || pad.visibility !== 'visible' ||
      Number(pad.opacity) <= 0 || controls?.active !== 'true' || controls.ariaHidden !== 'false' ||
      controls.display === 'none' || controls.visibility !== 'visible' || Number(controls.opacity) <= 0 ||
      !box || ![width,height,box.x,box.y,box.width,box.height].every(Number.isFinite) ||
      box.width <= 0 || box.height <= 0 || box.x < 0 || box.y < 0 ||
      box.x + box.width > width || box.y + box.height > height) return null
  if (pad.centerHit?.hitsPad) return box
  const blocker = pad.centerHit?.target
  if (blocker?.tag !== 'BUTTON' || !String(blocker.class).split(/\s+/).includes('es2-world-marker')) return null
  const exposed = pad.rimHits?.find(point => point.hitsPad && Number.isFinite(point.x) &&
    Number.isFinite(point.y) && point.x>=box.x && point.x<box.x+box.width &&
    point.y>=box.y && point.y<box.y+box.height)
  return exposed ? {...box,touchOrigin:{x:exposed.x,y:exposed.y}} : null
}

/** A real reward/result can replace the pad between the geometry readers. */
export function terminalJoystickDeferred(snapshot) {
  return snapshot?.mode === 'level' || snapshot?.mode === 'result' ||
    (snapshot?.mode === 'play' && snapshot.visibleOverlays?.some(
      item => item === 'worldChoice' || item === 'reward')) || false
}

/** A verified pad contact, then a normal drag. Null specifically defers to a real reward. */
export function nativeBasicJoystickContact(snapshot, dx, dy) {
  if (terminalJoystickDeferred(snapshot)) return null
  const box=activeNativeJoystickBox(snapshot)
  const length=Math.hypot(dx,dy)
  if (!box || !Number.isFinite(length) || length<=0) return
  const x=box.x+box.width*.5, y=box.y+box.height*.5
  return {
    start:box.touchOrigin??{x,y},
    move:{x:x+box.width*.38*dx/length,y:y+box.height*.38*dy/length},
  }
}
