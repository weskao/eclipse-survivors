import type { SfxCue } from '../types'

/** `[midi pitch, start delay s, duration s, gain, oscillator wave]` — original `sfxCues` tuples. */
export type SfxTone = readonly [number, number, number, number, OscillatorType]

/** Minimum seconds between two plays of the same cue (original `sfxCooldown`). */
export const SFX_COOLDOWN: Record<SfxCue, number> = {
  'chapter-corruption-warning': .35,
  'chapter-corruption-release': .35,
  'chapter-invasion': .35,
  'devourer-warning': .35,
  'devourer-release': .35,
  'chapter-inversion': .35,
  'chapter-rift-warning': .35,
  'chapter-rift-release': .35,
  'chapter-altar': .35,
  'chapter-seal': .35,
  'archon-warning': .35,
  'archon-release': .35,
  'difficulty-d0': .18, 'difficulty-d1': .18, 'difficulty-d2': .18,
  'es5-variant-warning': .35, 'es5-variant-release': .25, 'es5-variant-death': .3,
  'es5-ui': .078, ui: 0.07, hover: 0.15, select: 0.09, 'hero-select': .26, start: 0.4, pause: 0.2, resume: 0.2, upgrade: 0.1, 'reward-choice': 0.1, level: 0.26,
  dash: 0.28, knight: 0.12, ranger: 0.1, wizard: 0.15, chain: 0.23, kill: 0.14, killStreak: 0.65, massKill: 0.65, boss: 0.8, bossStagger: 0.8, bossDefeat: 0.8, 'boss-phase-2': .8, 'boss-phase-3': .8,
  treasureReveal: .35, treasureClaim: .35, legendaryReveal: .6, legendaryClaim: .3,
  hitNormal: 0.12, hitHeavy: 0.18, hitCritical: 0.22, hitElemental: .22, hitEvolved: .32, hitHero: .35, eliteKill: 0.45,
  'low-health': 0, hurt: 0.28, 'hurt-heavy': .34, 'hurt-critical': .39, 'hurt-extreme': .48, pickup: 0.16, pickupBurst: 0.28, evolution: 0.5, scene: 0.45, deny: 0.22, victory: 1, defeat: 1, bolt: 0.3, frost: 0.5, meteor: 0.45, vortex: 0.5,
  'knight-basic': .09, 'ranger-basic': .075, 'wizard-basic': .105,
  'shadowblade-basic': .075, 'spirit-summoner-basic': .105, 'crimson-paladin-basic': .10,
  'knight-special': .65, 'ranger-special': .55, 'wizard-special': .8,
  'shadowblade-special': 0.55, 'spirit-summoner-special': 0.9, 'crimson-paladin-special': 0.75, 'crimson-paladin-retribution': 0.6,
}

const UPGRADE_TONES: readonly SfxTone[] = [[74, 0, 0.12, 0.05, 'triangle'], [79, 0.08, 0.18, 0.045, 'sine'], [86, 0.16, 0.32, 0.035, 'sine'], [98, 0.26, 0.28, 0.018, 'sine']]
const REWARD_CHOICE_GAIN = 10 ** (2 / 20)
const REWARD_CHOICE_TONES: readonly SfxTone[] = UPGRADE_TONES.map(
  ([pitch, delay, duration, gain, wave]) => [pitch, delay, duration, gain * REWARD_CHOICE_GAIN, wave],
)

