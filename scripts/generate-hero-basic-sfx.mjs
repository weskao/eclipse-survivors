/** Rebuild the original hero release and dash Foley at 32 kHz mono PCM. */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderDashSample } from '../src/game/audio/dash-sample.ts'
import { HERO_BASIC_CUES, renderHeroBasicSample } from '../src/game/audio/hero-basic-sample.ts'

const rate=32000
const out=process.argv[2] ?? fileURLToPath(new URL('../public/audio/heroes/',import.meta.url))
await mkdir(out,{recursive:true})
for(const cue of [...HERO_BASIC_CUES,'dash']){
  const pcm=cue==='dash'?renderDashSample(rate):renderHeroBasicSample(cue,rate)
  const wav=Buffer.alloc(44+pcm.length*2)
  wav.write('RIFF',0); wav.writeUInt32LE(wav.length-8,4); wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22)
  wav.writeUInt32LE(rate,24); wav.writeUInt32LE(rate*2,28); wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34)
  wav.write('data',36); wav.writeUInt32LE(pcm.length*2,40)
  for(let i=0;i<pcm.length;i++)wav.writeInt16LE(Math.round(pcm[i]*32767),44+i*2)
  await writeFile(join(out,cue+'.wav'),wav)
}
