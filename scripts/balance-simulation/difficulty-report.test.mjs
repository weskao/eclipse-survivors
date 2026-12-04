import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as report from './report.mjs'

const context = { codeSha:'code',configSha:'config',policyVersion:'v1',fixtureVersion:'v1',stepSeconds:1/60 }
const row = (mode,difficulty,seed,outcome,damageTaken) => ({...context,heroId:'knight',stage:'early',mode,difficulty,seed,policy:'expert',horizonSeconds:150,outcome,metrics:{seconds:60,kills:10,damageDealt:100,damageTaken,hp:outcome==='loss'?0:100,maxHp:100,level:2,healing:0,shieldAbsorbed:0}})
const rows = [row('quick','d0',1,'win',100),row('quick','d1',1,'loss',130),row('quick','d2',1,'loss',150),row('challenge','d1',1,'censored',200),row('challenge','d2',1,'win',240)]
const expected=rows.map(({metrics,outcome,...identity})=>identity)
const compare=(runs=rows)=>{assert.equal(typeof report.compareDifficultyScreening,'function');return report.compareDifficultyScreening(expected,runs)}

test('pairs only the shared legal tier cells independently of row order',()=>{
  const r=compare([...rows].reverse())
  assert.equal(r.tiers.d0.measured,1)
  assert.equal(r.tiers.d1.measured,2)
  assert.equal(r.pairs.d0ToD1.pairs,1)
  assert.equal(r.pairs.d0ToD1.metrics.damagePerMinute.medianDelta,30)
  assert.equal(r.pairs.d1ToD2.pairs,2)
  assert.equal(r.pairs.d1ToD2.metrics.damagePerMinute.medianDelta,30)
  assert.deepEqual(r.pairs.d1ToD2.afterOutcomes,{win:1,loss:1,censored:0,error:0})
})
test('rejects missing, extra, duplicate and mixed revision rows',()=>{
  for(const bad of [rows.slice(1),[...rows,rows[0]],[...rows,row('challenge','d0',1,'win',10)],rows.map((r,i)=>i===0?{...r,codeSha:'different'}:r)]) assert.throws(()=>compare(bad),RangeError)
})
test('rejects error rows and invalid metrics instead of hiding them in the paired analysis',()=>{
  for(const bad of [{outcome:'error',metrics:{}},{metrics:{...rows[0].metrics,seconds:0}},{metrics:{...rows[0].metrics,healing:NaN}},{metrics:{...rows[0].metrics,damageTaken:-1}}]) assert.throws(()=>compare([{...rows[0],...bad},...rows.slice(1)]),RangeError)
})
