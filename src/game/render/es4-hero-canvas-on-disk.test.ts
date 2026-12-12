import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { createHeroCanvasReview } from './es4-hero-canvas-review'
import type { HeroAnimation } from './animation'
import type { HeroId } from '../types'
import { createFakeCtx } from './fakes'

const roster = ['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'] as const
const runners = ['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'] as const
const paths = [
  ['spirit-summoner', 'q', 'w', 4, 12] as const,
  ['wizard', 'q', 'w', 4, 12] as const,
  ['wizard', 'q', 'sw', 3, 12] as const,
  ['wizard', 'q', 's', 2, 12] as const,
  ['spirit-summoner', 'q', 'sw', 3, 12] as const,
  ['knight', 'q', 'se', 1, 12] as const,
  ['shadowblade', 'q', 'w', 4, 12] as const,
  ['shadowblade', 'q', 'nw', 5, 12] as const,
  ['shadowblade', 'q', 'sw', 3, 12] as const,
  ['shadowblade', 'q', 'ne', 7, 12] as const,
  ['shadowblade', 'q', 'n', 6, 12] as const,
  ['shadowblade', 'q', 'se', 1, 12] as const,
  ['spirit-summoner', 'q', 'se', 1, 12] as const,
  ['ranger', 'idle', 'se', 1, 8] as const,
  ['ranger', 'idle', 'sw', 3, 8] as const,
  ['ranger', 'idle', 'ne', 7, 8] as const,
  ['ranger', 'idle', 'nw', 5, 8] as const,
  ['ranger', 'run', 'w', 4, 10] as const,
  ['ranger', 'run', 'nw', 5, 10] as const,
  ['ranger', 'run', 'ne', 7, 10] as const,
  ['ranger', 'run', 'n', 6, 10] as const,
  ['spirit-summoner', 'run', 'w', 4, 10] as const,
  ['spirit-summoner', 'run', 'nw', 5, 10] as const,
  ['spirit-summoner', 'run', 'ne', 7, 10] as const,
  ['spirit-summoner', 'run', 'se', 1, 10] as const,
  ['spirit-summoner', 'idle', 'n', 6, 8] as const,
  ['spirit-summoner', 'idle', 'w', 4, 8] as const,
  ['spirit-summoner', 'idle', 'ne', 7, 8] as const,
  ['crimson-paladin', 'idle', 'n', 6, 8] as const,
  ['crimson-paladin', 'idle', 'sw', 3, 8] as const,
  ['crimson-paladin', 'idle', 'w', 4, 8] as const,
  ['crimson-paladin', 'idle', 'nw', 5, 8] as const,
  ['crimson-paladin', 'idle', 'ne', 7, 8] as const,
  ['shadowblade', 'run', 'ne', 7, 10] as const,
  ['shadowblade', 'run', 'se', 1, 10] as const,
  ['shadowblade', 'run', 'sw', 3, 10] as const,
  ['crimson-paladin', 'run', 'sw', 3, 10] as const,
  ['spirit-summoner', 'q', 'e', 0, 12] as const,
  ['ranger', 'run', 'se', 1, 10] as const,
  ['ranger', 'run', 'sw', 3, 10] as const,
  ['crimson-paladin', 'q', 'ne', 7, 12] as const,
  ['wizard', 'run', 'w', 4, 10] as const,
  ['wizard', 'run', 'nw', 5, 10] as const,
  ['wizard', 'run', 'se', 1, 10] as const,
  ['wizard', 'run', 'ne', 7, 10] as const,
  ['wizard', 'run', 'n', 6, 10] as const,
  ['spirit-summoner', 'run', 'n', 6, 10] as const,
  ['knight', 'run', 'se', 1, 10] as const,
  ['knight', 'run', 'sw', 3, 10] as const,
  ['knight', 'run', 'nw', 5, 10] as const,
  ['knight', 'run', 'ne', 7, 10] as const,
  ['knight', 'run', 'n', 6, 10] as const,
  ['crimson-paladin', 'run', 'n', 6, 10] as const,
  ['crimson-paladin', 'run', 'ne', 7, 10] as const,
  ['crimson-paladin', 'run', 'nw', 5, 10] as const,
  ['crimson-paladin', 'run', 'se', 1, 10] as const,
  ['crimson-paladin', 'run', 'w', 4, 10] as const,
  ['spirit-summoner', 'run', 'e', 0, 10] as const,
  ['wizard', 'run', 'sw', 3, 10] as const,
  ...roster.map(hero => [hero, 'idle', 's', 2, 8] as const),
  ['knight', 'idle', 'e', 0, 8] as const,
  ['knight', 'idle', 'w', 4, 8] as const,
  ['knight', 'idle', 'se', 1, 8] as const,
  ['ranger', 'idle', 'e', 0, 8] as const,
  ['crimson-paladin', 'idle', 'e', 0, 8] as const,
  ['shadowblade', 'idle', 'e', 0, 8] as const,
  ['shadowblade', 'idle', 'se', 1, 8] as const,
  ['shadowblade', 'idle', 'sw', 3, 8] as const,
  ['shadowblade', 'idle', 'ne', 7, 8] as const,
  ['shadowblade', 'idle', 'n', 6, 8] as const,
  ['shadowblade', 'idle', 'nw', 5, 8] as const,
  ['shadowblade', 'idle', 'w', 4, 8] as const,
  ['knight', 'idle', 'n', 6, 8] as const,
  ['knight', 'idle', 'sw', 3, 8] as const,
  ['knight', 'idle', 'nw', 5, 8] as const,
  ['knight', 'idle', 'ne', 7, 8] as const,
  ['ranger', 'idle', 'n', 6, 8] as const,
  ['ranger', 'idle', 'w', 4, 8] as const,
  ['crimson-paladin', 'idle', 'se', 1, 8] as const,
  ['spirit-summoner', 'idle', 'e', 0, 8] as const,
  ['spirit-summoner', 'idle', 'se', 1, 8] as const,
  ['spirit-summoner', 'idle', 'nw', 5, 8] as const,
  ['spirit-summoner', 'idle', 'sw', 3, 8] as const,
  ['wizard', 'idle', 'e', 0, 8] as const,
  ['wizard', 'idle', 'se', 1, 8] as const,
  ['wizard', 'idle', 'sw', 3, 8] as const,
  ['wizard', 'idle', 'n', 6, 8] as const,
  ['wizard', 'idle', 'nw', 5, 8] as const,
  ['wizard', 'idle', 'w', 4, 8] as const,
  ['wizard', 'idle', 'ne', 7, 8] as const,
  ...runners.map(hero => [hero, 'run', 's', 2, 10] as const),
  ['knight', 'run', 'e', 0, 10] as const,
  ['knight', 'run', 'w', 4, 10] as const,
  ['ranger', 'run', 'e', 0, 10] as const,
  ['crimson-paladin', 'run', 'e', 0, 10] as const,
  ['wizard', 'run', 'e', 0, 10] as const,
  ['spirit-summoner', 'run', 'sw', 3, 10] as const,
  ['shadowblade', 'run', 'e', 0, 10] as const,
  ['shadowblade', 'run', 'n', 6, 10] as const,
  ['shadowblade', 'run', 'nw', 5, 10] as const,
  ['shadowblade', 'run', 'w', 4, 10] as const,
  ['knight', 'hurt', 's', 2, 4] as const,
  ['knight', 'hurt', 'se', 1, 4] as const,
  ['knight', 'hurt', 'e', 0, 4] as const,
  ['knight', 'hurt', 'n', 6, 4] as const,
  ['knight', 'hurt', 'ne', 7, 4] as const,
  ['knight', 'hurt', 'nw', 5, 4] as const,
  ['knight', 'hurt', 'w', 4, 4] as const,
  ['knight', 'hurt', 'sw', 3, 4] as const,
  ['knight', 'dash', 's', 2, 6] as const,
  ['knight', 'dash', 'se', 1, 6] as const,
  ['knight', 'dash', 'e', 0, 6] as const,
  ['knight', 'dash', 'sw', 3, 6] as const,
  ['knight', 'dash', 'w', 4, 6] as const,
  ['knight', 'dash', 'nw', 5, 6] as const,
  ['knight', 'dash', 'n', 6, 6] as const,
  ['knight', 'dash', 'ne', 7, 6] as const,
  ['wizard', 'hurt', 's', 2, 4] as const,
  ['wizard', 'hurt', 'se', 1, 4] as const,
  ['wizard', 'hurt', 'e', 0, 4] as const,
  ['wizard', 'hurt', 'n', 6, 4] as const,
  ['wizard', 'hurt', 'ne', 7, 4] as const,
  ['wizard', 'hurt', 'nw', 5, 4] as const,
  ['wizard', 'hurt', 'w', 4, 4] as const,
  ['wizard', 'hurt', 'sw', 3, 4] as const,
  ['wizard', 'dash', 's', 2, 6] as const,
  ['wizard', 'dash', 'se', 1, 6] as const,
  ['wizard', 'dash', 'e', 0, 6] as const,
  ['wizard', 'dash', 'sw', 3, 6] as const,
  ['wizard', 'dash', 'w', 4, 6] as const,
  ['wizard', 'dash', 'nw', 5, 6] as const,
  ['wizard', 'dash', 'n', 6, 6] as const,
  ['wizard', 'dash', 'ne', 7, 6] as const,
  ['ranger', 'hurt', 's', 2, 4] as const,
  ['ranger', 'hurt', 'se', 1, 4] as const,
  ['ranger', 'hurt', 'e', 0, 4] as const,
  ['ranger', 'hurt', 'n', 6, 4] as const,
  ['ranger', 'hurt', 'ne', 7, 4] as const,
  ['ranger', 'hurt', 'nw', 5, 4] as const,
  ['ranger', 'hurt', 'w', 4, 4] as const,
  ['ranger', 'hurt', 'sw', 3, 4] as const,
  ['ranger', 'dash', 's', 2, 6] as const,
  ['ranger', 'dash', 'se', 1, 6] as const,
  ['ranger', 'dash', 'e', 0, 6] as const,
  ['ranger', 'dash', 'sw', 3, 6] as const,
  ['ranger', 'dash', 'w', 4, 6] as const,
  ['ranger', 'dash', 'nw', 5, 6] as const,
  ['ranger', 'dash', 'n', 6, 6] as const,
  ['ranger', 'dash', 'ne', 7, 6] as const,
  ['shadowblade', 'hurt', 'se', 1, 4] as const,
  ['shadowblade', 'hurt', 's', 2, 4] as const,
  ['shadowblade', 'hurt', 'e', 0, 4] as const,
  ['shadowblade', 'hurt', 'n', 6, 4] as const,
  ['shadowblade', 'hurt', 'ne', 7, 4] as const,
  ['shadowblade', 'hurt', 'nw', 5, 4] as const,
  ['shadowblade', 'hurt', 'w', 4, 4] as const,
  ['shadowblade', 'hurt', 'sw', 3, 4] as const,
  ['shadowblade', 'dash', 's', 2, 6] as const,
  ['shadowblade', 'dash', 'se', 1, 6] as const,
  ['shadowblade', 'dash', 'e', 0, 6] as const,
  ['shadowblade', 'dash', 'sw', 3, 6] as const,
  ['shadowblade', 'dash', 'w', 4, 6] as const,
  ['shadowblade', 'dash', 'nw', 5, 6] as const,
  ['shadowblade', 'dash', 'n', 6, 6] as const,
  ['shadowblade', 'dash', 'ne', 7, 6] as const,
  ['crimson-paladin', 'hurt', 'se', 1, 4] as const,
  ['crimson-paladin', 'hurt', 's', 2, 4] as const,
  ['crimson-paladin', 'hurt', 'e', 0, 4] as const,
  ['crimson-paladin', 'hurt', 'n', 6, 4] as const,
  ['crimson-paladin', 'hurt', 'ne', 7, 4] as const,
  ['crimson-paladin', 'hurt', 'sw', 3, 4] as const,
  ['crimson-paladin', 'hurt', 'w', 4, 4] as const,
  ['crimson-paladin', 'hurt', 'nw', 5, 4] as const,
  ['spirit-summoner', 'hurt', 'se', 1, 4] as const,
  ['spirit-summoner', 'hurt', 's', 2, 4] as const,
  ['spirit-summoner', 'hurt', 'e', 0, 4] as const,
  ['spirit-summoner', 'hurt', 'n', 6, 4] as const,
  ['spirit-summoner', 'hurt', 'ne', 7, 4] as const,
  ['spirit-summoner', 'hurt', 'nw', 5, 4] as const,
  ['spirit-summoner', 'hurt', 'w', 4, 4] as const,
  ['spirit-summoner', 'hurt', 'sw', 3, 4] as const,
  ['spirit-summoner', 'dash', 's', 2, 6] as const,
  ['spirit-summoner', 'dash', 'se', 1, 6] as const,
  ['spirit-summoner', 'dash', 'e', 0, 6] as const,
  ['spirit-summoner', 'dash', 'sw', 3, 6] as const,
  ['spirit-summoner', 'dash', 'w', 4, 6] as const,
  ['spirit-summoner', 'dash', 'nw', 5, 6] as const,
  ['spirit-summoner', 'dash', 'n', 6, 6] as const,
  ['spirit-summoner', 'dash', 'ne', 7, 6] as const,
  ['crimson-paladin', 'q', 'e', 0, 12] as const,
  ['knight', 'q', 'e', 0, 12] as const,
  ['knight', 'q', 's', 2, 12] as const,
  ['knight', 'q', 'nw', 5, 12] as const,
  ['knight', 'q', 'sw', 3, 12] as const,
  ['knight', 'q', 'n', 6, 12] as const,
  ['knight', 'q', 'ne', 7, 12] as const,
  ['knight', 'q', 'w', 4, 12] as const,
  ['wizard', 'q', 'e', 0, 12] as const,
  ['wizard', 'q', 'se', 1, 12] as const,
  ['wizard', 'q', 'n', 6, 12] as const,
  ['wizard', 'q', 'nw', 5, 12] as const,
  ['wizard', 'q', 'ne', 7, 12] as const,
  ['ranger', 'q', 's', 2, 12] as const,
  ['ranger', 'q', 'e', 0, 12] as const,
  ['ranger', 'q', 'ne', 7, 12] as const,
  ['ranger', 'q', 'n', 6, 12] as const,
  ['ranger', 'q', 'se', 1, 12] as const,
  ['ranger', 'q', 'sw', 3, 12] as const,
  ['ranger', 'q', 'w', 4, 12] as const,
  ['ranger', 'q', 'nw', 5, 12] as const,
  ['spirit-summoner', 'q', 's', 2, 12] as const,
  ['spirit-summoner', 'q', 'n', 6, 12] as const,
  ['spirit-summoner', 'q', 'ne', 7, 12] as const,
  ['spirit-summoner', 'q', 'nw', 5, 12] as const,
  ['crimson-paladin', 'q', 's', 2, 12] as const,
  ['crimson-paladin', 'q', 'se', 1, 12] as const,
  ['crimson-paladin', 'q', 'w', 4, 12] as const,
  ['crimson-paladin', 'q', 'sw', 3, 12] as const,
  ['crimson-paladin', 'q', 'n', 6, 12] as const,
  ['crimson-paladin', 'q', 'nw', 5, 12] as const,
  ['shadowblade', 'q', 's', 2, 12] as const,
  ['shadowblade', 'q', 'e', 0, 12] as const,
  ['crimson-paladin', 'dash', 's', 2, 6] as const,
  ['crimson-paladin', 'dash', 'se', 1, 6] as const,
  ['crimson-paladin', 'dash', 'e', 0, 6] as const,
  ['crimson-paladin', 'dash', 'sw', 3, 6] as const,
  ['crimson-paladin', 'dash', 'w', 4, 6] as const,
  ['crimson-paladin', 'dash', 'nw', 5, 6] as const,
  ['crimson-paladin', 'dash', 'n', 6, 6] as const,
  ['crimson-paladin', 'dash', 'ne', 7, 6] as const,
]

