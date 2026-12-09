export class BrowserOperationDeadline extends Error {
  constructor(phase, timeoutMs) {
    super(`Browser operation "${phase}" exceeded ${timeoutMs} ms`)
    this.name = 'BrowserOperationDeadline'
    this.phase = phase
    this.timeoutMs = timeoutMs
  }
}

/**
 * Bound a browser RPC on the Node side, where its timer does not depend on
 * renderer progress. The caller must close the isolated context afterward:
 * this stops waiting, but cannot cancel a CDP operation already in flight.
 */
export async function boundedBrowserOperation(phase, operation, timeoutMs) {
  let timer
  try {
    return await Promise.race([
      Promise.resolve().then(operation),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new BrowserOperationDeadline(phase, timeoutMs)), timeoutMs)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

export function browserDeadlineReceipt(error) {
  return error instanceof BrowserOperationDeadline ? { phase: error.phase, timeoutMs: error.timeoutMs } : undefined
}
