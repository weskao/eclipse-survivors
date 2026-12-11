import { BALANCE } from './config'
import { damageHero } from './combat'
import { ENEMY_DEFINITIONS } from './content/enemies/definitions'
import { FACTION_VARIANT_RULES, type FactionEnemy } from './content/enemies/runtime'
import { runModifiers } from './content/difficulty/run-config'
import type { GameHooks, GameState, Mob } from './types'

const tuning = BALANCE.enemies

/** One strongest body after active attacks. No scan while immune, no per-actor allocation.
 * Use gameplay radii, not illustration bounds; reuse the authoritative damage gate. */
export function resolveBodyContact(s: GameState, hooks: GameHooks, factions?: readonly FactionEnemy[]): void {
  const hero=s.hero
  if(!hero || s.mode!=='play' || hero.hp<=0 || hero.inv>0 || hero.dash>0) return
  let source: Mob | FactionEnemy | undefined
  let strongest=0
  const modeDamage=runModifiers(s).enemyDamage
  // Faction attack damage already contains the tier; apply the combined contact coefficient once.
  const factionModeDamage=modeDamage/(s.difficulty?.unscaledModifiers.enemyDamage??1)
  for(const e of s.mobs){
    if(e.hp<=0 || e.deferredBossHit || (e.bodyContactSafeUntil??0)>s.time || (e.weaknessRemaining??0)>0) continue
    const dx=e.x-hero.x,dy=e.y-hero.y
    if(dx*dx+dy*dy >= (e.r+tuning.contactHeroRadius)**2) continue
    // Only soften positive time-grown attack increments, preserving initial mode/elite pressure.
    // Use the actor's live attack, not current clock: older spawns retain their original strength.
    const initialDamage=Math.round(tuning.baseDamage*modeDamage*(e.elite?tuning.eliteDamageMultiplier:1))
    const contactAttack=e.dmg-Math.max(0,e.dmg-initialDamage)*(1-tuning.contactGrowthFactor)
    const bossId=e.chapterBossId??e.bossArtId
    const scale=bossId ? modeDamage : e.type==='boss' ? e.dmg/tuning.bossDamage : contactAttack/tuning.baseDamage
    const amount=Math.round(tuning.contactDamage[bossId??e.type]*scale*(e.elite?tuning.contactEliteMultiplier:1))
    if(amount>strongest){strongest=amount;source=e}
  }
  if(factions) for(const e of factions){
    if(e.hp<=0 || e.state==='phase') continue
    const dx=e.x-hero.x,dy=e.y-hero.y
    if(dx*dx+dy*dy >= (e.radius+tuning.contactHeroRadius)**2) continue
    const variant=e.variant ? FACTION_VARIANT_RULES[e.variant] : undefined
    const amount=Math.round((variant?.contactDamage??tuning.contactDamage[e.kind])*(e.damage/(variant?.damage??ENEMY_DEFINITIONS[e.kind].damage))*factionModeDamage*(e.affix?tuning.contactEliteMultiplier:1))
    if(amount>strongest){strongest=amount;source=e}
  }
  if(!source) return
  if('type' in source) damageHero(s,strongest,hooks,source,{bodyContact:true})
  else damageHero(s,strongest,hooks,undefined,{
    rank:source.affix?'elite':'ordinary',contact:true,bodyContact:true,
    angle:Math.atan2(hero.y-source.y,hero.x-source.x),factionSource:source,
  })
}
