import { tallyBetween } from '../../shared/number-tally'

/** Normalize the result's staggered reveal window before using the shared curve. */
export function resultTallyValue(value:number,progress:number,delay:number,end:number,decimal=false):number {
  return tallyBetween(0,value,(progress-delay)/(end-delay),decimal?1:0)
}
