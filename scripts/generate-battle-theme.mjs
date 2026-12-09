/** Eclipse Survivors: original D-minor expedition score, rendered offline.
 * Four phase-aligned arrangements share harmony and tempo. No external samples.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { addVoice, drum, SAMPLE_RATE } from './generate-menu-theme.mjs'
export const MOODS = ['exploration', 'combat', 'intense', 'elite']
export const TEMPO = 116
export const BARS = 16
const BEAT = 60 / TEMPO
const LENGTH = BARS * 4 * BEAT
const chords = [
  [38, 50, 53, 57], [39, 51, 55, 58], [34, 46, 50, 53], [45, 52, 55, 61],
  [38, 50, 53, 57], [41, 53, 57, 60], [43, 55, 58, 62], [45, 52, 57, 61],
  [38, 50, 53, 57], [39, 51, 55, 58], [43, 55, 58, 62], [45, 52, 55, 61],
  [34, 46, 50, 53], [43, 55, 58, 62], [45, 52, 57, 61], [38, 50, 53, 57],
]
const melody = [
  [62,65,69,64], [63,67,70,67], [65,62,70,69], [64,69,73,69],
  [74,69,65,62], [65,69,72,69], [67,70,74,70], [69,64,73,69],
  [74,77,81,77], [75,79,82,79], [74,70,67,70], [73,76,81,76],
  [70,74,77,74], [67,70,74,70], [69,73,76,73], [74,69,65,62],
]
export function renderBattleSamples(mood) {
  if (!MOODS.includes(mood)) throw new Error('Unknown battle mood: ' + mood)
  const rank = MOODS.indexOf(mood)
  const dry = new Float32Array(Math.round(LENGTH * SAMPLE_RATE))
  for (let bar = 0; bar < BARS; bar++) {
    const at = bar * 4 * BEAT, chord = chords[bar], phrase = melody[bar]
    if (rank === 0) {
      // Keep the original harmony/loop grid for battle crossfades. The quiet
      // arrangement has a low string bed and alternating, widely spaced answers.
      addVoice(dry, chord[0], at, 4 * BEAT, .09, 'strings')
      addVoice(dry, chord[1], at + .07, 4 * BEAT - .07, .053, 'strings')
      addVoice(dry, chord[3], at + .10, 4 * BEAT - .10, .04, 'choir')
      addVoice(dry, phrase[0] - 12, at + .14, BEAT * 1.66, .073, 'strings')
      if (bar % 2 === 0) addVoice(dry, phrase[2] - 12, at + BEAT * 2.45, BEAT * 1.34, .045, 'choir')
      if (bar % 4 === 2) drum(dry, at + BEAT, .039)
      continue
    }
    addVoice(dry, chord[0], at, 4 * BEAT, .13, 'strings')
    addVoice(dry, chord[1], at, 4 * BEAT, .10, 'strings')
    addVoice(dry, chord[2], at + .05, 4 * BEAT - .05, .08 + rank * .012, 'choir')
    addVoice(dry, chord[3], at + .08, 4 * BEAT - .08, .07, 'choir')
    for (let beat = 0; beat < 4; beat++) {
      const time = at + beat * BEAT
      drum(dry, time, beat === 0 ? .15 + rank * .015 : .075 + rank * .008)
      addVoice(dry, chord[1 + beat % 3], time + .02, BEAT * .84, .08, 'strings')
      addVoice(dry, chord[1 + (beat + 1) % 3], time + BEAT * .48, BEAT * .48, .06 + rank * .008, 'strings')
      addVoice(dry, phrase[beat], time, BEAT * .94, .15, 'horn')
      if (rank >= 2 && beat % 2 === 0) addVoice(dry, phrase[beat] - 12, time + .035, BEAT * 1.6, .09, 'horn')
      if (rank === 3 && beat === 2) addVoice(dry, chord[3] + 12, time, BEAT * 1.2, .065, 'bell')
    }
  }
  // Pre-rendered hall reflections; no runtime reverb or extra audio nodes.
  const room = new Float32Array(dry.length)
  const d1 = Math.round(.097 * SAMPLE_RATE), d2 = Math.round(.181 * SAMPLE_RATE)
  for (let i = 0; i < room.length; i++) room[i] = dry[i] + (room[i-d1] || 0)*.21 + (room[i-d2] || 0)*.14
  // Crossfade the final tail into the opening, then soften the final few ms.
  const fade = Math.round(.12 * SAMPLE_RATE)
  for (let i = 0; i < fade; i++) {
    const at = room.length - fade + i
    room[at] *= 1 - i / (fade - 1)
    room[i] *= i / (fade - 1)
  }
  let peak = 0, sq = 0
  for (const v of room) { peak = Math.max(peak, Math.abs(v)); sq += v*v }
  const scale = Math.min((rank === 0 ? .48 : .80) / (peak || 1), (rank === 0 ? .095 : .16) / (Math.sqrt(sq / room.length) || 1))
  for (let i = 0; i < room.length; i++) room[i] *= scale
  return room
}
export function renderBattleTheme(mood) {
  const samples = renderBattleSamples(mood)
  const buf = Buffer.alloc(44 + samples.length * 2)
  buf.write('RIFF', 0, 'ascii'); buf.writeUInt32LE(buf.length - 8, 4)
  buf.write('WAVEfmt ', 8, 'ascii'); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(SAMPLE_RATE, 24); buf.writeUInt32LE(SAMPLE_RATE * 2, 28)
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36, 'ascii'); buf.writeUInt32LE(samples.length * 2, 40)
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(Math.round(samples[i] * 32767), 44 + i * 2)
  return buf
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const mood of MOODS) {
    const output = resolve('public/audio/battle-' + mood + '.wav')
    mkdirSync(dirname(output), { recursive: true })
    writeFileSync(output, renderBattleTheme(mood))
    console.log('Created ' + output)
  }
}
