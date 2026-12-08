/** Rendering-only schedule for a planted, fully drawn basic action.
 * The 0.29s strike window is owned by combat, not this module. */
export const NATIVE_BASIC_PREP_CELL_SECONDS = .038
export const NATIVE_BASIC_PREP_SECONDS = NATIVE_BASIC_PREP_CELL_SECONDS * 4
/** The one main review lane can begin loading just ahead of the prep. */
export const NATIVE_BASIC_WARM_SECONDS = .26
export const NATIVE_BASIC_STRIKE_SECONDS = .29

/** Fit only the rendered prep/recovery to the real cadence; the strike
 * clock and release tick are still entirely owned by combat. */
export function nativeBasicTiming(cooldown: number) {
  const normal = NATIVE_BASIC_PREP_SECONDS + NATIVE_BASIC_STRIKE_SECONDS
  const scale = Number.isFinite(cooldown) && cooldown > 0 ? Math.min(1, cooldown / normal) : 1
  return { prepSeconds: NATIVE_BASIC_PREP_SECONDS * scale, strikeSeconds: NATIVE_BASIC_STRIKE_SECONDS * scale }
}

/** No windup over locomotion or without a live, matching target. The caller
 * decides which hero/heading has been authored and which pose is eligible. */
export function nativeBasicPrepFrame(remaining: number, duration = NATIVE_BASIC_PREP_SECONDS): number | undefined {
  if (!Number.isFinite(duration) || duration <= 0 || duration > NATIVE_BASIC_PREP_SECONDS ||
      !Number.isFinite(remaining) || remaining <= 0 || remaining > duration) return
  return Math.min(3, Math.floor((duration - remaining) / duration * 4))
}

/** Cel 4 is the real release/contact tick. Never use the legacy draw phase,
 * which has an extra visual hold and would skip late, fully drawn cels. */
export function nativeBasicStrikeFrame(remaining: number, duration = NATIVE_BASIC_STRIKE_SECONDS): number | undefined {
  if (!Number.isFinite(duration) || duration <= 0 || duration > NATIVE_BASIC_STRIKE_SECONDS ||
      !Number.isFinite(remaining) || remaining <= 0 || remaining > NATIVE_BASIC_STRIKE_SECONDS) return
  const elapsed = NATIVE_BASIC_STRIKE_SECONDS - remaining
  return 4 + Math.min(7, Math.floor(elapsed / duration * 8))
}
