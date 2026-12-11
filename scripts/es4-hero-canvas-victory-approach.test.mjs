import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chooseClearSteering as choose, chooseClearSteering, mayRetryVictory, rankVictoryUpgrade, rankPaladinBattleUpgrade, traceEncounterStep } from './es4-hero-canvas-victory-approach.mjs'
const input = { hp:140,time:10,range:200,targets:[],boss:null,bossHP:null,desired:[0,1] }
test('empty approach does not produce a fictional encounter',()=>{
  assert.deepEqual(choose(input).vector,[0,0])
})
test('turns in the requested direction only near the real quick deadline when exit is safe',()=>{
  assert.deepEqual(choose({...input,time:149}).vector,[0,1])
  assert.notEqual(choose({...input,time:149,targets:[{x:0,y:65,radius:27}]}).reason,'close-facing')
})
test('an offscreen marker can be pursued when the map has a clear path',()=>{
  assert.deepEqual(choose({...input,time:103,bossHP:90,boss:{x:380,y:-25,radius:42,marker:true}}).vector,[1,0])
})
test('disperses a crowd behind a genuine north exit instead of chasing more damage',()=>{
  const targets=[{x:0,y:52,radius:23},{x:-53,y:22,radius:17},{x:65,y:30,radius:19},{x:0,y:105,radius:21}]
  const pick=choose({...input,time:77,hp:55,range:110,melee:true,targets})
  assert.equal(pick.reason,'escape-crowd')
  assert.equal(pick.vector[1],-1)
  assert.equal(pick.dash,true)
})
test('does not aim through a visible imminent floor hazard near the time limit',()=>{
  const hazard={x:0,y:49,radius:48}
  const pick=choose({...input,time:149,hazards:[hazard]})
  assert.notEqual(pick.reason,'close-facing')
  assert.notDeepEqual(pick.vector,[0,1])
})

const encounter = {
  hp:135,time:116,range:430,desired:[0,1],bossHP:99,boss:{x:600,y:25,radius:48,marker:true},
  targets:[{x:10,y:110,radius:19},{x:-75,y:83,radius:21},{x:65,y:96,radius:25},{x:8,y:121,radius:20}],
}
test('approaches a visible far boss through the open side instead of retreating from modest adds',()=>{
  const result = choose(encounter)
  assert.equal(result.reason,'safe-objective-approach')
  assert.equal(result.vector[0],1)
  assert.ok(result.vector[1]<=0)
  assert.equal(result.dash,false)
})
test('never takes the far-boss approach at low real health or through hazardous entry',()=>{
  assert.notEqual(choose({...encounter,hp:82}).reason,'safe-objective-approach')
  const eastFloor = {x:75,y:0,radius:75,weight:1.1}
  assert.notEqual(choose({...encounter,hazards:[eastFloor]}).reason,'safe-objective-approach')
})
test('leaves a nearby and nearly finished boss with the ordinary attack and facing approach',()=>{
  assert.notEqual(choose({...encounter,boss:{x:160,y:25,radius:48}}).reason,'safe-objective-approach')
  assert.notEqual(choose({...encounter,bossHP:12}).reason,'safe-objective-approach')
})
test('begins circling to the requested clear bearing before a wounded boss is in finishing range',()=>{
  const result = choose({...encounter,hp:165,time:145,range:112,melee:true,bossHP:31,
    desired:[-1,1],facing:6,boss:{x:10,y:-165,radius:48},
    targets:[{x:10,y:-165,radius:48},{x:100,y:-180,radius:18}]})
  assert.equal(result.reason,'set-clear-bearing')
  // The boss is north. Go around its open eastern side, not inward.
  assert.equal(result.vector[0],1)
  assert.ok(result.vector[1]<=0)
  assert.equal(result.dash,false)
})
test('does not try to set a finishing bearing while nearly dead',()=>{
  const result=choose({...encounter,hp:34,time:157,bossHP:19,desired:[-1,1],facing:7,
    boss:{x:-165,y:-120,radius:48},targets:[{x:-165,y:-120,radius:48}]})
  assert.notEqual(result.reason,'set-clear-bearing')
})

