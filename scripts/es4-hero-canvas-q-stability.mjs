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