export const SFX_CUES: Record<SfxCue, readonly SfxTone[]> = {
  'es5-ui': [], // Cached original Foley; absent samples use the semantic fallback below.
  'chapter-corruption-warning': [[41,0,0.26,0.04,"triangle"],[65,0.08,0.24,0.03,"sine"],[77,0.2,0.33,0.02,"triangle"]],
  'chapter-corruption-release': [[28,0,0.32,0.065,"sawtooth"],[49,0.035,0.22,0.04,"triangle"],[72,0.1,0.3,0.025,"sine"]],
  'chapter-invasion': [[36,0,0.26,0.04,"triangle"],[48,0.08,0.24,0.03,"sine"],[67,0.2,0.33,0.02,"triangle"]],
  'devourer-warning': [[35,0,0.26,0.04,"triangle"],[59,0.08,0.24,0.03,"sine"],[71,0.2,0.33,0.02,"triangle"]],
  'devourer-release': [[23,0,0.32,0.065,"sawtooth"],[47,0.035,0.22,0.04,"triangle"],[70,0.1,0.3,0.025,"sine"]],
  'chapter-inversion': [[54,0,0.26,0.04,"triangle"],[78,0.08,0.24,0.03,"sine"],[66,0.2,0.33,0.02,"triangle"]],
  'chapter-rift-warning': [[42,0,0.26,0.04,"triangle"],[66,0.08,0.24,0.03,"sine"],[81,0.2,0.33,0.02,"triangle"]],
  'chapter-rift-release': [[31,0,0.32,0.065,"sawtooth"],[55,0.035,0.22,0.04,"triangle"],[79,0.1,0.3,0.025,"sine"]],
  'chapter-altar': [[52,0,0.26,0.04,"triangle"],[64,0.08,0.24,0.03,"sine"],[76,0.2,0.33,0.02,"triangle"]],
  'chapter-seal': [[60,0,0.26,0.04,"triangle"],[67,0.08,0.24,0.03,"sine"],[84,0.2,0.33,0.02,"triangle"]],
  'archon-warning': [[46,0,0.26,0.04,"triangle"],[70,0.08,0.24,0.03,"sine"],[82,0.2,0.33,0.02,"triangle"]],
  'archon-release': [[34,0,0.32,0.065,"sawtooth"],[58,0.035,0.22,0.04,"triangle"],[85,0.1,0.3,0.025,"sine"]],
  'difficulty-d0': [[67,0,.16,.035,'sine'],[74,.065,.24,.025,'triangle']],
  'difficulty-d1': [[55,0,.18,.04,'triangle'],[67,.07,.22,.03,'sine']],
  'difficulty-d2': [[40,0,.23,.05,'triangle'],[64,.05,.18,.033,'sawtooth'],[76,.12,.26,.024,'sine']],
  'es5-variant-warning': [], 'es5-variant-release': [], 'es5-variant-death': [],
  ui: [[72, 0, 0.07, 0.02, 'sine']],
  hover: [[79, 0, 0.06, 0.012, 'sine']],
  select: [[64, 0, 0.13, 0.057, 'triangle'], [76, 0.06, 0.18, 0.039, 'sine']],
  // Emergency fallback for the cached hero confirmation Foley.
  'hero-select': [[52, 0, .16, .055, 'triangle'], [59, .035, .23, .035, 'triangle'], [67, .08, .29, .026, 'sine'], [76, .11, .22, .018, 'sine']],
  start: [[48, 0, 0.47, 0.085, 'sawtooth'], [55, 0.11, 0.65, 0.05, 'triangle'], [72, 0.18, 0.77, 0.055, 'sine']],
  pause: [[67, 0, 0.12, 0.041, 'sine'], [55, 0.08, 0.25, 0.035, 'triangle']],
  resume: [[55, 0, 0.12, 0.045, 'triangle'], [67, 0.07, 0.2, 0.044, 'sine']],
  upgrade: UPGRADE_TONES,
  'reward-choice': REWARD_CHOICE_TONES,
  level: [[60, 0, 0.22, 0.05, 'triangle'], [67, 0.11, 0.32, 0.045, 'sine'], [72, 0.23, 0.44, 0.04, 'sine']],
  dash: [[43, 0, 0.16, 0.055, 'sawtooth'], [69, 0.06, 0.22, 0.04, 'triangle']],
  knight: [[53, 0, 0.13, 0.055, 'sawtooth'], [41, 0.035, 0.11, 0.031, 'triangle']],
  ranger: [[79, 0, 0.09, 0.045, 'triangle'], [91, 0.04, 0.12, 0.026, 'sine']],
  wizard: [[71, 0, 0.2, 0.056, 'sine'], [83, 0.08, 0.27, 0.036, 'triangle']],
  chain: [[79, 0, 0.12, 0.053, 'sawtooth'], [91, 0.07, 0.24, 0.04, 'triangle']],
  kill: [[47, 0, 0.13, 0.042, 'triangle'], [35, 0.05, 0.18, 0.023, 'sine']],
  massKill: [[43, 0, 0.12, 0.055, 'triangle'], [62, 0.035, 0.2, 0.045, 'sawtooth'], [74, 0.09, 0.25, 0.035, 'sine']],
  killStreak: [[48, 0, 0.18, 0.055, 'triangle'], [60, 0.04, 0.27, 0.05, 'sawtooth'], [67, 0.12, 0.3, 0.04, 'triangle'], [76, 0.23, 0.4, 0.035, 'sine']],
  boss: [[38, 0, 0.65, 0.075, 'sawtooth'], [45, 0.13, 0.79, 0.04, 'triangle']],
  'boss-phase-2': [[36, 0, .5, .10, 'triangle'], [43, .12, .65, .065, 'sawtooth'], [67, .27, .7, .045, 'sine']],
  'boss-phase-3': [[29, 0, .8, .12, 'triangle'], [36, .18, .9, .075, 'sawtooth'], [55, .38, .9, .065, 'triangle'], [72, .42, 1.0, .04, 'sine']],
  bossStagger: [[36, 0, 0.23, 0.07, 'triangle'], [55, 0.025, 0.24, 0.05, 'sawtooth'], [67, 0.12, 0.38, 0.035, 'sine'], [79, 0.2, 0.4, 0.025, 'triangle']],
  bossDefeat: [[52, 0, 0.4, 0.076, 'triangle'], [59, 0.2, 0.54, 0.055, 'sine'], [64, 0.34, 0.68, 0.05, 'sine']],
  treasureReveal: [[60,0,.18,.035,'triangle'],[72,.08,.32,.028,'sine']],
  treasureClaim: [[67,0,.16,.04,'triangle'],[79,.08,.24,.034,'sine'],[84,.18,.32,.024,'sine']],
  // Emergency fallbacks for the cached legendary Foley (D major add9 arpeggio / ascending seal).
  legendaryReveal: [[38,0,.55,.07,'triangle'],[74,.3,.5,.04,'sine'],[78,.37,.5,.035,'sine'],[81,.44,.55,.032,'sine'],[86,.51,.7,.028,'sine'],[88,.58,.75,.02,'sine']],
  legendaryClaim: [[43,0,.3,.06,'triangle'],[81,.02,.3,.038,'sine'],[88,.07,.4,.032,'sine'],[93,.12,.5,.024,'sine']],
  hitNormal: [[45, 0, .07, .025, 'triangle'], [76, .012, .055, .016, 'sine']],
  hitHeavy: [[31, 0, .14, .055, 'triangle'], [43, .012, .13, .032, 'sawtooth'], [65, .04, .18, .024, 'triangle']],
  hitCritical: [[38, 0, .12, .049, 'triangle'], [77, .015, .11, .035, 'sawtooth'], [89, .05, .2, .028, 'sine'], [96, .12, .22, .016, 'sine']],
  hitElemental: [[79, 0, .09, .028, 'sawtooth'], [91, .02, .13, .023, 'triangle'], [84, .07, .18, .018, 'sine']],
  hitEvolved: [[33, 0, .19, .044, 'triangle'], [57, .025, .17, .034, 'sawtooth'], [76, .09, .24, .023, 'sine']],
  hitHero: [[41, 0, .15, .047, 'triangle'], [65, .015, .19, .033, 'triangle'], [84, .08, .25, .025, 'sine'], [91, .16, .23, .016, 'sine']],
  eliteKill: [[36, 0, .21, .048, 'triangle'], [48, .05, .25, .036, 'sawtooth'], [67, .13, .28, .027, 'sine']],
  // Soft double heartbeat and a descending minor resonance; PCM is preferred.
  'low-health': [[40, 0, .23, .055, 'sine'], [52, .025, .18, .032, 'triangle'], [38, .25, .29, .043, 'sine'], [57, .15, .55, .021, 'sine'], [56, .37, .65, .019, 'sine']],
  hurt: [[42, 0, 0.2, 0.07, 'sawtooth'], [35, 0.06, 0.19, 0.05, 'triangle'], [30, 0.12, 0.13, 0.022, 'sine']],
  // Emergency fallback only: the primary hurt cues use original cached PCM.
  'hurt-heavy': [[34, 0, .22, .075, 'triangle'], [47, .025, .12, .045, 'sine']],
  'hurt-critical': [[38, 0, .20, .075, 'triangle'], [68, .012, .14, .04, 'triangle'], [79, .03, .12, .022, 'sine']],
  'hurt-extreme': [[29, 0, .3, .08, 'triangle'], [41, .018, .21, .05, 'sine'], [57, .03, .15, .035, 'triangle']],
  pickup: [[81, 0, 0.1, 0.033, 'sine'], [88, 0.06, 0.16, 0.025, 'triangle'], [93, 0.12, 0.15, 0.014, 'sine']],
  pickupBurst: [[72, 0, 0.14, 0.05, 'triangle'], [84, 0.04, 0.18, 0.044, 'sine'], [88, 0.09, 0.2, 0.03, 'triangle'], [96, 0.14, 0.24, 0.022, 'sine']],
  evolution: [[43, 0, 0.38, 0.065, 'triangle'], [55, 0.04, 0.4, 0.055, 'sawtooth'], [67, 0.14, 0.45, 0.042, 'triangle'], [79, 0.24, 0.48, 0.035, 'sine'], [91, 0.36, 0.5, 0.025, 'sine']],
  scene: [[57, 0, 0.35, 0.035, 'sine'], [64, 0.1, 0.52, 0.032, 'triangle'], [76, 0.26, 0.64, 0.022, 'sine']],
  deny: [[56, 0, 0.11, 0.026, 'triangle'], [49, 0.09, 0.18, 0.019, 'sine']],
  victory: [[64, 0, 0.28, 0.043, 'triangle'], [67, 0.13, 0.34, 0.035, 'sine'], [76, 0.29, 0.43, 0.023, 'sine']],
  defeat: [[52, 0, 0.44, 0.06, 'triangle'], [47, 0.2, 0.52, 0.05, 'sawtooth'], [40, 0.44, 0.74, 0.05, 'sine']],
  bolt: [[83, 0, 0.17, 0.045, 'sawtooth'], [95, 0.04, 0.12, 0.035, 'triangle']],
  frost: [[81, 0, 0.3, 0.035, 'sine'], [88, 0.1, 0.46, 0.03, 'triangle']],
  meteor: [[45, 0, 0.39, 0.067, 'sawtooth'], [52, 0.08, 0.34, 0.042, 'triangle']],
  vortex: [[52, 0, 0.5, 0.06, 'triangle'], [59, 0.16, 0.5, 0.033, 'sine']],
  // Finite fallback only; normal basic attacks use the original PCM Foley.
  'knight-basic': [[50,0,.13,.047,'triangle'],[79,.018,.10,.024,'triangle']],
  'ranger-basic': [[74,0,.07,.045,'triangle'],[88,.018,.095,.024,'sine']],
  'wizard-basic': [[53,0,.18,.053,'sine'],[65,.035,.20,.024,'triangle']],
  'shadowblade-basic': [[86,0,.066,.020,'sawtooth'],[80,.048,.08,.022,'triangle']],
  'spirit-summoner-basic': [[64,0,.10,.022,'triangle'],[75,.034,.22,.04,'sine'],[84,.081,.22,.021,'sine']],
  'crimson-paladin-basic': [[39,0,.15,.062,'triangle'],[68,.018,.175,.029,'triangle']],
  'knight-special': [[35, 0, .32, .08, 'triangle'], [53, .015, .25, .05, 'sawtooth'], [74, .055, .4, .035, 'triangle'], [60, .16, .55, .03, 'sine']],
  'ranger-special': [[82, 0, .12, .045, 'triangle'], [86, .075, .17, .04, 'triangle'], [91, .15, .22, .045, 'sine'], [60, .22, .38, .035, 'triangle']],
  'wizard-special': [[48, 0, .45, .06, 'triangle'], [67, .06, .35, .04, 'sine'], [31, .22, .4, .07, 'sawtooth'], [79, .26, .65, .035, 'sine']],
  // Shadow: sharp paired blade accents and a descending, dark afterimage.
  'shadowblade-special': [[43, 0, 0.22, 0.078, 'triangle'], [88, 0, 0.09, 0.035, 'sawtooth'], [76, 0.075, 0.13, 0.043, 'sawtooth'], [57, 0.14, 0.25, 0.04, 'triangle'], [31, 0.19, 0.3, 0.045, 'sine']],
  // Spirit: rising spectral layers converge into a soft, airy resonance.
  'spirit-summoner-special': [[48, 0, 0.65, 0.051, 'sine'], [67, 0.025, 0.45, 0.041, 'triangle'], [75, 0.12, 0.55, 0.038, 'sine'], [82, 0.25, 0.68, 0.03, 'sine'], [87, 0.36, 0.69, 0.022, 'triangle']],
  // Paladin: weighty shield impact, metallic overtones and a protective chord.
  'crimson-paladin-special': [[36, 0, 0.36, 0.085, 'triangle'], [48, 0.018, 0.19, 0.052, 'sawtooth'], [79, 0.035, 0.24, 0.032, 'triangle'], [55, 0.13, 0.61, 0.052, 'triangle'], [67, 0.21, 0.58, 0.037, 'sine'], [72, 0.29, 0.55, 0.024, 'sine']],
  // Burst fallback: low blast, fractured overtone, falling ember tail.
  'crimson-paladin-retribution': [[31, 0, 0.42, 0.085, 'sawtooth'], [43, 0.01, 0.3, 0.06, 'triangle'], [86, 0.02, 0.16, 0.03, 'sawtooth'], [62, 0.08, 0.45, 0.04, 'triangle'], [50, 0.2, 0.6, 0.03, 'sine']],
}

