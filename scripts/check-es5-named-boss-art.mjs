import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const root=new URL('../',import.meta.url)
const ids=['abyss-monarch','frost-sovereign','infernal-titan','eclipse-seraph']
export function checkEs5NamedBossArt(dist,isEs5){
 if(!isEs5)return // Compatibility edition retains its previous experimental P2 sources.
 const manifest=JSON.parse(readFileSync(new URL('src/assets/es5/boss-native/manifest.json',root),'utf8'))
 assert.deepEqual(Object.keys(manifest.assets).sort(),ids.flatMap(id=>[1,2,3].map(p=>`${id}/phase-${p}`)).sort())
 assert.equal(manifest.nativeReview,'sampled-native3x')
 assert.equal(manifest.visualReview,'reviewed-browser-canvas')
 const actual=new Set(readdirSync(new URL('assets/',dist)).filter(p=>p.endsWith('.webp')).map(p=>sha(readFileSync(new URL('assets/'+p,dist)))))
 const expected=new Set()
 for(const [id,parts] of Object.entries(manifest.assets))for(const [part,pin] of Object.entries(parts)){
  assert.ok(pin.path.includes('/'+id+'/')&&pin.path.endsWith('/'+part+'.webp'),'Wrong boss/phase source')
  const origin=JSON.parse(readFileSync(new URL(pin.sourceManifest,root),'utf8'))
  const original=origin.parts.find(p=>p.id===part)
  assert.equal(origin.rigId,id);assert.equal(origin.status,pin.sourceStatus)
  assert.equal(original.sourceSheetSHA256??origin.sourceSheetSHA256,pin.sourceSheetSha256)
  assert.equal(original.webpSHA256,pin.sha256,'Source provenance changed')
  assert.deepEqual(original.sourcePixels,pin.size)
  if(pin.sourceKind==='native-generated-transparent'){
   assert.equal(origin.noResample,true)
   assert.deepEqual(origin.sourceSheetPixels,pin.size)
   assert.equal(origin.sourceSheetSHA256,pin.sourceSheetSha256)
   assert.equal(sha(readFileSync(new URL(origin.sourceFile,root))),pin.sourceSheetSha256)
  }else{
   const crop=original.crop??original.sourceCrop
   assert.deepEqual(crop,pin.sourceCrop)
   assert.equal(crop[2]-crop[0]+24,pin.size[0],'Source must be an integer crop plus12px guard, not upscale')
   assert.equal(crop[3]-crop[1]+24,pin.size[1],'Source must be an integer crop plus12px guard, not upscale')
  }
  assert.equal(sha(readFileSync(new URL(pin.path,root))),pin.sha256,'Named boss source bytes changed')
  expected.add(pin.sha256)
  assert.ok(actual.has(pin.sha256),'Missing exact named boss release art: '+id+'/'+part)
 }
 // Old review parts remain archived, but cannot silently leak into this edition.
 const archive=new URL('src/assets/es2/production/bosses/candidates/rigs/',root)
 for(const file of readdirSync(archive,{recursive:true}).filter(p=>p.endsWith('.webp'))){
  const digest=sha(readFileSync(new URL(file,archive)))
  if(actual.has(digest))assert.ok(expected.has(digest),'Unadmitted named-boss review image in release: '+file)
 }
 return {phases:12,files:expected.size}
}
