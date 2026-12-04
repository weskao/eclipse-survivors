/**
 * Motion of the light twin-dagger stance, sampled from actual traveled
 * distance. Use distinct front/rear projection rather than faking fore-aft
 * motion by swinging both arms left and right together.
 */
export function shadowbladeReviewArm(direction: number, phase: number, side: number, outward: number) {
  const foreAft = Math.cos(2 * Math.PI * (phase + side * .5 - .61))
  const forward = (1 + foreAft) / 2
  const facing = direction === 1 || direction === 7 ? 1 : direction === 3 || direction === 5 ? -1 : 0
  return {
    upper: facing ? -facing * .36 * foreAft + outward * .035 : outward * (.025 + .09 * forward),
    fore: facing ? -facing * (.21 + .36 * forward) : outward * (.10 + .43 * forward),
    // The forward elbow overlaps itself in camera depth, not a shorter arm.
    upperDepth: facing ? 1 - .045 * forward : 1 - .19 * forward,
    foreDepth: facing ? 1 - .07 * forward : 1 - .23 * forward,
    forward,
  }
}

// Painted blade tip angles relative to the grip in the six non-side atlas
// silhouettes (opaque tip vector, in screen coordinates). Rear diagonals
// intentionally show only the near blade; a hidden blade is never invented.
const restTipDegrees: Readonly<Partial<Record<number, readonly [number, number?]>>> = {
  1: [129, 50], 2: [131, 50], 3: [51, 133], 5: [129], 6: [92, 84], 7: [51],
}

export function shadowbladeReviewBladeAngle(direction: number, phase: number, side: 0 | 1): number | undefined {
  const rest = restTipDegrees[direction]?.[side]
  if (rest === undefined) return
  const { forward } = shadowbladeReviewArm(direction, phase, side, side === 0 ? 1 : -1)
  // Keep the tip safely outward. The wrist rolls slightly through each
  // transition; the other dagger is in the opposite half of the cycle.
  const down = 14 + 25 * (1 - forward)
  const target = rest > 90 ? 180 - down : down
  return (target - rest) * Math.PI / 180
}
