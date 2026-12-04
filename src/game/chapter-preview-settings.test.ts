import { afterEach, expect, it, vi } from 'vitest'
import { chapterPreviewSettings } from './chapter-preview-settings'
import { ACCESSIBILITY_STORAGE_KEY, createAccessibilityPreferencesController } from './content/accessibility/preferences'

afterEach(() => vi.unstubAllGlobals())

it('inherits safer ordinary defaults without persisting a temporary preference', () => {
  const stored = JSON.stringify({ reducedFlashing: true, joystickBottom: 42 })
  const getItem = vi.fn((key: string) => key === ACCESSIBILITY_STORAGE_KEY ? stored : null)
  const setItem = vi.fn()
  vi.stubGlobal('localStorage', { getItem, setItem })

  const controller = createAccessibilityPreferencesController(chapterPreviewSettings)
  expect(controller.current).toMatchObject({ reducedFlashing: true, joystickBottom: 42 })
  expect(controller.update({ reducedFlashing: false }).reducedFlashing).toBe(false)
  expect(createAccessibilityPreferencesController(chapterPreviewSettings).current.reducedFlashing).toBe(true)
  expect(setItem).not.toHaveBeenCalled()
})

it('still permits in-memory settings when browser storage cannot be read', () => {
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('storage disabled') } })
  expect(chapterPreviewSettings.getItem('starMusic')).toBeNull()
  const controller = createAccessibilityPreferencesController(chapterPreviewSettings)
  expect(controller.update({ reducedFlashing: true }).reducedFlashing).toBe(true)
})
