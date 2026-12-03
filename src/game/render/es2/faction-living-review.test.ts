import { expect, it, vi } from 'vitest'
import { armFactionLivingReviewRequests, createFactionLivingReviewLoader } from './faction-living-review'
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

it('only decodes a requested in-view species and drops late results when leaving Battle', async () => {
  const first = vi.fn(async ()=> 'phantom.webp'), other = vi.fn(async ()=> 'imp.webp')
  let finish!: () => void
  const decode = vi.fn(() => new Promise<void>(resolve=>{finish=resolve}))
  const make = vi.fn(()=>image(1536,1024,decode))
  const body = image(576,96)
  const art = {phantom:{body,telegraph:body},'fire-imp':{body,telegraph:body}} as FactionArtwork
  const controls = armFactionLivingReviewRequests(art, {
    phantom: {cell:512,columns:3,frames:6,url:first},'fire-imp':{cell:512,columns:3,frames:6,url:other},
  },make)
  expect(make).not.toHaveBeenCalled()
  const request=art.phantom.requestLivingReview!
  request(); request()
  await Promise.resolve()
  expect(first).toHaveBeenCalledTimes(1)
  expect(other).not.toHaveBeenCalled()
  controls.reset()
  finish()
  await Promise.resolve()
  await Promise.resolve()
  expect(art.phantom.livingReview).toBeUndefined()
  expect(art.phantom.requestLivingReview).toBeTypeOf('function')
  controls.dispose()
  expect(art.phantom.requestLivingReview).toBeUndefined()
  expect(art['fire-imp'].requestLivingReview).toBeUndefined()
})
