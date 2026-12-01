import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hallBrowserCases } from './es4-hall-browser-matrix.mjs'
const viewports=[['portrait-320',320,640,true],['portrait-390',390,844,true],['landscape-640',640,320,true],['landscape-844',844,390,true],['foldable-540',540,720,true],['tablet-768',768,1024,true],['desktop-1440',1440,900,false]]
const expected=['chromium','webkit'].flatMap(engine=>viewports.map(viewport=>[engine,...viewport]))
test('default runs every original engine and viewport unchanged',()=>assert.deepEqual(hallBrowserCases(),expected))
test('isolated CI shards cover all fourteen original checks exactly once',()=>{
  const cases=['chromium','webkit-portrait','webkit-landscape','webkit-large'].flatMap(hallBrowserCases)
  assert.deepEqual(cases,expected)
  assert.equal(new Set(cases.map(([engine,device])=>`${engine}/${device}`)).size,14)
})
test('unexpected shard fails instead of silently passing zero checks',()=>assert.throws(()=>hallBrowserCases('typo'),RangeError))
