/** Rendering-only schedule for a planted, fully drawn basic action.
 * The 0.29s strike window is owned by combat, not this module. */
export const NATIVE_BASIC_PREP_CELL_SECONDS = .038
export const NATIVE_BASIC_PREP_SECONDS = NATIVE_BASIC_PREP_CELL_SECONDS * 4
/** The one main review lane can begin loading just ahead of the prep. */
export const NATIVE_BASIC_WARM_SECONDS = .26
export const NATIVE_BASIC_STRIKE_SECONDS = .29

/** No windup over locomotion or without a live, matching target. The caller
 * decides which hero/heading has been authored and which pose is eligible. */
export function nativeBasicPrepFrame(remaining: number): number | undefined {
  if (!Number.isFinite(remaining) || remaining <= 0 || remaining > NATIVE_BASIC_PREP_SECONDS) return
  return Math.min(3, Math.floor((NATIVE_BASIC_PREP_SECONDS - remaining) / NATIVE_BASIC_PREP_CELL_SECONDS))
}

/** Cel 4 is the real release/contact tick. Never use the legacy draw phase,
 * which has an extra visual hold and would skip late, fully drawn cels. */
export function nativeBasicStrikeFrame(remaining: number): number | undefined {
  if (!Number.isFinite(remaining) || remaining <= 0 || remaining > NATIVE_BASIC_STRIKE_SECONDS) return
  return 4 + Math.min(7, Math.floor((1 - remaining / NATIVE_BASIC_STRIKE_SECONDS) * 8))
}
