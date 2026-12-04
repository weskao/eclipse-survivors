import type { Point } from '../types'
type Actor = Point & { hp: number; type: string }
type Drop = Point & { dead?: boolean }
type RangedHero = Point & { range: number; speed: number }
const STILL = {x:0,y:0}
const DIRECTIONS = Array.from({length:8},(_,i)=>({x:Math.cos(i*Math.PI/4),y:Math.sin(i*Math.PI/4)}))

/** Offline only: sample visible legacy actors and XP. Never write game state,
 * change damage, predict RNG or force a hit. The terrain owner validates movement. */
export function rangerMove(hero: RangedHero, actors: readonly Actor[], drops: readonly Drop[], clear: (point: Point)=>boolean): Point {
  const living = actors.filter(a=>a.hp>0)
  const distance = (a: Point,b: Point) => Math.hypot(a.x-b.x,a.y-b.y)
  const nearest = (points: readonly Point[]) => points.reduce<Point|undefined>((best,p)=>!best || distance(hero,p)<distance(hero,best)?p:best,undefined)
  const threat = nearest(living)
  const close = !!threat && distance(hero,threat)<hero.range*.35
  const boss = nearest(living.filter(a=>a.type==='boss'))
  const drop = nearest(drops.filter(d=>!d.dead && distance(hero,d)<=hero.range))
  const goal = boss && distance(hero,boss)>hero.range*.8 ? boss : drop ?? (!boss && threat && distance(hero,threat)>hero.range*.8 ? threat : undefined)
  if (!close && !goal) return STILL
  const step = hero.speed*.2
  const score = (p: Point) => close
    ? living.reduce((min,a)=>Math.min(min,distance(p,a)),Infinity)
    : -distance(p,goal!)
  let best = STILL, bestScore = score(hero)
  for (const d of DIRECTIONS) {
    const point = {x:hero.x+d.x*step,y:hero.y+d.y*step}
    if (!clear(point)) continue
    const value = score(point)
    if (value>bestScore+1e-6) { best=d; bestScore=value }
  }
  return best
}
