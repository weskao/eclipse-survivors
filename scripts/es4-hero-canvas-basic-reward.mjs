/** Observe the same real UI offer before and after its native pointer arming window. */
export async function awaitArmedChoice(readOffer, delay, select, armMs) {
  const offer = await readOffer()
  if (!offer || !Number.isFinite(armMs) || armMs < 0) return false
  await delay(armMs + 34)
  if (await readOffer() !== offer) return false
  await select()
  return true
}