/** Cues that also get a short percussive noise burst. */
export const NOISE_CUES: ReadonlySet<SfxCue> = new Set<SfxCue>(['knight', 'dash', 'hurt', 'boss'])

/** Precomputed, distinct musical accents; no additional per-hit audio allocation. */
const STREAK_TONES: Readonly<Record<number, readonly SfxTone[]>> = {
  10: SFX_CUES.killStreak,
  25: [[43,0,.22,.052,'triangle'],[55,.06,.24,.045,'sawtooth'],[67,.15,.32,.033,'triangle'],[79,.23,.45,.028,'sine']],
  50: [[36,0,.28,.058,'triangle'],[55,.04,.25,.046,'sawtooth'],[64,.12,.34,.037,'triangle'],[76,.22,.42,.029,'sine'],[88,.36,.35,.018,'sine']],
  100: [[31,0,.35,.065,'triangle'],[43,.04,.36,.046,'sawtooth'],[55,.14,.4,.038,'triangle'],[67,.26,.46,.031,'sine'],[79,.4,.4,.025,'sine']],
  200: [[28,0,.39,.064,'triangle'],[40,.035,.42,.048,'sawtooth'],[55,.13,.45,.042,'triangle'],[64,.26,.49,.033,'sine'],[76,.4,.53,.025,'sine'],[88,.53,.48,.018,'sine']],
  500: [[24,0,.48,.07,'triangle'],[36,.04,.45,.049,'sawtooth'],[48,.16,.46,.043,'triangle'],[67,.29,.55,.036,'sine'],[79,.46,.62,.029,'sine'],[91,.64,.65,.02,'sine']],
}
export function milestoneTones(count: number): readonly SfxTone[] {
  return STREAK_TONES[count] ?? SFX_CUES.killStreak
}

