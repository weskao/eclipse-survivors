/** Choose only actual travel; recoil direction remains whatever the Battle paints. */
export function ordinaryHurtRetreat(hero, facing, attempt) {
  if (attempt % 3 !== 0) return null
  const ranged = ['ranger', 'wizard', 'spirit-summoner'].includes(hero)
  if (ranged && (facing === 'e' || facing === 'w')) {
    return { direction: [facing === 'e' ? -1 : 1, 0], distance: 175, window: 1650 }
  }
  return hero === 'shadowblade' && facing === 'e'
    ? { direction: [-1, 0], distance: 145, window: 950 } : null
}
