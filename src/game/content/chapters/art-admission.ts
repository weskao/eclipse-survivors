import { b06SlotOrder, sampleB06 } from './b06-rig.mjs'
import type { ChapterBossId } from './encounter'
import devourerNative from '../../../assets/es5/chapter-bosses/eclipse-devourer/native-manifest.json'
import { b05SlotOrder, sampleB05 } from './b05-rig.mjs'
import { createChapterBossArt } from './battle-art'
import native from '../../../assets/es5/chapter-bosses/celestial-archon/native-manifest.json'
import original from '../../../assets/es5/candidates/batch-04/stage-10/manifest.json'

const upgraded = import.meta.glob<string>('../../../assets/es5/chapter-bosses/celestial-archon/*.webp', { query:'?url', import:'default' })
const retained = import.meta.glob<string>('../../../assets/es5/candidates/batch-04/stage-10/webp/celestial-archon-{head,torso,upper-left,upper-right,fore-left,fore-right,leg-left,leg-right}.webp', { query:'?url', import:'default' })
const devourer = import.meta.glob<string>('../../../assets/es5/chapter-bosses/eclipse-devourer/*.webp', {query:'?url',import:'default'})
export async function loadChapterBattleArt(id:ChapterBossId, canvasOnly = false) {
  if(id==='eclipse-devourer'){
    const records=Object.entries(devourerNative.assets)
    if(records.length!==b06SlotOrder.length || records.some(([name])=>!b06SlotOrder.includes(name)))
      throw Error('Incomplete Eclipse Devourer catalog')
    const sources=Object.fromEntries(await Promise.all(records.map(async([part,record])=>{
      const url=devourer['../../../assets/es5/chapter-bosses/eclipse-devourer/'+record.file]
      if(!url)throw Error('Missing Eclipse Devourer part: '+part)
      return [part,{url:await url(),width:record.dimensions[0]!,height:record.dimensions[1]!}] as const
    })))
    return createChapterBossArt({order:b06SlotOrder,sources,sample:sampleB06}, canvasOnly)
  }
  return loadArchonBattleArt(canvasOnly)
}
async function loadArchonBattleArt(canvasOnly: boolean) {
  const sources = Object.fromEntries(await Promise.all(b05SlotOrder.map(async part => {
    const replacement = native.assets[part as keyof typeof native.assets]
    const previous = original.assets.find(a => a.id === part)
    const candidate = replacement
      ? {path:'../../../assets/es5/chapter-bosses/celestial-archon/'+replacement.file,
          width:replacement.size[0]!,height:replacement.size[1]!,loaders:upgraded}
      : previous ? {path:'../../../assets/es5/candidates/batch-04/stage-10/'+previous.webp,
          width:previous.width,height:previous.height,loaders:retained} : null
    if (!candidate) throw Error('Missing required Archon part: '+part)
    const load = candidate.loaders[candidate.path]
    if (!load) throw Error('Missing required Archon image: '+part)
    return [part,{url:await load(),width:candidate.width,height:candidate.height}] as const
  })))
  return createChapterBossArt({order:b05SlotOrder,sources,sample:sampleB05}, canvasOnly)
}
