import { tallyDisplayValue } from '../../shared/number-tally'

/** Normalize the result's staggered reveal window before using the shared display curve. */
export function resultTallyValue(value:number,progress:number,delay:number,end:number):number {
  return tallyDisplayValue(0,value,(progress-delay)/(end-delay))
}
