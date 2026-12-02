/** Report exact active Battle review clips; art candidate folders do not count. */
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'

const root = 'docs/art-review/es4-hero-rig'
const heroes = {
  knight: '騎士', ranger: '遊俠', wizard: '法師', shadowblade: '影刃行者',
  'spirit-summoner': '靈魂召喚師', 'crimson-paladin': '赤紅聖騎士',
}
const directions = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE']
const poses = ['idle', 'run', 'basic', 'special', 'dash', 'hurt', 'death', 'victory', 'windup', 'hold']
const data = Object.fromEntries(Object.keys(heroes).map(hero => [
  hero, Object.fromEntries(poses.map(pose => [pose, []])),
]))
const active = new Set()
for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
  const assetPath = file.split('\\').join('/')
  if (!assetPath.endsWith('/manifest.json')) continue
  const path = join(root, file)
  if (!existsSync(join(dirname(path), 'hero-rig-atlas.webp'))) continue
  const clip = JSON.parse(readFileSync(path, 'utf8'))
  const name = assetPath.split('/')[0]
  assert.ok(Object.hasOwn(data, name) && name === clip.hero, `Unknown rig hero: ${assetPath}`)
  const facing = directions[clip.direction]
  assert.ok(facing, `Invalid exact facing: ${assetPath}`)
  const dir = posix.dirname(assetPath)
  assert.ok(dir === name || dir === `${name}/${facing.toLowerCase()}`, `Facing/path mismatch: ${assetPath}`)
  const key = `${name}:${facing}`
  assert.ok(!active.has(key), `Duplicate exact hero and facing: ${key}`)
  active.add(key)
  if (clip.native3x !== true) continue
  for (const pose of clip.poses) {
    const kind = pose === 'attack' || pose === 'cast' ? 'basic' : pose
    assert.ok(Object.hasOwn(data[name], kind), `Unsupported pose: ${pose}`)
    if (kind === 'basic') {
      const expected = name === 'wizard' || name === 'spirit-summoner' ? 'cast' : 'attack'
      assert.equal(pose, expected, `Invalid basic pose for ${name}`)
    }
    data[name][kind].push(facing)
  }
}
const rows = Object.entries(data).map(([hero, counts]) => {
  for (const list of Object.values(counts)) list.sort((a, b) => directions.indexOf(a) - directions.indexOf(b))
  return { hero, name: heroes[hero], facings: counts }
})
const totals = Object.fromEntries(poses.map(pose => [pose, rows.reduce((sum, row) => sum + row.facings[pose].length, 0)]))
const denominator = Object.keys(heroes).length * directions.length
if (process.argv.includes('--markdown')) {
  const names = ['原生待機', '跑步', '普攻／施法', 'Q 技能', '衝刺', '受傷', '死亡', '勝利', '蓄力', '架勢']
  console.log('| 英雄 | ' + names.join(' | ') + ' |')
  console.log('| --- | ' + poses.map(() => '---:').join(' | ') + ' |')
  for (const row of rows) console.log(`| ${row.name} | ` + poses.map(p => `${row.facings[p].length}/8`).join(' | ') + ' |')
  console.log('| **合計** | ' + poses.map(p => `${totals[p]}/${denominator}`).join(' | ') + ' |')
  console.log('\n僅計入原生 3× 骨骼在開發驗收中的精確方向，不代表正式版啟用。')
} else {
  console.log(JSON.stringify({ scope: 'native3x-development-review', denominator, totalActiveFacings: active.size, totals, heroes: rows }, null, 2))
}
