import { describe, expect, it, vi } from 'vitest'
import { isSoftwareChapterRenderer } from './battle-art'

function renderer(reported: unknown, expose = true) {
  return {
    RENDERER: 0x1f01 as const,
    getExtension: vi.fn(() => expose ? { UNMASKED_RENDERER_WEBGL: 0x9246 } : null),
    getParameter: vi.fn(() => reported),
  }
}

describe('chapter rig avoids slow software WebGL composition', () => {
  it.each([
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))',
    'llvmpipe (LLVM 19.1.1, 256 bits)',
    'Mesa Softpipe',
    'Microsoft Basic Render Driver',
    'Software Rasterizer',
  ])('uses the same-art Canvas path for %s', name => {
    const gl = renderer(name)
    expect(isSoftwareChapterRenderer(gl)).toBe(true)
    expect(gl.getParameter).toHaveBeenCalledWith(0x9246)
  })

  it.each(['ANGLE (Apple, Apple M3, Metal)', 'NVIDIA GeForce RTX', 'WebKit WebGL', null])(
    'does not infer software from hardware or generic details: %s', name => {
      expect(isSoftwareChapterRenderer(renderer(name))).toBe(false)
    },
  )

  it('consults the ordinary renderer string only when debug details are unavailable', () => {
    const gl = renderer('SwiftShader', false)
    expect(isSoftwareChapterRenderer(gl)).toBe(true)
    expect(gl.getParameter).toHaveBeenCalledWith(0x1f01)
  })

  it('keeps WebGL available when querying the renderer fails', () => {
    const gl = renderer(null)
    gl.getParameter.mockImplementation(() => { throw Error('not available') })
    expect(isSoftwareChapterRenderer(gl)).toBe(false)
  })
})
