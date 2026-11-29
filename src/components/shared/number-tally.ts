import './number-tally.css'
import { computed, inject, onBeforeUnmount, ref, watch, type InjectionKey, type Ref } from 'vue'

/** The same gentle deceleration for score, wallet and committed progression. */
export function tallyBetween(from:number,to:number,progress:number,precision=0):number {
  const p=Math.max(0,Math.min(1,progress))
  if(p===0)return from
  if(p===1)return to
  const scale=10**precision
  const start=Math.round(from*scale),end=Math.round(to*scale)
  const eased=p*(1.5-.5*p)
  return (start+Math.trunc((end-start)*eased))/scale
}

/** Decorative intermediate frames use integers; the committed endpoint is exact. */
export function tallyDisplayValue(from:number,to:number,progress:number):number {
  if(progress>=1)return to
  return Math.trunc(tallyBetween(from,to,progress,4)) || 0
}

export const tallyStillKey:InjectionKey<Readonly<Ref<boolean>>>=Symbol('tally-still')

/** One cancellable rAF per visible surface, shared by all its displayed values. */
export function useTallyClock(){
  const preference=inject(tallyStillKey,undefined)
  const progress=ref(1)
  const revealing=computed(()=>progress.value<1)
  let frame:number|undefined
  function finish(){
    if(frame!==undefined)cancelAnimationFrame(frame)
    frame=undefined
    progress.value=1
  }
  function begin(duration:number,still=false){
    finish()
    if(still||preference?.value||typeof requestAnimationFrame!=='function')return
    progress.value=0
    let start:number|undefined
    function tick(now:number){
      start??=now
      progress.value=Math.min(1,(now-start)/duration)
      if(progress.value<1)frame=requestAnimationFrame(tick)
      else frame=undefined
    }
    frame=requestAnimationFrame(tick)
  }
  watch(()=>preference?.value,still=>{if(still)finish()})
  onBeforeUnmount(finish)
  return {progress,revealing,begin,finish}
}

/** Animate a confirmed scalar change from its currently painted value.
 * A new identity (hero, page, etc.) is a new snapshot, not a score change. */
export function useTallyValue(source:()=>number,options:{duration?:number;identity?:()=>unknown;enabled?:()=>boolean}={}){
  const {progress,begin,finish}=useTallyClock()
  const from=ref(source()),to=ref(source())
  const value=computed(()=>tallyDisplayValue(from.value,to.value,progress.value))
  watch(()=>[source(),options.identity?.(),options.enabled?.()??true] as const,([next,identity,enabled],previous)=>{
    if(identity!==previous[1]||!enabled||!previous[2]){
      from.value=next;to.value=next;finish()
      return
    }
    if(next===to.value)return
    from.value=value.value;to.value=next;begin(options.duration??450)
  })
  const reserve=computed(()=>Math.max(from.value,to.value))
  return {value,reserve}
}