test('turns early into a quiet finish lane once the observed encounter has ended', () => {
  const result = choose({ ...input, time: 143, bossGone: true, facing: 5,
    targets: [{ x: 285, y: -95, radius: 30 }] })
  assert.equal(result.reason, 'turn-quiet-finish')
  assert.deepEqual(result.vector, [0, 1])
})
test('preserves the actual requested finishing facing only while a quiet hold is safe', () => {
  const quiet = choose({ ...input, time: 146, bossGone: true, facing: 2,
    targets: [{ x: -300, y: 0, radius: 18 }] })
  assert.equal(quiet.reason, 'hold-quiet-finish')
  assert.deepEqual(quiet.vector, [0, 0])
  const crowded = choose({ ...input, time: 146, bossGone: true, facing: 2,
    targets: [{ x: 0, y: 30, radius: 18 }] })
  assert.notEqual(crowded.reason, 'hold-quiet-finish')
})
test('does not take the requested turn through a floor threat or on a missing HUD alone', () => {
  const floor = { x: 0, y: 38, radius: 32 }
  const blocked = choose({ ...input, time: 144, bossGone: true, facing: 5, hazards: [floor] })
  assert.notEqual(blocked.reason, 'turn-quiet-finish')
  assert.notEqual(choose({ ...input, time: 144, facing: 5 }).reason, 'turn-quiet-finish')
})


test('allows one new real run after a trusted loss or wrong-direction win', () => {
  const result = { mode: 'result', hp: 0, evidence: { settledHp: 0, pose: 'death',
    trustedInput: true, outcomeTick: 501, revealTick: 501, settledFacing: { direction: 4 } } }
  assert.equal(mayRetryVictory(result, 2, [], 1), true)
  assert.equal(mayRetryVictory(result, 2, [], 2), false)
  const wrong = { ...result, hp: 23, evidence: { ...result.evidence, settledHp: 23, pose: 'victory' } }
  assert.equal(mayRetryVictory(wrong, 2, [], 1), true)
  assert.equal(mayRetryVictory(wrong, 4, [], 1), false, 'right-facing failure should expose an art or proof issue')
})
test('never retries missing evidence, browser failures, decode failures or stock mode', () => {
  const observed = { mode: 'result', hp: 5, evidence: { settledHp: 5, pose: 'victory',
    trustedInput: true, outcomeTick: 518, revealTick: 518, settledFacing: { direction: 4 } } }
  assert.equal(mayRetryVictory(undefined, 2, [], 1), false)
  assert.equal(mayRetryVictory(observed, 2, ['page error'], 1), false)
  assert.equal(mayRetryVictory(observed, 2, [], 1, true), false)
  assert.equal(mayRetryVictory({ ...observed, evidence: { ...observed.evidence,
    decodes: [{ decoded: false }] } }, 2, [], 1), false)
  assert.equal(mayRetryVictory({ ...observed, evidence: { ...observed.evidence,
    trustedInput: false } }, 2, [], 1), false)
})

test('at critical health takes an open escape lane instead of forcing the live boss', () => {
  const result = choose({ ...input, hp: 57, time: 103, range: 112, melee: true,
    targets:[{x:94,y:10,radius:20},{x:48,y:97,radius:20}],
    boss:{x:117,y:35,radius:48},bossHP:90 })
  assert.equal(result.reason,'find-refuge')
  assert.equal(result.vector[0],-1)
  assert.equal(result.dash,false)
})
test('never dashes through a blocked escape endpoint', () => {
  const result = choose({ ...input, hp: 41, time: 121, range: 112, melee: true,
    targets:[{x:42,y:0,radius:18},{x:130,y:35,radius:18},{x:100,y:-105,radius:36}],
    hazards:[{x:-163,y:0,radius:55,weight:1.1}, {x:-115,y:-115,radius:40,weight:1.1},
      {x:-115,y:115,radius:40,weight:1.1}, {x:0,y:-163,radius:35,weight:1.1}, {x:0,y:163,radius:35,weight:1.1}],
    boss:{x:140,y:20,radius:48},bossHP:80 })
  assert.equal(result.reason,'find-refuge')
  assert.equal(result.dash,false)
})

test('prioritizes genuine immediate healing over passive regeneration at critical health', () => {
  const low = { hp: 45, hpPercent: 24, time: 112 }
  assert.ok(rankVictoryUpgrade('maxhp', low) > rankVictoryUpgrade('shield', low))
  assert.ok(rankVictoryUpgrade('shield', low) > rankVictoryUpgrade('heal', low))
  assert.ok(rankVictoryUpgrade('heal', low) > rankVictoryUpgrade('damage', low))
})
test('prefers early defensive sustain and lets a healthy late fight build damage', () => {
  const early = { hp: 195, hpPercent: 95, time: 19 }
  assert.ok(rankVictoryUpgrade('heal', early) > rankVictoryUpgrade('damage', early))
  assert.ok(rankVictoryUpgrade('speed', early) > rankVictoryUpgrade('magnet', early))
  const late = { hp: 185, hpPercent: 82, time: 125 }
  assert.ok(rankVictoryUpgrade('damage', late) > rankVictoryUpgrade('heal', late))
})

