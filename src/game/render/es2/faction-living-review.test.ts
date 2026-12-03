import { expect, it, vi } from 'vitest'
import { createFactionLivingReviewLoader } from './faction-living-review'
import type { FactionArtwork } from './production-factions'

const image = (w: number, h: number, decode = vi.fn(async () => {})) =>
  ({complete:true,naturalWidth:w,naturalHeight:h,decode}) as unknown as HTMLImageElement

it('coalesces concurrent acquisitions, ignores failed art and retries only missing identity', async () => {
  const plague = vi.fn(async ()=>'plague.webp'), shield = vi.fn(async ()=>'shield.webp')
  const loader = createFactionLivingReviewLoader({
    'plague-carrier': {cell:630,columns:3,frames:6,url:plague},
    'shield-guardian': {cell:640,columns:4,frames:7,url:shield},
  })
  const placeholder=image(1,1)
  const art={ 'plague-carrier':{body:placeholder,telegraph:placeholder},'shield-guardian':{body:placeholder,telegraph:placeholder} } as FactionArtwork
  const good=image(1890,1260), bad=image(2559,1280), replacement=image(2560,1280)
  const make=vi.fn<() => HTMLImageElement>().mockReturnValueOnce(good).mockReturnValueOnce(bad).mockReturnValueOnce(replacement)
  await Promise.all([loader(art,make),loader(art,make)])
  expect(make).toHaveBeenCalledTimes(2)
  expect(art['plague-carrier'].livingReview?.image).toBe(good)
  expect(art['shield-guardian'].livingReview).toBeUndefined()
  await loader(art,make)
  expect(art['shield-guardian'].livingReview?.image).toBe(replacement)
  expect(plague).toHaveBeenCalledTimes(1)
  expect(shield).toHaveBeenCalledTimes(2)
})

it('never installs undersized or broken cells, or performs a production review fetch', async () => {
  const valid=vi.fn(async ()=>'phantom.webp'), broken=vi.fn(async ()=>'dark-archer.webp'), low=vi.fn(async ()=>'shield.webp')
  const loader=createFactionLivingReviewLoader({
    phantom:{cell:512,columns:3,frames:6,url:valid},
    'dark-archer':{cell:512,columns:3,frames:6,url:broken},
    'shield-guardian':{cell:512,columns:3,frames:6,url:low},
  })
  const placeholder=image(1,1)
  const art={phantom:{body:placeholder,telegraph:placeholder},'dark-archer':{body:placeholder,telegraph:placeholder},
    'shield-guardian':{body:placeholder,telegraph:placeholder}} as FactionArtwork
  const make=vi.fn(()=>image(1536,1024,vi.fn(async()=>{throw Error('decode error')})))
  vi.stubEnv('DEV',false)
  try { await loader(art,make); expect(make).not.toHaveBeenCalled() }
  finally { vi.unstubAllEnvs() }
  await loader(art,make)
  expect(make).toHaveBeenCalledTimes(2)
  expect(low).not.toHaveBeenCalled()
  expect(Object.values(art).every(pair=>!pair.livingReview)).toBe(true)
})
