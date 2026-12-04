const HEROES = ['knight','ranger','wizard','shadowblade','spirit-summoner','crimson-paladin']
const STAGES = ['fresh','legacy','early','mid','mature']
const POLICIES = ['casual','experienced','expert']
const SEEDS = [1,2,3]
export function trialMatrix() {
  const cases = []
  for (const hero of HEROES) {
    for (const stage of STAGES) for (const policy of POLICIES) for (const seed of SEEDS)
      cases.push({kind:'first',hero,tier:1,stage,policy,seed})
    for (const tier of [2,3]) for (const stage of ['early','mature']) for (const seed of SEEDS)
      cases.push({kind:'later',hero,tier,stage,policy:'expert',seed})
  }
  for (const stage of STAGES) for (const seed of SEEDS) for (const timedKnightGuard of [false,true])
    cases.push({kind:'guard',hero:'knight',tier:1,stage,policy:'expert',seed,timedKnightGuard})
  for (const stage of STAGES) for (const seed of SEEDS) for (const tacticalRanger of [false,true])
    cases.push({kind:'ranger-move',hero:'ranger',tier:1,stage,policy:'expert',seed,tacticalRanger})
  for (const stage of STAGES) for (const seed of SEEDS) for (const combined of [false,true])
    cases.push({kind:'ranger-build',hero:'ranger',tier:1,stage,policy:'expert',seed,survivalRanger:true,...(combined?{tacticalRanger:true}:{})})
  return cases
}
const key = c => JSON.stringify([c.kind,c.hero,c.tier,c.stage,c.policy,c.seed,c.timedKnightGuard ?? null,c.tacticalRanger ?? null,c.survivalRanger ?? null])
export function collectTrialEvidence(entries, context) {
  const expected = new Map(trialMatrix().map(c=>[key(c),c]))
  const seen = new Set(), errors = [], groups = {}
  for (const {kind,hero,row} of entries) {
    const c = {kind,hero,tier:kind==='later'?row.tier:1,stage:row.stage,policy:kind==='guard'||kind==='ranger-move'?'expert':row.policy,seed:row.seed,timedKnightGuard:row.timedKnightGuard,tacticalRanger:row.tacticalRanger,survivalRanger:row.survivalRanger}
    const identity = key(c)
    if (!expected.has(identity) || seen.has(identity)) {errors.push('Unexpected or duplicate: '+identity);continue}
    const stars = row.stars
    if (row.codeSha!==context.codeSha || row.configSha!==context.configSha || (kind!=='guard' && kind!=='ranger-move' && row.heroId!==hero)
      || !['win','loss','censored'].includes(row.outcome) || !Number.isSafeInteger(row.roleEvents) || row.roleEvents<0
      || !Number.isFinite(row.seconds) || row.seconds<0
      || (row.outcome==='censored' ? stars!==null : !stars || stars.trialId!==`hero-trial:${hero}:${c.tier}` ||
        typeof stars.runId!=='string' || !stars.runId || typeof stars.clear!=='boolean' || typeof stars.role!=='boolean' || typeof stars.time!=='boolean'
        || stars.clear!==(row.outcome==='win') || (stars.time&&!stars.clear))) {errors.push('Invalid evidence: '+identity);continue}
    seen.add(identity)
    const group = groups[hero+':'+(kind==='guard'?'guard':kind==='ranger-move'?'movement-'+String(c.tacticalRanger):kind==='ranger-build'?(c.tacticalRanger?'build-combined':'build-survival'):c.tier)] ??= {win:0,loss:0,censored:0,role:0,three:0}
    group[row.outcome]++
    if(stars?.role) group.role++
    if(stars?.clear&&stars.role&&stars.time) group.three++
  }
  const missing = [...expected.keys()].filter(k=>!seen.has(k))
  return {ok:errors.length===0&&missing.length===0,expected:expected.size,valid:seen.size,missing,errors,groups,...context}
}