test('records warning IDs and the previous real input when observed health drops', () => {
  const prior = { time: 149.6, hp: 49, bossHP: 30, warning: 'circle', impacts: 0 }
  const current = { time: 150.1, hp: 14, bossHP: 28, warning: null, impacts: 1 }
  const inputSent = { moveRequested: [1, 0], qSent: false, dashSent: true }
  const trace = traceEncounterStep(prior, current, inputSent)
  assert.deepEqual(trace, { time: 150.1, hp: 14, hpDelta: -35, warning: null, priorWarning: 'circle',
    impacts: 1, inputSent })
  assert.equal('cause' in trace, false, 'simultaneous warning and HP loss do not prove attribution')
})
test('does not report calm or pre-encounter changes as boss hit evidence', () => {
  const current = { time: 86, hp: 14, bossHP: null, warning: null, impacts: 0 }
  assert.equal(traceEncounterStep({ ...current, time: 85, hp: 37 }, current), null)
  const stable = { ...current, time: 110, bossHP: 63, hp: 82 }
  assert.equal(traceEncounterStep({ ...stable, time: 109 }, stable), null)
  assert.equal(traceEncounterStep(stable, { ...stable, time: 109, hp: 10 }), null)
})

test('Knight defensive input waits for an imminent Darkness Field and preserves the quiet finish', async () => {
  const { shouldUseKnightDefensiveQ: use } = await import('./es4-hero-canvas-victory-approach.mjs')
  const options = { hero: 'knight', frame: { time: 181, hp: 41, warning: 'darkness-field', bossHP: 71 },
    warningSince: 180, lastQ: 162, finishing: false }
  assert.equal(use(options), true)
  assert.equal(use({ ...options, warningSince: 180.6 }), false)
  assert.equal(use({ ...options, lastQ: 177 }), false)
  assert.equal(use({ ...options, finishing: true }), false)
  assert.equal(use({ ...options, hero: 'wizard' }), false)
  assert.equal(use({ ...options, frame: { ...options.frame, bossHP: null } }), false)
})

test('uses a short verified escape corridor when wounded before a boss appears', () => {
  const input = {
    hp: 67, time: 75, range: 160, boss: null, bossHP: null, desired: [0, 1], melee: true,
    targets: [{ x: 65, y: 0, radius: 17 }, { x: 49, y: 54, radius: 17 }],
    hazards: [{ x: -58, y: 0, radius: 41, weight: 1.1 }],
  }
  const escape = choose({ ...input, preBossRefugePilot: true })
  assert.equal(escape.reason, 'find-preboss-refuge')
  assert.ok(escape.vector[0] <= 0)
  assert.notDeepEqual(escape.vector, [-1, 0], 'a clear path cannot end inside the floor hazard')
  assert.ok(escape.duration <= .32)
  assert.notEqual(choose(input).reason, 'find-preboss-refuge')
  assert.notEqual(choose({ ...input, preBossRefugePilot: true, hp: 160 }).reason, 'find-preboss-refuge')
})

test('holds the sampled finish bearing against a weakened real boss only from a safe lane', () => {
  const late = {...input,time:189,hp:66,range:160,facing:2,melee:true,finishBearingPilot:true,
    boss:{x:0,y:150,radius:34},bossHP:7,targets:[{x:0,y:150,radius:34},{x:145,y:15,radius:14}]}
  assert.deepEqual(choose(late),{vector:[0,0],duration:.18,dash:false,reason:'hold-aligned-boss-finish'})
  assert.notEqual(choose({...late,boss:{...late.boss,x:95}}).reason,'hold-aligned-boss-finish')
  assert.notEqual(choose({...late,targets:[{x:0,y:48,radius:25}]}).reason,'hold-aligned-boss-finish')
  assert.notEqual(choose({...late,hazards:[{x:0,y:0,radius:45}]}).reason,'hold-aligned-boss-finish')
  assert.notEqual(choose({...late,boss:{...late.boss,marker:true}}).reason,'hold-aligned-boss-finish')
  assert.notEqual(choose({...late,finishBearingPilot:false}).reason,'hold-aligned-boss-finish')
})

