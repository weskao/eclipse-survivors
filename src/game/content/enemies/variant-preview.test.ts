import { afterEach, describe, expect, it, vi } from 'vitest'
import { factionPreviewOptions } from './variant-preview'

afterEach(() => vi.unstubAllEnvs())

describe('Stage 05 battle-scene entry for variant QA', () => {
  it.each([
    [true, '1', '1', '0', '?es5Variants=1', true],
    [false, '1', '1', '0', '?es5Variants=1', false],
    [true, '0', '1', '0', '?es5Variants=1', false],
    [true, '1', '0', '0', '?es5Variants=1', false],
    [true, '1', '1', '1', '?es5Variants=1', false],
    [true, '1', '1', '0', '?es5Variants=0', false],
    [true, '1', '1', '0', '', false],
  ] as const)('requires DEV + unlocked Hall + explicit query, never the emulator: %j %s %s %s %s', (dev, unlocked, hall, emulator, search, enabled) => {
    vi.stubEnv('DEV', dev)
    vi.stubEnv('VITE_ES2_UNLOCKED', unlocked)
    vi.stubEnv('VITE_ES4_HALL', hall)
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', emulator)
    expect(factionPreviewOptions(search)).toEqual(enabled ? { screeningDifficulty: 'd2', screeningVariantShare: 1 } : undefined)
  })
})
