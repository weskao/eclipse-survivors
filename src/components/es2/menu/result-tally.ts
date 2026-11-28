/** A bounded tally with a gently decelerating pace, not a long near-zero-speed tail. */
export function resultTallyValue(value: number, progress: number, delay: number, end: number, decimal = false): number {
  const p = Math.max(0, Math.min(1, (progress - delay) / (end - delay)))
  if (p === 1) return value
  const eased = p * (1.5 - .5 * p)
  const units = decimal ? 10 : 1
  return Math.floor(value * eased * units) / units
}
