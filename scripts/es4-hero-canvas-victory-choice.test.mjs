import test from 'node:test'
import assert from 'node:assert/strict'
import {pressExactOfferedChoice} from './es4-hero-canvas-victory-choice.mjs'

test('presses only the still-visible earned offer by its exact ID',async()=>{
 const node={isVisible:async()=>true,isEnabled:async()=>true}
 const list={and(other){assert.equal(other,node);return other}}
 const page={locator(selector){assert.equal(selector,'button[data-choice="bolt"]');return node}}
 assert.equal(await pressExactOfferedChoice({page,list,attribute:'data-choice',id:'bolt',press:async(x,options)=>{
  assert.equal(x,node);assert.ok(options.timeout<4000)
 }}),true)
})
test('a disappearing offer is retried, not replaced by clicking the same list index',async()=>{
 const node={isVisible:async()=>true,isEnabled:async()=>true}
 const args={page:{locator:()=>node},list:{and:()=>node},attribute:'data-choice',id:'bolt'}
 const timeout=Object.assign(new Error('vanished'),{name:'TimeoutError'})
 assert.equal(await pressExactOfferedChoice({...args,press:async()=>{throw timeout}}),false)
 assert.equal(await pressExactOfferedChoice({...args,id:'',press:async()=>assert.fail()}),false)
 await assert.rejects(pressExactOfferedChoice({...args,press:async()=>{throw Error('browser closed')}}),/browser closed/)
})
