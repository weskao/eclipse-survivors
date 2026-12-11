export class IdleGameplayInterruption extends Error {}

/** Retry only a new expedition interrupted by ordinary in-game combat. */
export function shouldRetryIdleExpedition({ failure, pageErrorCount, attempt, limit }) {
  return failure instanceof IdleGameplayInterruption && pageErrorCount === 0 && attempt < limit
}

/** Find a way out of real attack range without injecting a position or clearing enemies. */
export function chooseIdleSpacing(position, info, time, margin = 150, heading = [0, 0]) {
  if (!position || !info) return null
  const { range, targets } = info
  const gap = (x, y) => Math.min(1600, ...targets.map(m => Math.hypot(m.x-x,m.y-y)-m.radius))
  const now = gap(position.x, position.y)
  const headingLength = Math.hypot(...heading) || 1
  const settle = gap(position.x+heading[0]/headingLength*34, position.y+heading[1]/headingLength*34)
  const candidates = [[0,-1], [-1,0], [1,0], [0,1], [-1,-1], [1,-1], [-1,1], [1,1]]
  const routes = candidates.map(([x,y]) => {
    const length = Math.hypot(x, y)
    const dx = x / length, dy = y / length
    const near = gap(position.x+dx*105, position.y+dy*105)
    const middle = gap(position.x+dx*220, position.y+dy*220)
    const far = gap(position.x+dx*335, position.y+dy*335)
    return { dx, dy, score: far + near*.45 + middle*.70 - Math.max(0,55-near)*5 }
  }).sort((a,b) => b.score-a.score)
  return { time, now, quiet: !info.aiming && Math.min(now, settle) > range + margin, route: routes[0],
    close: targets.filter(t => Math.hypot(t.x-position.x,t.y-position.y) < range + 80).length }
}

/** A bounded alternative for ranged formations that never leave the broad ring. */
export function idleSafetyMargin(touch, shortSpacing = false) {
  return shortSpacing ? (touch ? 105 : 90) : (touch ? 165 : 150)
}

/** Only real controls are used; geometry just chooses a safer direction. */
export async function reachOrdinaryIdleSpacing(page, touch, steer, playVisibleRewards, heading, shortSpacing = false) {
  const special = page.locator('button[data-hero-special][data-ready="true"]')
  const sample = async () => {
    const { position, time, info } = await page.evaluate(() => {
      const state = window.__test
      return { position: state?.position, time: state?.time, info: state?.heroCanvasSpacing }
    })
    return chooseIdleSpacing(position, info, time, idleSafetyMargin(touch, shortSpacing), heading)
  }
  for (let turn=0; turn < 40; turn++) {
    await playVisibleRewards()
    let plan = await sample()
    // A real reward can hide the Battle controls between sample and input.
    // Retry after handling the visible modal, never fabricate a spacing sample.
    if (!plan) continue
    if (plan.time >= 90) throw new IdleGameplayInterruption('No reachable natural idle spacing found')
    if (!plan.quiet && plan.close >= 3 && await special.isVisible()) {
      try {
        if (touch) await special.tap({ timeout: 800 })
        else if (await page.evaluate(() => window.__test?.mode === 'play')) await page.keyboard.press('q')
        await page.waitForFunction(() => window.__test?.mode !== 'play' ||
          window.__test?.heroSpecialVisualDirection === undefined, null, { timeout: 1800 })
      } catch (error) {
        if (error.name !== 'TimeoutError') throw error
      }
      // Re-plan after real Q cleared nearby enemies; don't immediately walk
      // back into a pack based on the stale, pre-cast actor positions.
      await playVisibleRewards()
      plan = await sample()
      if (!plan) continue
    }
    if (plan.quiet) {
      await steer(heading[0], heading[1], 24)
      return
    }
    await steer(plan.route.dx, plan.route.dy, plan.now < 160 ? 230 : 310, true)
  }
  throw new IdleGameplayInterruption('No reachable natural idle spacing found')
}

/** Opt in by hero without altering the game or the existing unflagged route. */
export function useMeasuredIdleSpacing({ hero, spacing, isolated, paladin, knight, shadowblade }) {
  return !isolated && spacing && (['ranger', 'wizard', 'spirit-summoner'].includes(hero) ||
    (hero === 'crimson-paladin' && paladin === true) || (hero === 'knight' && knight === true) ||
    (hero === 'shadowblade' && shadowblade === true))
}
