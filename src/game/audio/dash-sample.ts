/** A short directional-feeling rush and boot push shared by keyboard and touch. */
export const DASH_SAMPLE_SECONDS=.24

export function renderDashSample(rate:number):Float32Array {
  const out=new Float32Array(Math.ceil(rate*DASH_SAMPLE_SECONDS)), tau=2*Math.PI
  const lowPole=1-Math.exp(-tau*230/rate), dcPole=1-Math.exp(-tau*28/rate)
  let seed=7433,low=0,band=0,dc=0,phase=0,peak=0
  const tap1=Math.round(rate*.011),tap2=Math.round(rate*.025)
  for(let i=0;i<out.length;i++){
    const t=i/rate, u=Math.max(0,t-.045)
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const noise=seed/2147483648-1
    low+=(noise-low)*lowPole
    // Rising resonant air during acceleration, opening into a soft falloff.
    const bandPole=1-Math.exp(-tau*(700+3600*(1-Math.exp(-t*26))*Math.exp(-t*4.9))/rate)
    band+=(noise-band)*bandPole
    phase+=tau*(85+57*Math.exp(-t*23))/rate
    const foot=(low*.92+Math.sin(phase)*.56)*(1-Math.exp(-t*290))*Math.exp(-t*36)
    const winds=((band-low)*.94+(noise-band)*.15)*(1-Math.exp(-t*65))*Math.exp(-t*15)
    const trail=(band-low)*.38*(1-Math.exp(-u*55))*Math.exp(-u*23)
    const room=(out[i-tap1]??0)*.15-(out[i-tap2]??0)*.095
    const mix=Math.tanh((foot+winds+trail+room)*1.12)
    dc+=(mix-dc)*dcPole
    const x=(mix-dc)*Math.min(1,t/.002)*Math.min(1,(out.length-1-i)/(rate*.025))
    out[i]=x; peak=Math.max(peak,Math.abs(x))
  }
  const gain=peak>0?.64/peak:0
  for(let i=1;i<out.length-1;i++)out[i]=out[i]!*gain
  out[0]=0;out[out.length-1]=0
  return out
}
