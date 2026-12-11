import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { comparePhoneReports } from './es4-phone-perf-compare.mjs'

const base = { mode:'baseline', hero:'knight', runMode:'classic', startRunSeconds:0.04, endRunSeconds:20.05, viewport:[390,844], dpr:3,
  elapsedMs:20010, frames:1191, medianMs:16.7, p95Ms:18.2, maxMs:61, gapsOver50Ms:1,
  livingArtSubmitted:{native:[],original:['bat','golem','crystal-sentinel','berserker']} }
const rig = { ...base, mode:'rig', startRunSeconds:0.08, endRunSeconds:20.09, p95Ms:20.3, maxMs:82, gapsOver50Ms:3,
  livingArtSubmitted:{native:['golem','berserker'],original:['bat','golem','crystal-sentinel']} }
const pixi = { requested:false, backingSize:[780,1688], biome:1, pixiPasses:0, canvasFallbacks:0 }
const comparePixi = (on, off = pixi) => comparePhoneReports({...rig,pixiComparison:off},{...rig,pixiComparison:{...pixi,requested:true,pixiPasses:100,...on}})

test('matched rig reports calculate timing delta and pair actual native coverage only',()=>{
  const out=comparePhoneReports(base,rig)
  assert.equal(out.kind,'rig')
  assert.equal(out.status,'comparable')
  assert.deepEqual(out.delta,{medianMs:0,p95Ms:2.1,maxMs:21,gapsOver50Ms:2})
  assert.deepEqual(out.enemyCoverage,{common:['bat','berserker','crystal-sentinel','golem'],nativePaired:['berserker','golem'],onlyBaseline:[],onlyCandidate:[]})
  assert.equal(out.manualReviewRequired,true)
})
test('refuse mismatched or incomplete timing, including shifted gameplay segments',()=>{
  for(const patch of [{hero:'wizard'},{runMode:'quick'},{viewport:[844,390]},{dpr:2},
    {startRunSeconds:7},{elapsedMs:19999},{elapsedMs:22000},{frames:0},{p95Ms:12},{maxMs:NaN},{gapsOver50Ms:1200}]){
    assert.equal(comparePhoneReports(base,{...rig,...patch}).status,'not-comparable',JSON.stringify(patch))
  }
})
test('one verified rig/Pixi-off receipt can be reused without editing for both pairs',()=>{
  const a={...base,pixiComparison:pixi}
  const b={...rig,pixiComparison:pixi}
  const c={...b,pixiComparison:{...pixi,requested:true,pixiPasses:100}}
  const rigPair=comparePhoneReports(a,b)
  assert.equal(rigPair.kind,'rig')
  assert.equal(rigPair.status,'comparable')
  assert.deepEqual(rigPair.enemyCoverage.nativePaired,['berserker','golem'])
  const pixiPair=comparePhoneReports(b,c)
  assert.equal(pixiPair.kind,'pixi')
  assert.equal(pixiPair.status,'comparable')
  for (const patch of [{requested:true},{pixiPasses:1},{canvasFallbacks:1},
    {biome:2},{backingSize:[781,1688]}]) {
    assert.equal(comparePhoneReports(a,{...b,pixiComparison:{...pixi,...patch}}).status,'not-comparable')
  }
  assert.equal(comparePhoneReports(a,c).status,'not-comparable')
  assert.equal(comparePhoneReports(base,b).status,'not-comparable')
  assert.equal(comparePhoneReports(a,rig).status,'not-comparable')
})
test('URL rig flag alone is not evidence of an actual rig art comparison',()=>{
  const noNative={...rig,livingArtSubmitted:{native:[],original:['bat','golem']}}
  assert.equal(comparePhoneReports(base,noNative).status,'not-comparable')
  const unmatched={...rig,livingArtSubmitted:{native:['shadow-assassin'],original:['bat','golem']}}
  assert.equal(comparePhoneReports(base,unmatched).status,'not-comparable')
  assert.equal(comparePhoneReports(rig,base).status,'not-comparable')
})
test('Pixi needs same backing size and biome, a clean off run, and real passes',()=>{
  assert.equal(comparePixi({}).status,'comparable')
  assert.equal(comparePixi({pixiPasses:0}).status,'not-comparable')
  assert.equal(comparePixi({biome:2}).status,'not-comparable')
  assert.equal(comparePixi({backingSize:[780,1687]}).status,'not-comparable')
  assert.equal(comparePixi({}, {...pixi,canvasFallbacks:20}).status,'not-comparable')
  assert.equal(comparePixi({canvasFallbacks:6}).status,'mixed-renderer')
  assert.equal(comparePhoneReports({...base,pixiComparison:pixi},{...rig,pixiComparison:{...pixi,requested:true,pixiPasses:80}}).status,'not-comparable')
})
test('Pixi isolates body source changes, including mixed and one-sided draws',()=>{
  const off={...rig,livingArtSubmitted:{native:['golem'],original:['bat']},pixiComparison:pixi}
  const on={...off,p95Ms:22.3,pixiComparison:{...pixi,requested:true,pixiPasses:100}}
  assert.deepEqual(comparePhoneReports(off,on).sourceMismatches,[])
  const fallback={...on,livingArtSubmitted:{native:[],original:['bat','golem']}}
  const mismatched=comparePhoneReports(off,fallback)
  assert.equal(mismatched.status,'mismatched-art')
  assert.deepEqual(mismatched.sourceMismatches,[{kind:'golem',baseline:['native'],candidate:['original']}])
  assert.equal(mismatched.delta.p95Ms,2)
  const mixed={...on,livingArtSubmitted:{native:['golem'],original:['golem','warlock']},
    pixiComparison:{...on.pixiComparison,canvasFallbacks:1}}
  const combined=comparePhoneReports(off,mixed)
  assert.equal(combined.status,'mixed-renderer')
  assert.deepEqual(combined.sourceMismatches,[
    {kind:'bat',baseline:['original'],candidate:[]},
    {kind:'golem',baseline:['native'],candidate:['native','original']},
    {kind:'warlock',baseline:[],candidate:['original']},
  ])
})
test('empty battle coverage cannot pass a Pixi acceptance comparison',()=>{
  const empty={native:[],original:[]}
  const off={...rig,livingArtSubmitted:empty,pixiComparison:pixi}
  const on={...off,p95Ms:22.3,pixiComparison:{...pixi,requested:true,pixiPasses:100}}
  const result=comparePhoneReports(off,on)
  assert.equal(result.kind,'pixi')
  assert.equal(result.status,'no-battle-coverage')
  assert.equal(result.delta.p95Ms,2)
  assert.deepEqual(result.enemyCoverage.common,[])
  assert.equal(result.manualReviewRequired,true)
  assert.equal(comparePhoneReports(off,{...on,pixiComparison:{...on.pixiComparison,canvasFallbacks:1}}).status,'mixed-renderer')
  assert.equal(comparePhoneReports(off,{...on,livingArtSubmitted:{native:[],original:['bat']}}).status,'mismatched-art')
})

