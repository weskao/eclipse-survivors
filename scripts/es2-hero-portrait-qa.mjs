import assert from 'node:assert/strict'

// The card may lift as a unit, but its portrait must remain inside its own rim.
export async function assertHeroPortraitClearance(page, label) {
  const cards = await page.locator('.es2-hero-select-card').evaluateAll(nodes => nodes.map(card => {
    const image = card.querySelector(':scope > img')
    const c = card.getBoundingClientRect(), r = image.getBoundingClientRect()
    const style = getComputedStyle(image)
    const topPadding = parseFloat(style.paddingTop)
    const bottomPadding = parseFloat(style.paddingBottom)
    const leftPadding = parseFloat(style.paddingLeft)
    const rightPadding = parseFloat(style.paddingRight)
    const contentHeight = image.clientHeight - topPadding - bottomPadding
    const contentWidth = image.clientWidth - leftPadding - rightPadding
    return { id: card.dataset.hero ?? card.dataset.heroId, selected:card.getAttribute('aria-pressed'),
      topPadding, clearance:r.top-c.top+topPadding, transform:style.transform,
      valid:topPadding>=10 && r.top-c.top+topPadding>=8 && style.transform==='none' &&
        style.objectFit==='contain' && contentHeight>0 && contentWidth>0 &&
        r.left>=c.left-1 && r.right<=c.right+1 && r.bottom<=c.bottom+1 }
  }))
  assert.equal(cards.length, 6, label + ': hero portraits missing')
  assert.deepEqual(cards.filter(card => !card.valid), [], label + ': portrait overlaps selection rim')
}
