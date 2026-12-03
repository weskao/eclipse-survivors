import type { BossAttackId } from '../../content/bosses/definitions'
import type { BossBodyMotion } from '../../content/bosses/controller'

type Limbs = readonly [leftShoulder: number, rightShoulder: number, leftElbow: number, rightElbow: number]

// Provisional in-game articulation: positive angles swing a limb to screen left.
// The calibrated pivots and final silhouettes are reviewed separately from these curves.
const profiles = {
  'shadow-fan':     [ .82, -.38,  .38, -.16],
  'darkness-field': [ .64, -.64,  .54, -.54],
  'shadow-cross':   [ .96, -.96, -.19,  .19],
  'abyss-summon':   [ .37, -.93,  .14, -.51],
  'abyss-collapse': [ .96, -.96,  .55, -.55],
  'shadow-storm':   [ .80, -.92,  .11, -.28],
  'ice-fan':         [ .94, -.33,  .27, -.37],
  'frost-patch':     [ .45, -.43, -.22, -.27],
  'glacial-ring':    [ .73, -.82,  .18, -.38],
  'rotating-shelter':[ .43, -.68,  .48, -.18],
  'winter-burst':    [ .88, -.93,  .44, -.45],
  'ice-storm':       [ .73, -.48,  .51, -.35],
  'titan-slam':      [ .51, -.51,  .39, -.39],
  'ember-line':      [ .33, -.85,  .32,  .06],
  'eruption':        [ .29, -.76,  .15, -.42],
  'flame-wave':      [ .80, -.55, -.15, -.12],
  'titan-rage':      [ .90, -.91,  .43, -.45],
  'radiant-lance':   [ .27, -.91,  .13, -.29],
  'light-ring':      [ .75, -.75,  .36, -.36],
  'void-fan':        [ .91, -.52,  .31, -.18],
  'shadow-sweep':    [ .29, -.87,  .35,  .09],
  'twilight-ground': [ .53, -.48, -.20,  .20],
  'eclipse-wedge':   [ .35, -.96,  .33, -.24],
  'eclipse-cross':   [ .91, -.91, -.21,  .21],
  'seraph-finale':   [ .93, -.93,  .50, -.50],
} as const satisfies Record<BossAttackId, Limbs>

const fallback: Limbs = [1.05, -1.05, .48, -.48]

export function sampleBossRigGesture(body: BossBodyMotion, cast: number) {
  const [leftShoulder, rightShoulder, leftElbow, rightElbow] = body.attackId
    ? profiles[body.attackId] ?? fallback
    : fallback
  return {
    leftShoulder: leftShoulder * cast,
    rightShoulder: rightShoulder * cast,
    leftElbow: leftElbow * cast,
    rightElbow: rightElbow * cast,
  }
}
