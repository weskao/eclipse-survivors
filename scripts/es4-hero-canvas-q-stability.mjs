/** Evidence-only input timing; spend Q only after a recently rendered exact ready bearing. */
export function stableQReadiness(recent, direction, currentTick) {
  if (!Number.isInteger(currentTick) || !Array.isArray(recent) || recent.length < 3) return false
  const tail = recent.slice(-3)
  const last = tail[2].tick
  return currentTick >= last && currentTick - last <= 1 &&
    tail.every((sample, i) => Number.isInteger(sample.tick) && sample.tick === last - 2 + i &&
      sample.aim === direction && sample.ready === true && sample.mode === 'play')
}

/** QA uses real movement to adjust the formation; never returns an artificial aim. */
export function ordinaryQMovement(desired, fallbackDistance, plan, step) {
  if (step === 0) return { vector: desired, distance: fallbackDistance, dash: true }
  if (plan?.hold === true) return null
  if (plan && plan.direction?.length === 2 && Number.isFinite(plan.distance) && plan.distance > 0)
    return { vector: plan.direction.map(value => value ? -value : 0), distance: plan.distance, dash: false }
  return { vector: desired, distance: fallbackDistance, dash: false }
}

/** Serializable guard for a genuine touch center, not an activation. */
export function readyQControl(ready,rect,isTopmost) {
  if (!ready || !isTopmost || !rect || rect.width <= 0 || rect.height <= 0) return null
  const x=rect.left+rect.width/2, y=rect.top+rect.height/2
  return Number.isFinite(x) && Number.isFinite(y) ? { x,y } : null
}

/** Q freezes the real last weapon aim; ranged formation must read that grip. */
export function ordinaryQRealGrip(hero,enabled) {
  if (!enabled) return
  if (hero === 'spirit-summoner' || hero === 'wizard') return 'wizard'
  if (hero === 'ranger') return 'ranger'
}

/** Stop moving promptly when the actual ordinary requested Q becomes castable. */
export function ordinaryQStopsWalk(sample, direction) {
  return sample?.mode === 'play' && sample.aim === direction && sample.ready === true &&
    sample.decoded === true && sample.armed === true
}

/** Use the player's actual pause only while a cold exact bearing is stable and Q is armed. */
export function ordinaryQColdWindow(recent, direction, sample, used) {
  if (used || sample?.mode !== 'play' || sample.aim !== direction || sample.armed !== true ||
      sample.ready !== false || !Number.isInteger(sample.tick) || !Array.isArray(recent) || recent.length<3) return false
  const lastThree=recent.slice(-3)
  const last=lastThree[2].tick
  return Number.isInteger(last) && sample.tick>=last && sample.tick-last<=1 &&
    lastThree.every((entry,index)=>entry.tick===last-2+index && entry.mode==='play' && entry.aim===direction)
}
