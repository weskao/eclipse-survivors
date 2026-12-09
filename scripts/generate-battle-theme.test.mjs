import test from 'node:test'
import assert from 'node:assert/strict'
import { renderBattleTheme, MOODS, TEMPO, BARS } from './generate-battle-theme.mjs'
import { SAMPLE_RATE } from './generate-menu-theme.mjs'

test('four original aligned expedition arrangements have audible PCM, headroom and quiet loop edges', () => {
  const hashes = new Set()
  const rms = {}
  for (const mood of MOODS) {
    const wav = renderBattleTheme(mood)
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
    assert.equal(wav.readUInt32LE(24), SAMPLE_RATE)
    assert.equal(wav.readUInt16LE(22), 1)
    const count = (wav.length - 44) / 2
    assert.equal(count, Math.round(BARS * 4 * 60 / TEMPO * SAMPLE_RATE))
    let sq = 0, peak = 0
    for (let i = 44; i < wav.length; i += 2) {
      const v = wav.readInt16LE(i) / 32768
      sq += v*v; peak = Math.max(peak, Math.abs(v))
    }
    rms[mood] = Math.sqrt(sq/count)
    assert.ok(rms[mood] > .08)
    assert.ok(peak <= (mood === 'exploration' ? .49 : .81))
    assert.ok(Math.abs(wav.readInt16LE(44) - wav.readInt16LE(wav.length - 2)) < 100)
    hashes.add(wav.subarray(44, 40000).toString('base64'))
  }
  assert.equal(hashes.size, MOODS.length)
  assert.ok(rms.exploration < rms.combat * .65)
})
