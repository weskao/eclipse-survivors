import { expect, it } from 'vitest'
import { installGameTouchGuard } from './ios-touch-guard'

it('allows only the explicitly dismissible backdrop itself to synthesize touch clicks', () => {
  const backdrop = document.createElement('div')
  const content = document.createElement('section')
  backdrop.append(content)
  document.body.append(backdrop)
  const remove = installGameTouchGuard()
  const touch = (target: HTMLElement) => {
    const event = new Event('touchstart', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'touches', { value: [{}] })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  try {
    expect(touch(backdrop)).toBe(true)
    backdrop.setAttribute('data-es2-dialog-dismiss-surface', '')
    expect(touch(backdrop)).toBe(false)
    expect(touch(content)).toBe(true)
  } finally { remove(); backdrop.remove() }
})
