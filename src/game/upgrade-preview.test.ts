import { describe, expect, it } from 'vitest'
import { UP } from './constants'
import { EVOLUTIONS } from './evolutions'
import { WEAPON_SPECS } from './content/weapons/abilities'
import { EVOLUTION2_RECIPES } from './content/evolution2/recipes'
import { equippedSkillStats, upgradeStatPreview } from './upgrade-preview'
import { BALANCE } from './config'

describe('level-up stat comparisons', () => {
  it('covers every built-in skill and arsenal weapon at each available rank', () => {
    for (const ability of [...UP, ...WEAPON_SPECS.map(w => ({ id: 'weapons:' + w.key, maxLevel: BALANCE.weapons.maxLevel }))]) {
      for (let rank = 0; rank < ability.maxLevel; rank++) {
        const rows = upgradeStatPreview(ability.id, rank, ability.maxLevel)
        expect(rows?.length, ability.id + ':' + rank).toBeGreaterThan(0)
        expect(rows?.every(row => row.before !== row.after)).toBe(true)
      }
      expect(upgradeStatPreview(ability.id, ability.maxLevel, ability.maxLevel)).toBeUndefined()
    }
  })
  it('shows cumulative bonuses and shorter intervals without changing game balance', () => {
    expect(upgradeStatPreview('damage', 1, 5)?.[0]).toEqual({ label: '技能攻擊倍率', before: '128%', after: '163.84%' })
    expect(upgradeStatPreview('bolt', 1, 5)).toContainEqual({ label: '技能冷卻時間', before: '1.82s', after: '1.64s' })
    expect(upgradeStatPreview('bolt', 0, 5)).toContainEqual({ label: '技能冷卻時間', before: '—', after: '1.82s' })
  })
  it('keeps hero mastery and covers all evolution unlocks', () => {
    expect(upgradeStatPreview('heroes:shadow-precision', 0, 3)?.[0]?.after).toBe('188%')
    for (const evo of [...EVOLUTIONS, ...EVOLUTION2_RECIPES]) {
      expect(upgradeStatPreview(evo.id, 0, 1)?.[0]?.before).toBe('—')
      expect(upgradeStatPreview(evo.id, 0, 1)?.[0]?.after).toMatch(/s$/)
    }
  })
})

it('shows distinct non-damage capstone improvements for every arsenal weapon',()=>{
  const labels=['彈跳次數','穿透數量','技能作用範圍','技能作用範圍','穿透數量','效果持續時間','彈跳次數','技能冷卻時間','光束寬度','技能作用範圍','穿透數量','效果持續時間']
  WEAPON_SPECS.forEach((weapon,i)=>{
    const rows=upgradeStatPreview('weapons:'+weapon.key,4,5)!
    expect(rows.some(row=>row.label===labels[i]),weapon.key).toBe(true)
  })
})

describe('equipped rank base stats', () => {
  it('matches the shared choice formulas at the owned rank, including the cap', () => {
    for (const ability of [...UP, ...WEAPON_SPECS.map(w => ({ id: 'weapons:' + w.key, maxLevel: BALANCE.weapons.maxLevel }))]) {
      for (let rank = 1; rank <= ability.maxLevel; rank++) {
        const owned = equippedSkillStats(ability.id, rank, ability.maxLevel)
        expect(owned.length, ability.id + ':' + rank).toBeGreaterThan(0)
        expect(new Set(owned.map(row => row.label)).size).toBe(owned.length)
        for (const choice of upgradeStatPreview(ability.id, rank - 1, ability.maxLevel) ?? []) {
          // Inactive or expired threshold effects have no row in the owned view.
          if (choice.after !== '0' && choice.after !== '0s' && choice.after !== '0%')
            expect(owned).toContainEqual({ label: choice.label, value: choice.after })
        }
      }
    }
  })
  it('shows constant strike parameters, evolutions and mastery without inventing data', () => {
    expect(equippedSkillStats('bolt', 2, 5)).toEqual(expect.arrayContaining([
      { label: '技能傷害倍率', value: '140%' }, { label: '技能作用範圍', value: '470' },
      { label: '目標數量', value: '4' }, { label: '技能冷卻時間', value: '1.64s' },
    ]))
    expect(equippedSkillStats('heroes:shadow-precision', 3, 3)).toContainEqual({ label: '暴擊傷害倍率', value: upgradeStatPreview('heroes:shadow-precision', 2, 3)![0]!.after })
    expect(equippedSkillStats('evolution2:nightfall-torrent', 1, 1)).toContainEqual({ label: '技能作用範圍', value: '350' })
    expect(equippedSkillStats('unknown:weapon', 1, 5)).toEqual([])
    expect(equippedSkillStats('bolt', 0, 5)).toEqual([])
    expect(equippedSkillStats('bolt', 6, 5)).toEqual([])
  })
})
