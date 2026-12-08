/** Candidate attack cadence for the two chapter-only bosses, not an activation gate.
 * The host must use its authoritative combat clock and hold the phase during transitions.
 * The same frozen warning geometry is used for drawing and the release check. */
export type ChapterBossId = 'celestial-archon' | 'eclipse-devourer'
export const chapterBossPresentation = {
  'celestial-archon': { title: 'Celestial Archon', color: '#ffe2a1' },
  'eclipse-devourer': { title: 'Eclipse Devourer', color: '#f78aa1' },
} as const
export type ChapterBossPhase = 1 | 2 | 3
export type ChapterBossAttack = 'light-verdict' | 'dark-verdict' | 'broken-seal' | 'corruption' | 'devour' | 'eclipse-ring'
type Point = Readonly<{x: number; y: number}>
type Attack = Readonly<{
  id: ChapterBossAttack; target: 'hero' | 'boss'; radius: number; inner: number
  warning: number; active: number; rest: number
}>
const light: Attack = { id: 'light-verdict', target: 'hero', radius: 118, inner: 0, warning: 1.1, active: .26, rest: 1.9 }
const dark: Attack = { id: 'dark-verdict', target: 'boss', radius: 255, inner: 102, warning: 1.25, active: .28, rest: 2 }
const seal: Attack = { id: 'broken-seal', target: 'hero', radius: 144, inner: 52, warning: 1.15, active: .32, rest: 1.73 }
// This tell starts centered on the hero. Leave walking time to exit
// even after the Chapter IV invasion's real 1.2 s Frost Wraith freeze.
const corruption: Attack = { id: 'corruption', target: 'hero', radius: 124, inner: 0, warning: 1.56, active: .34, rest: 1.95 }
const devour: Attack = { id: 'devour', target: 'boss', radius: 155, inner: 0, warning: 1.05, active: .26, rest: 1.76 }
const eclipse: Attack = { id: 'eclipse-ring', target: 'boss', radius: 284, inner: 110, warning: 1.38, active: .36, rest: 1.9 }
export const CHAPTER_BOSS_PATTERNS = {
  'celestial-archon': { 1: [light], 2: [dark, light], 3: [seal, dark, light] },
  'eclipse-devourer': { 1: [corruption], 2: [devour, corruption], 3: [eclipse, corruption, devour] },
} as const
const phaseLabels = {
  'celestial-archon': { 1: 'Ascension', 2: 'Judgment', 3: 'Cataclysm' },
  'eclipse-devourer': { 1: 'Corruption', 2: 'Devour', 3: 'Total Eclipse' },
} as const
export function chapterBossPhaseLabel(boss: ChapterBossId, phase: ChapterBossPhase) {
  return phaseLabels[boss][phase]
}
export type ChapterBossWarning = Readonly<{
  id: ChapterBossAttack; point: Point; phase: ChapterBossPhase; radius: number; inner: number
  issuedAt: number; releasesAt: number; clearsAt: number
}>
export type ChapterBossTimelineEvent =
  | { type: 'phase'; phase: ChapterBossPhase }
  | { type: 'warning' | 'release'; warning: ChapterBossWarning }
type Frame = Readonly<{ now: number; phase: ChapterBossPhase; boss: Point; hero: Point; running: boolean; allowNewWarning?: boolean }>
const pointIsFinite = ({x,y}: Point) => Number.isFinite(x) && Number.isFinite(y)

export function chapterBossWarningOverlaps(w: ChapterBossWarning, actor: Point, radius: number): boolean {
  if (!pointIsFinite(actor) || !Number.isFinite(radius) || radius < 0) return false
  const distance2 = (actor.x - w.point.x) ** 2 + (actor.y - w.point.y) ** 2
  return distance2 <= (w.radius + radius) ** 2 && distance2 >= Math.max(0, w.inner - radius) ** 2
}
export function createChapterBossTimeline(id: ChapterBossId, startsAt: number) {
  if (!Number.isFinite(startsAt)) throw new RangeError('Non-finite chapter boss start clock')
  let time = startsAt, phase: ChapterBossPhase = 1, nextAt = time + 1.2, index = 0
  let warning: ChapterBossWarning | null = null, released = false, cancelled = false
  return {
    warning: () => warning,
    cancel() { cancelled = true; warning = null },
    advance(frame: Frame): ChapterBossTimelineEvent | null {
      const {now, phase: requested, boss, hero, running} = frame
      if (cancelled || !running || !Number.isFinite(now) || now < time || !pointIsFinite(boss) || !pointIsFinite(hero)) return null
      time = now
      if (requested > phase) {
        // A damage burst may request a later phase. Reveal the intervening phase
        // and give its entry animation enough time before emitting another phase.
        if (now < nextAt && index === 0 && !warning) return null
        phase = (phase + 1) as ChapterBossPhase
        index = 0; nextAt = now + 1.35; warning = null
        return {type: 'phase', phase}
      }
      if (warning) {
        if (now >= warning.clearsAt) warning = null
        else if (now >= warning.releasesAt && !released) {
          released = true
          return {type: 'release', warning}
        } else return null
      }
      if (now < nextAt || frame.allowNewWarning === false) return null
      const attacks = CHAPTER_BOSS_PATTERNS[id][phase]
      const attack = attacks[index++ % attacks.length]!
      const target = attack.target === 'hero' ? hero : boss
      const point = Object.freeze({x:target.x, y:target.y})
      const releasesAt = now + attack.warning, clearsAt = releasesAt + attack.active
      nextAt = clearsAt + attack.rest
      warning = Object.freeze({
        id: attack.id, point, phase, radius: attack.radius, inner: attack.inner, issuedAt: now, releasesAt, clearsAt,
      })
      released = false
      return {type: 'warning', warning}
    },
  }
}

export const CHAPTER_BOSS_ACTORS = {
  'celestial-archon': { hp: 4400, radius: 48, speed: 42, linger: 135 },
  'eclipse-devourer': { hp: 5200, radius: 50, speed: 49, linger: 122 },
} as const
export const CHAPTER_BOSS_DAMAGE: Readonly<Record<ChapterBossAttack, number>> = {
  'light-verdict': 18, 'dark-verdict': 20, 'broken-seal': 25, 'corruption': 19, 'devour': 26, 'eclipse-ring': 28,
}
