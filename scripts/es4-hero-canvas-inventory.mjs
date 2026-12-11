/** Source inventory for the six-hero art queue, separate from playback acceptance. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const roster = ['knight','ranger','wizard','shadowblade','spirit-summoner','crimson-paladin']
const directions = ['e','se','s','sw','w','nw','n','ne']
const required = { idle:8, run:10, basic:12, q:12, dash:6, hurt:4, death:8, victory:8 }
const statusCounts = rows => Object.fromEntries(['missing','short','invalid','fullLengthCandidate'].map(
  status => [status, rows.filter(row => row.status === status).length]))

export function heroCanvasInventory(readManifest) {
  const slots = roster.flatMap(hero => Object.entries(required).flatMap(([action, requiredFrames]) =>
    directions.map((direction, facing) => {
      const path = `${hero}/${action}-${direction}/manifest.json`
      const candidate = readManifest(path)
      const matches = candidate?.version === 1 && candidate.heroId === hero && candidate.pose === action &&
        candidate.direction === facing && Array.isArray(candidate.frames)
      const status = candidate === null ? 'missing' : !matches || candidate.frames.length > requiredFrames ||
        candidate.frames.length === 0 ? 'invalid' : candidate.frames.length !== requiredFrames ? 'short' : 'fullLengthCandidate'
      return { hero, action, direction, facing, requiredFrames, path, status }
    })))
  return {
    total: slots.length, ...statusCounts(slots),
    byHero: roster.map(hero => ({ hero, ...statusCounts(slots.filter(row => row.hero === hero)) })),
    slots,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2] ?? 'docs/art-review/es4-hero-canvas'
  const read = path => {
    try { return JSON.parse(readFileSync(join(root, path), 'utf8')) }
    catch (error) { if (error.code === 'ENOENT') return null; if (error instanceof SyntaxError) return {malformed:true}; throw error }
  }
  console.log(JSON.stringify(heroCanvasInventory(read), null, 2))
}
