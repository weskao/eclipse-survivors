/** Exercise the same real Start button after the settings transition, with no forced action. */
export async function activateControlsStart(page, touch) {
  await page.locator('.es2-backdrop-preferences').waitFor({ state: 'hidden', timeout: 30000 })
  const start = page.locator('.es2-start')
  if (touch) await start.tap()
  else await start.click()
}

/** Failure-only geometry for distinguishing an overlay from an unresponsive browser. */
export function readControlsStartGeometry(page) {
  return page.locator('.es2-start').evaluate(el => {
    const r = el.getBoundingClientRect(), sx = r.left + r.width / 2, sy = r.top + r.height / 2
    const target = document.elementFromPoint(sx, sy)
    return {
      center: { x: sx, y: sy }, viewport: { width: innerWidth, height: innerHeight },
      visibleViewport: visualViewport && { width: visualViewport.width, height: visualViewport.height, scale: visualViewport.scale },
      startOwnsCenter: !!target && el.contains(target),
      centerTarget: target && { tag: target.tagName, class: target.getAttribute('class') },
      settingsBackdrop: !!document.querySelector('.es2-backdrop-preferences'),
      mode: window.__test?.mode,
    }
  }, undefined, { timeout: 3000 })
}