const basicPaths = [
  ['wizard', 'sw', 3, 'src/assets/wizard.webp'],
  ['wizard', 'n', 6, 'src/assets/wizard.webp'],
  ['wizard', 'nw', 5, 'src/assets/wizard.webp'],
  ['spirit-summoner', 'sw', 3, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['shadowblade', 'sw', 3, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['spirit-summoner', 'ne', 7, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['spirit-summoner', 'nw', 5, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['spirit-summoner', 'w', 4, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['spirit-summoner', 'n', 6, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['shadowblade', 'n', 6, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['shadowblade', 'ne', 7, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['shadowblade', 'nw', 5, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['shadowblade', 'se', 1, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['wizard', 'se', 1, 'src/assets/wizard.webp'],
  ['spirit-summoner', 'e', 0, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['spirit-summoner', 'se', 1, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['wizard', 'e', 0, 'src/assets/wizard.webp'],
  ['wizard', 'w', 4, 'src/assets/wizard.webp'],
  ['shadowblade', 'w', 4, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['ranger', 'w', 4, 'src/assets/ranger.webp'],
  ['shadowblade', 's', 2, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['crimson-paladin', 'ne', 7, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'nw', 5, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'n', 6, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'e', 0, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'se', 1, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 's', 2, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['spirit-summoner', 's', 2, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['knight', 's', 2, 'src/assets/knight.webp'],
  ['knight', 'e', 0, 'src/assets/knight.webp'],
  ['knight', 'se', 1, 'src/assets/knight.webp'],
  ['knight', 'ne', 7, 'src/assets/knight.webp'],
  ['knight', 'sw', 3, 'src/assets/knight.webp'],
  ['knight', 'n', 6, 'src/assets/knight.webp'],
  ['knight', 'nw', 5, 'src/assets/knight.webp'],
  ['knight', 'w', 4, 'src/assets/knight.webp'],
  ['ranger', 'e', 0, 'src/assets/ranger.webp'],
  ['ranger', 'se', 1, 'src/assets/ranger.webp'],
  ['ranger', 's', 2, 'src/assets/ranger.webp'],
  ['ranger', 'sw', 3, 'src/assets/ranger.webp'],
  ['ranger', 'nw', 5, 'src/assets/ranger.webp'],
  ['ranger', 'n', 6, 'src/assets/ranger.webp'],
  ['ranger', 'ne', 7, 'src/assets/ranger.webp'],
  ['shadowblade', 'e', 0, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['wizard', 's', 2, 'src/assets/wizard.webp'],
  ['wizard', 'ne', 7, 'src/assets/wizard.webp'],
  ['crimson-paladin', 'w', 4, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'sw', 3, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
] as const

const terminalPaths = [
  ['knight', 'death', 'w', 4, 'src/assets/knight.webp'],
  ['knight', 'death', 'se', 1, 'src/assets/knight.webp'],
  ['knight', 'death', 'nw', 5, 'src/assets/knight.webp'],
  ['knight', 'death', 'n', 6, 'src/assets/knight.webp'],
  ['knight', 'death', 'ne', 7, 'src/assets/knight.webp'],
  ['knight', 'death', 'sw', 3, 'src/assets/knight.webp'],
  ['spirit-summoner', 'death', 's', 2, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['wizard', 'death', 'w', 4, 'src/assets/wizard.webp'],
  ['knight', 'death', 'e', 0, 'src/assets/knight.webp'],
  ['wizard', 'death', 'e', 0, 'src/assets/wizard.webp'],
  ['spirit-summoner', 'death', 'e', 0, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['knight', 'death', 's', 2, 'src/assets/knight.webp'],
  ['ranger', 'death', 'sw', 3, 'src/assets/ranger.webp'] as const,
  ['ranger', 'death', 's', 2, 'src/assets/ranger.webp'] as const,
  ['ranger', 'death', 'e', 0, 'src/assets/ranger.webp'] as const,
  ['ranger', 'death', 'se', 1, 'src/assets/ranger.webp'] as const,
  ['ranger', 'death', 'ne', 7, 'src/assets/ranger.webp'] as const,
  ['ranger', 'death', 'n', 6, 'src/assets/ranger.webp'] as const,
  ['ranger', 'death', 'nw', 5, 'src/assets/ranger.webp'] as const,
  ['ranger', 'death', 'w', 4, 'src/assets/ranger.webp'] as const,
  ['crimson-paladin', 'death', 'ne', 7, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'death', 'nw', 5, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'death', 'n', 6, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'death', 'sw', 3, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'death', 's', 2, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'death', 'w', 4, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['knight', 'victory', 's', 2, 'src/assets/knight.webp'],
  ['knight', 'victory', 'sw', 3, 'src/assets/knight.webp'],
  ['wizard', 'death', 'se', 1, 'src/assets/wizard.webp'],
  ['crimson-paladin', 'death', 'se', 1, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'] as const,
  ['crimson-paladin', 'death', 'e', 0, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'] as const,
  ['crimson-paladin', 'victory', 'nw', 5, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'victory', 'n', 6, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'victory', 'w', 4, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'victory', 'ne', 7, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'victory', 's', 2, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'victory', 'se', 1, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'victory', 'sw', 3, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['crimson-paladin', 'victory', 'e', 0, 'src/assets/es2/production/heroes/crimson-paladin/idle-ready@3x.webp'],
  ['spirit-summoner', 'death', 'se', 1, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['spirit-summoner', 'death', 'nw', 5, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['spirit-summoner', 'death', 'ne', 7, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['spirit-summoner', 'death', 'n', 6, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['spirit-summoner', 'death', 'w', 4, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['spirit-summoner', 'death', 'sw', 3, 'src/assets/es2/production/heroes/spirit-summoner/idle-ready@3x.webp'],
  ['wizard', 'death', 'nw', 5, 'src/assets/wizard.webp'],
  ['shadowblade', 'death', 'se', 1, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['shadowblade', 'death', 'e', 0, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['shadowblade', 'death', 's', 2, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['shadowblade', 'death', 'w', 4, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['shadowblade', 'death', 'n', 6, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['shadowblade', 'death', 'nw', 5, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['shadowblade', 'death', 'sw', 3, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['shadowblade', 'death', 'ne', 7, 'src/assets/es2/production/heroes/shadowblade/idle-ready@3x.webp'],
  ['wizard', 'death', 'ne', 7, 'src/assets/wizard.webp'],
  ['wizard', 'death', 's', 2, 'src/assets/wizard.webp'],
  ['wizard', 'death', 'sw', 3, 'src/assets/wizard.webp'],
  ['wizard', 'death', 'n', 6, 'src/assets/wizard.webp'],
] as const

function sha(file: Buffer) {
  return createHash('sha256').update(file).digest('hex')
}

describe('authored Canvas Battle source manifests', () => {
  it('binds every committed native pack to an explicit ordinary Battle fixture', () => {
    const base = 'docs/art-review/es4-hero-canvas'
    const fixturePaths = new Set(paths.map(([hero, pose, slug]) => `${hero}/${pose}-${slug}`))
    for (const [hero, slug] of basicPaths) fixturePaths.add(`${hero}/basic-${slug}`)
    for (const [hero, pose, slug] of terminalPaths) fixturePaths.add(`${hero}/${pose}-${slug}`)
    expect(fixturePaths.size).toBe(paths.length + basicPaths.length + terminalPaths.length)
    const packs = readdirSync(base, { withFileTypes: true }).filter(entry => entry.isDirectory())
      .flatMap(hero => readdirSync(`${base}/${hero.name}`, { withFileTypes: true })
        .filter(action => action.isDirectory() && existsSync(`${base}/${hero.name}/${action.name}/manifest.json`))
        .map(action => `${hero.name}/${action.name}`))
    expect(new Set(packs)).toEqual(fixturePaths)
  })

  it('starts the North Ranger defeat at the canonical North idle height', () => {
    const root = 'docs/art-review/es4-hero-canvas/ranger/'
    const idle = JSON.parse(readFileSync(root + 'idle-n/manifest.json', 'utf8'))
    const defeat = JSON.parse(readFileSync(root + 'death-n/manifest.json', 'utf8'))
    const firstIdleHeight = idle.frames[0].anchor[1] * idle.scale
    const firstDefeatHeight = defeat.frames[0].anchor[1] * defeat.scale
    expect(Math.abs(firstIdleHeight - firstDefeatHeight)).toBeLessThanOrEqual(4)
    expect(defeat.frames[7].anchor[1] * defeat.scale).toBeLessThan(firstDefeatHeight * 0.7)
  })

  it('grounds the Northwest Ranger defeat at the corresponding native standing height', () => {
    const root = 'docs/art-review/es4-hero-canvas/ranger/'
    const idle = JSON.parse(readFileSync(root + 'idle-nw/manifest.json', 'utf8'))
    const defeat = JSON.parse(readFileSync(root + 'death-nw/manifest.json', 'utf8'))
    const standing = defeat.frames[0].anchor[1] * defeat.scale
    expect(Math.abs(standing - idle.frames[0].anchor[1] * idle.scale)).toBeLessThanOrEqual(4)
    expect(defeat.frames[7].anchor[1] * defeat.scale).toBeLessThan(standing * .55)
  })

  it('anchors the West Ranger defeat to the corresponding native standing height', () => {
    const root = 'docs/art-review/es4-hero-canvas/ranger/'
    const idle = JSON.parse(readFileSync(root + 'idle-w/manifest.json', 'utf8'))
    const defeat = JSON.parse(readFileSync(root + 'death-w/manifest.json', 'utf8'))
    const standing = defeat.frames[0].anchor[1] * defeat.scale
    expect(Math.abs(standing - idle.frames[0].anchor[1] * idle.scale)).toBeLessThanOrEqual(4)
    expect(defeat.frames[7].anchor[1] * defeat.scale).toBeLessThan(standing * .55)
  })

  it('paints the Southeast Ranger empty-bow release on the exact contact cel', () => {
    const { frames } = JSON.parse(readFileSync('docs/art-review/es4-hero-canvas/ranger/basic-se/manifest.json', 'utf8'))
    expect(frames.slice(0, 4).map((f: { provenance: { sourceFile: string } }) => f.provenance.sourceFile))
      .toEqual(Array(4).fill('ranger-se-bow-draw-original.png'))
    expect(frames[4].provenance).toMatchObject({
      sourceFile: 'ranger-se-bow-release-original.png', sourceCell: [0, 0, 512, 512],
    })
    expect(frames.slice(4).every((f: { provenance: { sourceFile: string } }) =>
      f.provenance.sourceFile !== 'ranger-se-bow-draw-original.png')).toBe(true)
  })

  it('keeps Southwest Ranger basic preparation, release, and rest as distinct native sheets', () => {
    const { frames } = JSON.parse(readFileSync('docs/art-review/es4-hero-canvas/ranger/basic-sw/manifest.json', 'utf8'))
    expect(frames.map((frame: { provenance: { sourceFile: string } }) => frame.provenance.sourceFile)).toEqual([
      ...Array(4).fill('ranger-sw-bow-prep-original.png'),
      ...Array(4).fill('ranger-sw-bow-release-original.png'),
      ...Array(4).fill('ranger-sw-bow-settle-original.png'),
    ])
  })

  it('keeps North Ranger basic preparation, release, and rest as distinct native sheets', () => {
    const { frames } = JSON.parse(readFileSync('docs/art-review/es4-hero-canvas/ranger/basic-n/manifest.json', 'utf8'))
    expect(frames.map((frame: { provenance: { sourceFile: string } }) => frame.provenance.sourceFile)).toEqual([
      ...Array(4).fill('ranger-n-bow-prep-original.png'),
      ...Array(4).fill('ranger-n-bow-release-original.png'),
      ...Array(4).fill('ranger-n-bow-settle-original.png'),
    ])
  })

  it('keeps Northeast Ranger basic preparation, release, and rest as distinct native sheets', () => {
    const { frames } = JSON.parse(readFileSync('docs/art-review/es4-hero-canvas/ranger/basic-ne/manifest.json', 'utf8'))
    expect(frames.map((frame: { provenance: { sourceFile: string } }) => frame.provenance.sourceFile)).toEqual([
      ...Array(4).fill('ranger-ne-bow-prep-original.png'),
      ...Array(4).fill('ranger-ne-bow-release-original.png'),
      ...Array(4).fill('ranger-ne-bow-settle-original.png'),
    ])
  })

  it.each(basicPaths)('checks %s %s exact basic crops under the shared main budget', async (hero, slug, direction, originalArt) => {
    const root = `/docs/art-review/es4-hero-canvas/${hero}/basic-${slug}/`
    const index = JSON.parse(readFileSync('.' + root + 'manifest.json', 'utf8'))
    expect(index.canonicalBattleArtSHA256).toBe(sha(readFileSync(originalArt)))
    expect(index.decodedRGBABytes).toBeLessThanOrEqual(12 * 1024 ** 2)
    const loadPage = vi.fn(async (url: string) => {
      const page = index.pages.find((page: { file: string }) => url === root + page.file)
      expect(page).toBeDefined()
      expect(sha(readFileSync('.' + url))).toBe(page.sha256)
      return { complete: true, naturalWidth: page.width, naturalHeight: page.height } as HTMLImageElement
    })
    const review = createHeroCanvasReview({ loadManifest: async url => {
      expect(url).toBe(root + 'manifest.json')
      return index
    }, loadPage })
    const { ctx } = createFakeCtx()
    const painted = vi.spyOn(ctx, 'drawImage')
    const idle: HeroAnimation = { pose: 'idle', direction, frame: 0, count: 8, phase: 0, reducedMotion: false }
    const prep = (remaining: number) => review.draw(ctx, hero, idle, 0, 0, false, direction, undefined, undefined,
      { stage: 'prep', remaining })
    expect(prep(.25)).toBe(false)
    await vi.waitFor(() => expect(loadPage).toHaveBeenCalledTimes(index.pages.length))
    for (const r of [.142, .105, .067, .028]) expect(prep(r)).toBe(true)
    for (let i = 0; i < 8; i++) {
      expect(review.draw(ctx, hero, { ...idle, pose: hero === 'wizard' || hero === 'spirit-summoner' ? 'cast' : 'attack' }, 0, 0, false, direction, undefined, undefined,
        { stage: 'strike', remaining: .29 * (1 - (i + .5) / 8) })).toBe(true)
    }
    expect(painted.mock.calls.map(args => args.slice(1, 5))).toEqual(index.frames.map((f: { rect: number[] }) => f.rect))
  })

  it.each(terminalPaths)('loads every byte-bound %s %s %s cel only for the matching outcome', async (hero, terminalPose, slug, direction, originalArt) => {
    const root = `/docs/art-review/es4-hero-canvas/${hero}/${terminalPose}-${slug}/`
    const index = JSON.parse(readFileSync('.' + root + 'manifest.json', 'utf8'))
    expect(index.frames).toHaveLength(8)
    expect(index.direction).toBe(direction)
    expect(index.canonicalBattleArtSHA256).toBe(sha(readFileSync(originalArt)))
    expect(index.decodedRGBABytes).toBeLessThanOrEqual(12 * 1024 ** 2)
    const loadManifest = vi.fn(async (url: string) => {
      expect(url).toBe(root + 'manifest.json')
      return index
    })
    const review = createHeroCanvasReview({
      loadManifest,
      async loadPage(url) {
        const page = index.pages.find((page: { file: string }) => url === root + page.file)
        expect(page).toBeDefined()
        expect(sha(readFileSync('.' + url))).toBe(page.sha256)
        return { complete: true, src: url, naturalWidth: page.width, naturalHeight: page.height } as HTMLImageElement
      },
    })
    // West, and the other outcome, can legitimately be registered too.
    // Invalid input must request nothing without assuming missing artwork.
    expect(review.prepareTerminal?.(hero, terminalPose, -1)).toBeUndefined()
    expect(review.prepareTerminal?.(hero, terminalPose, 8)).toBeUndefined()
    expect(loadManifest).not.toHaveBeenCalled()
    const ready = review.prepareTerminal?.(hero, terminalPose, direction)
    expect(ready).toBeTypeOf('function')
    await vi.waitFor(() => expect(ready?.()).toBe('ready'))
    const { ctx } = createFakeCtx()
    const paint = vi.spyOn(ctx, 'drawImage')
    const pose: HeroAnimation = { pose: terminalPose, direction, frame: 0, count: 8, phase: 0, reducedMotion: false }
    expect(review.draw(ctx, hero, pose, 0, 0)).toBe(false)
    expect(review.draw(ctx, hero, { ...pose, direction: (direction + 1) % 8, authoredTerminal: true }, 0, 0)).toBe(false)
    expect(review.draw(ctx, hero, { ...pose, pose: terminalPose === 'death' ? 'victory' : 'death',
      authoredTerminal: true }, 0, 0)).toBe(false)
    expect(loadManifest).toHaveBeenCalledTimes(1)
    for (let frame = 0; frame < 8; frame++) {
      paint.mockClear()
      expect(review.draw(ctx, hero, { ...pose, frame, authoredTerminal: true }, 0, 0)).toBe(true)
      const { page, rect, anchor } = index.frames[frame], k = index.scale
      expect(paint).toHaveBeenCalledTimes(1)
      expect(paint.mock.calls[0]?.[0]).toMatchObject({ src: root + index.pages[page].file })
      expect(paint.mock.calls[0]?.slice(1)).toEqual([...rect, -anchor[0] * k, 4 - anchor[1] * k, rect[2] * k, rect[3] * k])
    }
    review.clear()
    expect(ready?.()).toBe('unavailable')
  })

  it.each(paths)('%s %s %s loads every exact crop from the committed review pack',
    async (hero: HeroId, pose, slug, direction, count) => {
      const root = '/docs/art-review/es4-hero-canvas/' + hero + '/' + pose + '-' + slug + '/'
      const index = JSON.parse(readFileSync('.' + root + 'manifest.json', 'utf8'))
      const review = createHeroCanvasReview({
        async loadManifest(url) {
          expect(url).toBe(root + 'manifest.json')
          return index
        },
        async loadPage(url) {
          expect(url.startsWith(root)).toBe(true)
          const name = url.slice(root.length)
          const decl = [...index.pages, ...(index.cosmetics ?? [])].find(asset => asset.file === name)
          expect(decl).toBeDefined()
          expect(sha(readFileSync('.' + url))).toBe(decl.sha256)
          return {
            complete: true, naturalWidth: decl.width, naturalHeight: decl.height, src: url,
          } as HTMLImageElement
        },
      })
      expect(index.frames).toHaveLength(count)
      expect(index.direction).toBe(direction)
      expect(index.decodedRGBABytes).toBeLessThanOrEqual((pose === 'hurt' ? 4.5 : pose === 'dash' ? 7.5 : 12) * 1024 ** 2)
      const { ctx } = createFakeCtx()
      const paint = vi.spyOn(ctx, 'drawImage')
      const motion: HeroAnimation = { pose: pose === 'q' ? 'cast' : pose, direction, frame: 0, count, phase: 0,
        reducedMotion: false, special: pose === 'q' }
      const otherDirection = direction === 1 ? 2 : 1
      const dashDirection = pose === 'dash' ? direction : undefined
      // The pose-facing alone never starts an exact dash or hurt; supply actual travel or impact separately.
      expect(review.draw(ctx, hero, { ...motion, direction: otherDirection }, 0, 0, false,
        otherDirection)).toBe(false)
      // A different actual reaction must not begin in the middle of this one.
      if (pose === 'hurt') review.clear()
      await vi.waitFor(() => {
        if (pose === 'q' || pose === 'dash') expect(review.draw(ctx, hero, { ...motion, pose: 'attack', special: false }, 0, 0)).toBe(false)
        expect(review.draw(ctx, hero, motion, 0, 0, false, direction, pose === 'hurt' ? 0 : undefined, dashDirection)).toBe(true)
      })
      for (let frame = 0; frame < count; frame++) {
        paint.mockClear()
        expect(review.draw(ctx, hero, { ...motion, frame, phase: (frame + .25) / count }, 0, 0, false, direction, pose === 'hurt' ? (frame + .5) / count : undefined, dashDirection)).toBe(true)
        const base = paint.mock.calls.filter(args => args.length === 9)
        const { page, rect, anchor } = index.frames[frame], k = index.scale
        expect(base).toHaveLength(1)
        expect(base[0]?.[0]).toMatchObject({ src: root + index.pages[page].file })
        expect(base[0]?.slice(1)).toEqual([...rect, -anchor[0] * k, 4 - anchor[1] * k, rect[2] * k, rect[3] * k])
      }
      review.clear()
    })
})