test('an already aligned Knight can safely wait 139 units from a nearly defeated boss', () => {
  const boss={x:0,y:139,radius:48}
  const late={...input,time:198,hp:100,range:112,boss,bossHP:1.72,targets:[boss],facing:2,desired:[0,1],melee:true}
  assert.deepEqual(choose(late).vector,[0,-1])
  assert.equal(choose({...late,finishBearingPilot:true}).reason,'hold-aligned-boss-finish')
  assert.notEqual(choose({...late,finishBearingPilot:true,hazards:[{x:0,y:0,radius:32}]}).reason,'hold-aligned-boss-finish')
})

test('finish telemetry ranks local threat edges and reports rival aim octants without asserting aim', async () => {
  const { sampleFinishTargets } = await import('./es4-hero-canvas-victory-approach.mjs')
  const boss = {x:0,y:139,radius:48}
  const near = {x:82,y:8,radius:12}
  const large = {x:-6,y:109,radius:45}
  const trace = sampleFinishTargets([boss,near,large,{x:400,y:0,radius:12}],112)
  assert.deepEqual(trace.map(t=>t.octant),[2,0,2])
  assert.ok(trace[0].gap < trace[1].gap)
  assert.ok(trace.every(t=>!('selected' in t)), 'the sampled candidate is not proof of the selected attack')
})

test('Paladin guard spends actual HP only to face imminent combat',async () => {
  const {shouldUsePaladinDefensiveQ: use}=await import('./es4-hero-canvas-victory-approach.mjs')
  const frame={mode:'play',time:142,hp:91,hpPercent:38,warning:'shadow-fan',impacts:0}
  const args={hero:'crimson-paladin',frame,lastQ:126,warningSince:141.66,closeCount:1,bossKnown:true}
  assert.equal(use(args),true)
  assert.equal(use({...args,frame:{...frame,hp:19,hpPercent:8}}),false)
  assert.equal(use({...args,frame:{...frame,warning:null}}),false)
  assert.equal(use({...args,hero:'knight'}),false)
  assert.equal(use({...args,lastQ:140}),false)
  assert.equal(use({...args,frame:{...frame,mode:'result'}}),false)
})

test('Paladin ordinary reward policy recognizes offered scoped IDs and preserves emergency heals',async()=>{
  const {rankPaladinBattleUpgrade: rank}=await import('./es4-hero-canvas-victory-approach.mjs')
  const healthy={hp:200,hpPercent:88,time:30}
  assert.ok(rank('relics:vampire-fang',healthy)>rank('relics:magnetic-amulet',healthy))
  assert.ok(rank('damage',healthy)>rank('maxhp',healthy))
  const hurt={hp:34,hpPercent:15,time:135}
  assert.ok(rank('heal',hurt)>rank('weapons:blood-scythe',hurt))
  assert.ok(rank('relics:ash-heart',hurt)<rank('maxhp',hurt))
})

test('can use one authentic final input just after an observed weakened boss disappears',()=>{
  const sample={hp:95,time:149.31,range:116,targets:[{x:42,y:42,radius:30}],boss:null,bossHP:null,
    confirmedWeakBossLeft:true,facing:4,desired:[1,1],finishBearingPilot:true}
  assert.deepEqual(chooseClearSteering(sample),{vector:[1,1],duration:.23,dash:false,reason:'visible-cleared-boss-finish-turn'})
  assert.notEqual(chooseClearSteering({...sample,hp:24}).reason,'visible-cleared-boss-finish-turn')
  assert.notEqual(chooseClearSteering({...sample,confirmedWeakBossLeft:false}).reason,'visible-cleared-boss-finish-turn')
  assert.notEqual(chooseClearSteering({...sample,hazards:[{x:25,y:25,radius:65}]}).reason,'visible-cleared-boss-finish-turn')
})

test('Paladin selects earned ranged abilities while healthy but heals first when low',()=>{
  const healthy={hp:172,hpPercent:67,time:20}
  for(const offer of ['bolt','slot:meteor','frost','chain','weapons:holy-lance','weapons:spectral-bow','weapons:solar-beam']) {
    assert(rankPaladinBattleUpgrade(offer,healthy)>rankPaladinBattleUpgrade('damage',healthy))
  }
  const injured={...healthy,hp:38,hpPercent:15}
  assert(rankPaladinBattleUpgrade('heal',injured)>rankPaladinBattleUpgrade('bolt',injured))
})

test('a visible ranged option is useful when no heal is offered, but not ahead of emergency max HP',()=>{
  const hurt={hp:24,hpPercent:10,time:64}
  assert(rankPaladinBattleUpgrade('weapons:holy-lance',hurt)>rankPaladinBattleUpgrade('magnet',hurt))
  assert(rankPaladinBattleUpgrade('maxhp',hurt)>rankPaladinBattleUpgrade('shield',hurt))
})