test('reject absent receipts and duplicate or malformed source counts',()=>{
  assert.equal(comparePhoneReports(base,{...rig,livingArtSubmitted:null}).status,'not-comparable')
  assert.equal(comparePhoneReports(base,{...rig,livingArtSubmitted:{original:['golem'],native:['golem','golem']}}).status,'not-comparable')
  assert.equal(comparePixi({pixiPasses:2.5}).status,'not-comparable')
  assert.equal(comparePixi({},null).status,'not-comparable')
})

test('CLI returns readable results and distinct exit codes without changing the receipts',()=>{
  const dir=mkdtempSync(join(tmpdir(),'es4-phone-pair-'))
  try {
    const left=join(dir,'baseline.json'), right=join(dir,'candidate.json')
    const cli=fileURLToPath(new URL('./es4-phone-perf-compare.mjs',import.meta.url))
    const run=()=>spawnSync(process.execPath,[cli,left,right],{encoding:'utf8'})
    writeFileSync(left,JSON.stringify(base))
    writeFileSync(right,JSON.stringify(rig))
    const matched=run()
    assert.equal(matched.status,0)
    assert.equal(JSON.parse(matched.stdout).delta.p95Ms,2.1)
    writeFileSync(right,JSON.stringify({...rig,livingArtSubmitted:{native:['golem'],original:['bat','golem']}}))
    const differentEnemies=run()
    assert.equal(differentEnemies.status,1)
    assert.equal(JSON.parse(differentEnemies.stdout).status,'mismatched-enemy-coverage')
    writeFileSync(right,JSON.stringify({...rig,viewport:[393,844]}))
    const shifted=run()
    assert.equal(shifted.status,1)
    assert.equal(JSON.parse(shifted.stdout).status,'not-comparable')
    const pixiOff={...rig,pixiComparison:pixi}
    const wrongSource={...pixiOff,livingArtSubmitted:{...rig.livingArtSubmitted,native:['berserker']},
      pixiComparison:{...pixi,requested:true,pixiPasses:100}}
    writeFileSync(left,JSON.stringify(pixiOff))
    writeFileSync(right,JSON.stringify(wrongSource))
    const artChanged=run()
    assert.equal(artChanged.status,1)
    assert.equal(JSON.parse(artChanged.stdout).status,'mismatched-art')
    assert.equal(readFileSync(right,'utf8'),JSON.stringify(wrongSource))
    const third=join(dir,'pixi-on.json')
    const middleText=JSON.stringify(pixiOff)
    writeFileSync(left,JSON.stringify({...base,pixiComparison:pixi}))
    writeFileSync(right,middleText)
    writeFileSync(third,JSON.stringify({...pixiOff,pixiComparison:{...pixi,requested:true,pixiPasses:100}}))
    const reuseForRig=run()
    const reuseForPixi=spawnSync(process.execPath,[cli,right,third],{encoding:'utf8'})
    assert.equal(reuseForRig.status,0)
    assert.equal(JSON.parse(reuseForRig.stdout).kind,'rig')
    assert.equal(reuseForPixi.status,0)
    assert.equal(JSON.parse(reuseForPixi.stdout).kind,'pixi')
    assert.equal(readFileSync(right,'utf8'),middleText)
    const livingArtSubmitted={native:[],original:[]}
    writeFileSync(right,JSON.stringify({...pixiOff,livingArtSubmitted}))
    writeFileSync(third,JSON.stringify({...pixiOff,livingArtSubmitted,pixiComparison:{...pixi,requested:true,pixiPasses:100}}))
    const emptyBattle=spawnSync(process.execPath,[cli,right,third],{encoding:'utf8'})
    assert.equal(emptyBattle.status,1)
    assert.equal(JSON.parse(emptyBattle.stdout).status,'no-battle-coverage')
    writeFileSync(right,'{malformed')
    assert.equal(run().status,2)
  } finally {
    rmSync(dir,{recursive:true,force:true})
  }
})


