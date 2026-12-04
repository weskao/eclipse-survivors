/** A chapter preview inherits the player's browser preferences but cannot replace them. */
export const chapterPreviewSettings: Pick<Storage, 'getItem' | 'setItem'> = {
  getItem(key) {
    try { return globalThis.localStorage?.getItem(key) ?? null } catch { return null }
  },
  setItem() { /* Each settings owner keeps its live changes in memory. */ },
}
