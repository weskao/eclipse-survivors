import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { collectTrialEvidence } from './hero-trial-report.mjs'
const root = process.argv[2]
const context = {codeSha:process.env.GITHUB_SHA,configSha:process.env.ES5_CONFIG_SHA}
if(!root||!context.codeSha||!context.configSha) throw new Error('Missing pinned report context')
mkdirSync(root,{recursive:true})
const dir=join(root,'shards'), entries=[], parseErrors=[]
for(const name of readdirSync(dir,{recursive:true}).filter(n=>n.endsWith('.jsonl'))) {
  const match=/(?:^|[\\/])([a-z-]+)\.jsonl(?:\.(guard-policy|later-tiers|ranger-policy|ranger-build)\.jsonl)?$/.exec(name)
  if(!match){parseErrors.push('Unexpected file '+name);continue}
  const kind=match[2]==='guard-policy'?'guard':match[2]==='later-tiers'?'later':match[2]==='ranger-policy'?'ranger-move':match[2]==='ranger-build'?'ranger-build':'first'
  for(const line of readFileSync(join(dir,name),'utf8').split('\n').filter(Boolean)) {
    try{entries.push({kind,hero:match[1],row:JSON.parse(line)})}
    catch{parseErrors.push('Invalid JSONL '+name)}
  }
}
const result=collectTrialEvidence(entries,context)
result.errors.push(...parseErrors)
result.ok=result.ok&&parseErrors.length===0
writeFileSync(join(root,'summary.json'),JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify(result))
if(!result.ok) process.exitCode=1
