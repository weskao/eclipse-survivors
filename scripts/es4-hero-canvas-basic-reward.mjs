/** Observe the same real UI offer before and after its native pointer arming window. */
export async function awaitArmedChoice(readOffer, delay, select, armMs) {
  const offer = await readOffer()
  if (!offer || !Number.isFinite(armMs) || armMs < 0) return false
  await delay(armMs + 34)
  if (await readOffer() !== offer) return false
  await select()
  return true
}

/** Only real visible offers can be touched; a terminal screen never qualifies. */
export function ordinaryRunChoice(state) {
  if (state?.mode !== 'play' && state?.mode !== 'level') return null
  if (state.world) return 'world'
  if (state.mode !== 'level') return null
  if (state.relic) return 'relic'
  if (state.emptyRelic) return 'emptyRelic'
  if (state.level) return 'level'
  return null
}

export async function selectOrdinaryRunChoice(read, delay, select, armMs) {
  const state = await read()
  const kind = ordinaryRunChoice(state)
  if (!kind) return false
  const original = kind + ':' + state[kind]
  const sameOffer = async () => {
    const present = await read()
    return ordinaryRunChoice(present) === kind && kind + ':' + present[kind] === original ? original : null
  }
  if (kind === 'world' || kind === 'level') return awaitArmedChoice(sameOffer, delay, () => select(kind), armMs)
  if (!await sameOffer()) return false
  await select(kind)
  return true
}

/** Rank only real earned choices; no default or gameplay setting changes. */
export function preferredOrdinaryBasicOffer(ids, enabled) {
  if (!ids.length) return -1
  if (!enabled) return 0
  const weights={range:100,shield:90,maxhp:84,heal:75,regeneration:70,haste:-1}
  return ids.reduce((best,id,index)=>(weights[id]??0)>(weights[ids[best]]??0)?index:best,0)
}
