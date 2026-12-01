export type RushReward = 'heal' | 'upgrade' | 'relic'

/** The runtime owns choice consumption; these callbacks own actual gameplay effects. */
export function commitRushReward(kind: RushReward, missingFraction: number, hero: {hp:number;max:number}, heal:(n:number)=>number, upgrade:()=>boolean, relic:()=>boolean): boolean {
  if (!Number.isFinite(hero.hp) || hero.hp <= 0 || !Number.isFinite(hero.max) || hero.max < hero.hp) return false
  switch (kind) {
    case 'heal': {
      const amount = (hero.max - hero.hp) * missingFraction
      return Number.isFinite(amount) && amount > 0 && heal(amount) > 0
    }
    case 'upgrade': return upgrade()
    case 'relic': return relic()
  }
}