test('matching wall-clock samples do not hide a shorter simulated Battle span', () => {
  const off = {...rig, runMode:'quick', startRunSeconds:15, endRunSeconds:35, elapsedMs:20000,
    frames:1200, medianMs:16.67, p95Ms:16.67, maxMs:16.67, gapsOver50Ms:0, pixiComparison:pixi}
  const on = {...off, endRunSeconds:33.66, frames:1100, maxMs:100, gapsOver50Ms:20,
    pixiComparison:{...pixi, requested:true, pixiPasses:1100}}
  const different = comparePhoneReports(off,on)
  assert.equal(different.status,'mismatched-battle-span')
  assert.deepEqual(different.delta,{medianMs:0,p95Ms:0,maxMs:83.33,gapsOver50Ms:20})
  assert.deepEqual(different.battleWindow,{
    baseline:{startSeconds:15,endSeconds:35,spanSeconds:20},
    candidate:{startSeconds:15,endSeconds:33.66,spanSeconds:18.66},
    deltaEndSeconds:-1.34,deltaSpanSeconds:-1.34,
  })
  assert.equal(comparePhoneReports(off,{...on,endRunSeconds:35}).status,'comparable')
  assert.equal(comparePhoneReports({...base,startRunSeconds:15,endRunSeconds:35},
    {...rig,startRunSeconds:15,endRunSeconds:33.66}).status,'mismatched-battle-span')
})

test('older receipts retain timing diagnostics without proving the Battle span', () => {
  const {endRunSeconds: _, ...legacy} = rig
  const out = comparePhoneReports(base,legacy)
  assert.equal(out.status,'battle-span-unmeasured')
  assert.equal(out.delta.maxMs,21)
  assert.equal(out.battleWindow.candidate,null)
  assert.equal(comparePhoneReports(base,{...rig,endRunSeconds:0}).status,'not-comparable')
  assert.equal(comparePhoneReports(base,{...rig,endRunSeconds:null}).status,'not-comparable')
})

test('a rig pair keeps timing but rejects baseline-only and rig-only enemy kinds', () => {
  const before = {...base,livingArtSubmitted:{native:[],original:['bat','golem']}}
  const candidate = {...rig,livingArtSubmitted:{native:['golem','berserker'],original:['golem']}}
  const out = comparePhoneReports(before,candidate)
  assert.equal(out.status,'mismatched-enemy-coverage')
  assert.deepEqual(out.enemyCoverage,{common:['golem'],nativePaired:['golem'],onlyBaseline:['bat'],onlyCandidate:['berserker']})
  assert.equal(out.delta.maxMs,21)
  assert.equal(out.manualReviewRequired,true)
})

test('matching frozen Battle clocks are not valid rig or Pixi samples', () => {
  const before = {...base,endRunSeconds:base.startRunSeconds}
  const after = {...rig,endRunSeconds:rig.startRunSeconds}
  for (const out of [comparePhoneReports(before,after),comparePhoneReports(
    {...after,pixiComparison:pixi},
    {...after,pixiComparison:{...pixi,requested:true,pixiPasses:100}},
  )]) {
    assert.equal(out.status,'battle-clock-stalled')
    assert.equal(out.battleWindow.baseline.spanSeconds,0)
    assert.equal(out.battleWindow.candidate.spanSeconds,0)
    assert.equal(out.manualReviewRequired,true)
  }
})
