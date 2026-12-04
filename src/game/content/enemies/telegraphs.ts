import { BALANCE } from '../../config'
import { ENEMY_DEFINITIONS } from './definitions'
import { FACTION_BEAM_LENGTH, FACTION_BEAM_HALF_WIDTH, factionBerserkerRadius, FACTION_FRONT_GUARD_DOT, isIronwallActive, type FactionRuntime } from './runtime'
import { activeSoulLink, isLiveSoulLink } from './soul-link'
import { drawZoneMotes } from '../../render/energy-art'
import { drawEnemyRelease, drawEnemyZone } from '../../render/enemy-motion'

const frontHalfAngle = Math.acos(FACTION_FRONT_GUARD_DOT)

/**
 * Read-only Canvas 2D warning overlay for the integration-owned renderer.
 * No gradients, allocations, animation loops, or gameplay mutations.
 */
export function drawFactionTelegraphs(
  ctx: CanvasRenderingContext2D, runtime: FactionRuntime, ox: number, oy: number,
  reduced = false, width = Infinity, height = Infinity,
): void {
  const visible = (x: number, y: number, radius: number) =>
    x + radius >= 0 && y + radius >= 0 && x - radius <= width && y - radius <= height
  ctx.save()
  ctx.lineWidth = 3
  ctx.globalAlpha = 0.7
  for (const enemy of runtime.enemies) {
    if (enemy.hp <= 0) continue
    if (enemy.variant === 'spellguard' && enemy.ironwallPhase !== undefined && isIronwallActive(enemy)) {
      const x = enemy.x + ox, y = enemy.y + oy, radius = enemy.radius + 8
      if (visible(x, y, radius)) {
        const facing = Math.atan2(enemy.facingY, enemy.facingX)
        ctx.strokeStyle = '#9dd9ee'
        ctx.globalAlpha = reduced ? .85 : .65 + .2 * Math.min(1, (BALANCE.enemies.ironwallCandidate.periodSeconds - enemy.ironwallPhase) / .25)
        ctx.beginPath(); ctx.arc(x, y, radius, facing - frontHalfAngle, facing + frontHalfAngle); ctx.stroke()
        ctx.globalAlpha = .7
      }
    }
    if ((enemy.releaseFx ?? 0) > 0 && enemy.kind !== 'fire-imp' && enemy.kind !== 'plague-carrier' && enemy.affix !== 'frost') {
      const beam = enemy.kind === 'crystal-sentinel'
      const size = beam ? FACTION_BEAM_LENGTH : enemy.kind === 'necromancer' ? 220 : enemy.kind === 'dark-archer' || enemy.kind === 'frost-wraith' ? 64 : enemy.affix === 'quake' ? factionBerserkerRadius(enemy) * 2 : (enemy.radius + 50) * 2
      drawEnemyRelease(ctx, enemy.kind, enemy.x + ox, enemy.y + oy, Math.atan2(enemy.facingY, enemy.facingX), size, beam ? FACTION_BEAM_HALF_WIDTH * 2 : size, enemy.releaseFx!, reduced, width, height)
    }
    if (enemy.state !== 'windup' && enemy.state !== 'attack') continue
    ctx.strokeStyle = enemy.ragePending ? '#ffb276' : enemy.variant === 'night-sniper' ? '#e5bcff' : enemy.variant === 'phantom-hunter' ? '#c4a9ff' : ENEMY_DEFINITIONS[enemy.kind].telegraphColor
    ctx.beginPath()
    if (enemy.kind === 'crystal-sentinel') {
      // The beam uses the direction locked at windup, never the live hero position.
      const x = enemy.x + ox, y = enemy.y + oy
      const tx = x + enemy.facingX * FACTION_BEAM_LENGTH, ty = y + enemy.facingY * FACTION_BEAM_LENGTH
      if (enemy.variant === 'astral-artillery') {
        const radius = FACTION_BEAM_HALF_WIDTH
        if (Math.max(x,tx) < -radius || Math.min(x,tx) > width+radius || Math.max(y,ty) < -radius || Math.min(y,ty) > height+radius) continue
        const cap = ctx.lineCap
        ctx.lineCap = 'round'; ctx.lineWidth = radius * 2; ctx.globalAlpha = reduced ? .38 : .24 + .14 * (1-Math.min(1,enemy.timer / 1.2))
        ctx.moveTo(x,y); ctx.lineTo(tx,ty); ctx.stroke()
        ctx.lineCap = cap; ctx.lineWidth = 3; ctx.globalAlpha = .7
        continue
      }
      ctx.moveTo(x,y); ctx.lineTo(tx,ty)
    } else if (enemy.variant === 'frost-weaver') {
      const rule = BALANCE.enemies.frostWeaverCandidate
      const x=enemy.x+ox,y=enemy.y+oy,tx=x+enemy.facingX*rule.length,ty=y+enemy.facingY*rule.length
      if (Math.max(x,tx)<-rule.radius || Math.min(x,tx)>width+rule.radius || Math.max(y,ty)<-rule.radius || Math.min(y,ty)>height+rule.radius) continue
      ctx.moveTo(x,y);ctx.lineTo(tx,ty)
    } else if (enemy.kind === 'shadow-assassin' || enemy.kind === 'dark-archer' || enemy.kind === 'frost-wraith') {
      // Aimed missile and dash warnings follow their locked direction instead of an unrelated circle.
      const x = enemy.x + ox, y = enemy.y + oy
      const tx = enemy.aimX + ox, ty = enemy.aimY + oy
      if (Math.max(x, tx) < -30 || Math.min(x, tx) > width + 30 || Math.max(y, ty) < -30 || Math.min(y, ty) > height + 30) continue
      ctx.moveTo(x, y)
      ctx.lineTo(tx, ty)
    } else {
      const radius = enemy.kind === 'fire-imp' ? 82
        : enemy.kind === 'plague-carrier' ? (enemy.variant === 'corruption-apostle' ? BALANCE.enemies.corruptionApostleCandidate.radius : 75)
          : enemy.kind === 'shield-guardian' ? enemy.radius + 50
            : enemy.kind === 'berserker' ? factionBerserkerRadius(enemy)
              : enemy.kind === 'phantom' ? enemy.radius + 48
                : enemy.kind === 'necromancer' ? (enemy.variant === 'abyss-priest' ? BALANCE.enemies.abyssPriestCandidate.radius : 110) : enemy.radius + 45
      const aimed = enemy.kind === 'fire-imp' || enemy.kind === 'plague-carrier' || enemy.variant === 'void-walker'
      const x = (aimed ? enemy.aimX : enemy.x) + ox
      const y = (aimed ? enemy.aimY : enemy.y) + oy
      if (!visible(x, y, radius)) continue
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      ctx.stroke()
      drawZoneMotes(ctx, x, y, radius, 0, enemy.timer, ENEMY_DEFINITIONS[enemy.kind].telegraphColor, reduced)
      continue
    }
    ctx.stroke()
  }
  const link = activeSoulLink(runtime)
  if (link) {
    const x = link.target.x + ox, y = link.target.y + oy, radius = link.target.radius + 8
    if (visible(x, y, radius)) {
      ctx.strokeStyle = '#9dd9ee'
      ctx.globalAlpha = 0.85
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  if (runtime.priestLinks) for (const shield of runtime.priestLinks) {
    if (!isLiveSoulLink(shield)) continue
    const x = shield.target.x + ox, y = shield.target.y + oy, radius = shield.target.radius + 8
    if (!visible(x, y, radius)) continue
    ctx.strokeStyle = '#9dd9ee'
    ctx.globalAlpha = reduced ? .85 : .55 + .3 * Math.min(1, shield.remaining / .3)
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke()
  }
  // Zones remain visible while armed and after activation until their finite lifetime ends.
  for (const zone of runtime.zones) {
    if (zone.life <= 0) continue
    if (zone.endX !== undefined && zone.endY !== undefined) {
      const x=zone.x+ox,y=zone.y+oy,tx=zone.endX+ox,ty=zone.endY+oy,r=zone.radius
      if (Math.max(x,tx)<-r || Math.min(x,tx)>width+r || Math.max(y,ty)<-r || Math.min(y,ty)>height+r) continue
      const cap=ctx.lineCap
      ctx.lineCap='round';ctx.lineWidth=r*2;ctx.strokeStyle='#83defc';ctx.globalAlpha=reduced?.45:.3+.15*(1-Math.min(1,zone.delay/BALANCE.enemies.frostWeaverCandidate.warningSeconds))
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke()
      ctx.lineWidth=3;ctx.lineCap=cap;ctx.globalAlpha=.7
      continue
    }
    if (!visible(zone.x + ox, zone.y + oy, zone.radius)) continue
    ctx.strokeStyle = zone.status === 'freeze' ? '#83defc'
      : zone.status === 'poison' ? '#b4ed64' : '#ff956f'
    ctx.globalAlpha = zone.delay > 0 ? 0.85 : 0.5
    ctx.beginPath()
    ctx.arc(zone.x + ox, zone.y + oy, zone.radius, 0, Math.PI * 2)
    ctx.stroke()
    if (zone.delay > 0 || !drawEnemyZone(ctx, zone.kind, zone.x + ox, zone.y + oy, zone.radius, zone.life, reduced))
      drawZoneMotes(ctx, zone.x + ox, zone.y + oy, zone.radius, 0, zone.life, String(ctx.strokeStyle), reduced)
  }
  ctx.restore()
}
