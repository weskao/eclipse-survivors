import assert from 'node:assert/strict'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { activeNativeJoystickBox, sampleTerminalJoystick } from './es4-hero-canvas-joystick-diagnostic.mjs'

function sample({ state = 'play', active = true, present = true, hitsPad = true, overlay = false } = {}) {
  const rect = { x: 12, y: 720, left: 12, top: 720, width: 122, height: 122 }
  const zero = { x: 0, y: 0, left: 0, top: 0, width: 0, height: 0 }
  const parent = {
    dataset: { active: String(active), retain: 'false' },
    getAttribute: k => k === 'aria-hidden' ? String(!active) : null,
  }
  const child = { tagName: 'DIV', id: '', getAttribute: () => 'es2-stick-knob' }
  const pad = {
    getBoundingClientRect: () => active ? rect : zero,
    isConnected: true,
    parentElement: parent,
    contains: target => target === child,
    getAttribute: () => 'es2-stick',
  }
  const modal = { tagName: 'SECTION', id: 'level-overlay', getAttribute: () => 'es2-dialog',
    getBoundingClientRect: () => rect }
  const document = {
    visibilityState: 'visible',
    querySelectorAll: selector => selector === '[data-testid="es2-stick"]' ? (present ? [pad] : [])
      : (overlay && selector === '[role="dialog"]' ? [modal] : []),
    elementFromPoint: () => hitsPad ? child : modal,
  }
  const getComputedStyle = node => node === parent
    ? { display: active ? 'grid' : 'none', opacity: '1', visibility: 'visible', pointerEvents: 'none' }
    : { display: 'block', opacity: '1', visibility: 'visible', pointerEvents: 'auto' }
  const window = { innerWidth: 402, innerHeight: 874, visualViewport: { width: 402, height: 874, scale: 1 },
    __test: { mode: state, time: 11.75, frames: 503 } }
  const raw = runInNewContext('(' + sampleTerminalJoystick + ')()', {
    document, window, getComputedStyle,
    navigator: { maxTouchPoints: 1 }, matchMedia: query => ({ matches: query.includes('coarse') }),
  })
  return JSON.parse(JSON.stringify(raw))
}

test('snapshot reads the exact pad at the ordinary native contact point', () => {
  const shot = sample()
  assert.equal(shot.mode, 'play')
  assert.equal(shot.tick, 503)
  assert.equal(shot.pointerCoarse, true)
  assert.equal(shot.pads[0].controls.active, 'true')
  assert.deepEqual(shot.pads[0].center, { x: 73, y: 781, inViewport: true })
  assert.equal(shot.pads[0].centerHit.hitsPad, true)
  assert.equal(shot.pads[0].centerHit.target.class, 'es2-stick-knob')
})

test('present but display-hidden is distinguishable from no pad', () => {
  const hidden = sample({ active: false })
  assert.equal(hidden.pads[0].controls.display, 'none')
  assert.equal(hidden.pads[0].controls.ariaHidden, 'true')
  assert.equal(hidden.pads[0].box.width, 0)
  assert.equal(hidden.pads[0].centerHit.hitsPad, false)
  assert.deepEqual(sample({ present: false }).pads, [])
})

test('a visible covering overlay is recorded, never treated as a legal target', () => {
  const covered = sample({ hitsPad: false, overlay: true })
  assert.equal(covered.pads[0].box.width, 122)
  assert.equal(covered.pads[0].centerHit.hitsPad, false)
  assert.equal(covered.pads[0].centerHit.target.id, 'level-overlay')
  assert.deepEqual(covered.visibleOverlays, ['dialog'])
})

test('recovers a verified native pad box but rejects unsafe or ambiguous snapshots', () => {
  const live = sample()
  assert.deepEqual(activeNativeJoystickBox(live), live.pads[0].box)
  assert.equal(activeNativeJoystickBox(sample({hitsPad:false,overlay:true})), null)
  assert.equal(activeNativeJoystickBox(sample({state:'level'})), null)
  assert.equal(activeNativeJoystickBox(sample({active:false})), null)
  assert.equal(activeNativeJoystickBox({...live, pads:[...live.pads,...live.pads]}), null)
  assert.equal(activeNativeJoystickBox({...live, pointerCoarse:false}), null)
  assert.equal(activeNativeJoystickBox({...live, viewport:{...live.viewport,visual:{scale:1.2}}}), null)
})

test('recovers only a verified exposed pad point when an ordinary world marker covers the center', () => {
  const shot = sample()
  const pad = shot.pads[0]
  pad.centerHit = { hitsPad: false, target: { tag: 'BUTTON', class: 'es2-world-marker' } }
  pad.rimHits = [{x:94,y:781,hitsPad:true}]
  assert.deepEqual(activeNativeJoystickBox(shot), { ...pad.box, touchOrigin:{x:94,y:781} })
  assert.equal(activeNativeJoystickBox({...shot, visibleOverlays:['dialog']}),null)
  assert.equal(activeNativeJoystickBox({...shot,pads:[{...pad,rimHits:[{x:150,y:781,hitsPad:true}]}]}),null)
  assert.equal(activeNativeJoystickBox({...shot,pads:[{...pad,centerHit:{hitsPad:false,target:{tag:'BUTTON',class:'es2-attack'}}}]}),null)
})

test('just-opened rewards interrupt real joystick contact without masking unexplained input errors', async () => {
  const { terminalJoystickDeferred: defer } = await import('./es4-hero-canvas-joystick-diagnostic.mjs')
  assert.equal(defer(sample({ state:'level', overlay:true })),true)
  assert.equal(defer(sample({ state:'result', overlay:true })),true)
  assert.equal(defer({...sample(),visibleOverlays:['worldChoice']}),true)
  assert.equal(defer(sample({ present:false })),false)
  assert.equal(defer({...sample(),visibleOverlays:['settings']}),false)
  assert.equal(defer(null),false)
})

test('builds only a real basic attack movement gesture and yields before a genuine reward', async () => {
  const { nativeBasicJoystickContact }=await import('./es4-hero-canvas-joystick-diagnostic.mjs')
  const live=sample()
  const centered=nativeBasicJoystickContact(live,-1,0)
  assert.deepEqual(centered.start,{x:73,y:781})
  assert.equal(centered.move.y,781)
  assert.ok(Math.abs(centered.move.x-(73-122*.38))<.01)
  live.pads[0].centerHit={hitsPad:false,target:{tag:'BUTTON',class:'es2-world-marker'}}
  live.pads[0].rimHits=[{x:94,y:781,hitsPad:true}]
  const rim=nativeBasicJoystickContact(live,-1,0)
  assert.deepEqual(rim.start,{x:94,y:781})
  assert.deepEqual(rim.move,centered.move)
  assert.equal(nativeBasicJoystickContact(sample({state:'level',overlay:true}),-1,0),null)
  assert.equal(nativeBasicJoystickContact(sample({present:false}),-1,0),undefined)
  assert.equal(nativeBasicJoystickContact(sample(),0,0),undefined)
})
