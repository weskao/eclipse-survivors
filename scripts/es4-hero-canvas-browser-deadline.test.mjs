import assert from 'node:assert/strict'
import test from 'node:test'
import { boundedBrowserOperation, BrowserOperationDeadline, browserDeadlineReceipt } from './es4-hero-canvas-browser-deadline.mjs'

test('a stuck browser command fails with its exact phase even if its renderer never responds', async () => {
  await assert.rejects(boundedBrowserOperation('read live frame', () => new Promise(() => {}), 15), error => {
    assert.ok(error instanceof BrowserOperationDeadline)
    assert.equal(error.phase, 'read live frame')
    assert.equal(error.timeoutMs, 15)
    assert.match(error.message, /15 ms/)
    assert.deepEqual(browserDeadlineReceipt(error), { phase: 'read live frame', timeoutMs: 15 })
    return true
  })
})

test('an ordinary proof keeps its returned value and genuine error unchanged', async () => {
  const proof = { mode: 'result', hp: 22, trustedInput: true }
  assert.equal(await boundedBrowserOperation('read terminal frame', () => proof, 100), proof)
  const problem = new Error('wrong facing')
  assert.equal(browserDeadlineReceipt(problem), undefined)
  await assert.rejects(
    boundedBrowserOperation('read terminal frame', () => { throw problem }, 100),
    error => error === problem,
  )
})

test('a response that arrives after timeout can neither pass nor generate an unhandled rejection', async () => {
  let failRenderer
  const response = new Promise((_, reject) => { failRenderer = reject })
  await assert.rejects(boundedBrowserOperation('release input', () => response, 10), BrowserOperationDeadline)
  failRenderer(new Error('target closed after receipt'))
  await new Promise(resolve => setImmediate(resolve))
})