const TREASURE_TONES: readonly (readonly SfxTone[])[] = [
  SFX_CUES.treasureReveal,
  [[55,0,.18,.035,'triangle'],[67,.09,.25,.035,'sine'],[79,.18,.30,.025,'sine']],
  [[48,0,.22,.05,'triangle'],[60,.07,.30,.036,'triangle'],[72,.17,.35,.03,'sine'],[84,.28,.34,.023,'sine']],
  [[36,0,.35,.058,'triangle'],[48,.04,.36,.044,'sawtooth'],[67,.14,.38,.037,'triangle'],[79,.27,.42,.028,'sine'],[91,.40,.48,.02,'sine']],
  [[33,0,.29,.055,'triangle'],[46,.04,.34,.045,'sawtooth'],[58,.14,.36,.033,'triangle'],[65,.24,.38,.025,'sine']],
]
export function treasureTones(tier: number): readonly SfxTone[] {
  return TREASURE_TONES[tier] ?? SFX_CUES.treasureReveal
}

/** Claim celebrates the actual acquired relic, independently of the chest reveal tier. */
const TREASURE_CLAIM_TONES: readonly (readonly SfxTone[])[] = [
  SFX_CUES.treasureClaim,
  [[60,0,.18,.042,'triangle'],[72,.05,.22,.034,'sine'],[84,.14,.28,.025,'sine']],
  [[48,0,.22,.052,'triangle'],[67,.04,.25,.034,'sawtooth'],[79,.12,.3,.027,'triangle'],[91,.23,.34,.018,'sine']],
  [[36,0,.28,.06,'triangle'],[55,.045,.32,.04,'sawtooth'],[67,.14,.38,.035,'triangle'],[79,.27,.42,.027,'sine'],[91,.4,.45,.018,'sine']],
  [[39,0,.22,.05,'triangle'],[46,.03,.24,.036,'sawtooth'],[58,.12,.32,.03,'triangle'],[65,.22,.36,.022,'sine']],
]
export function treasureClaimTones(tier: number): readonly SfxTone[] {
  return TREASURE_CLAIM_TONES[tier] ?? SFX_CUES.treasureClaim
}
