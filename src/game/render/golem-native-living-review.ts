/** One source per page, never one per actor. No retry storm after a failed decode. */
export function createGolemLivingReviewImage(load: () => Promise<HTMLImageElement>) {
  let requested = false
  let ready: HTMLImageElement | undefined
  return () => {
    if (!requested) {
      requested = true
      void load().then(image => {
        if (image.complete && image.naturalWidth === 1278 && image.naturalHeight === 1230) ready = image
      }).catch(() => { /* Preserve the original Golem when the review art is unavailable. */ })
    }
    return ready
  }
}

let requestedImage: Promise<HTMLImageElement> | undefined
function loadReviewImage(): Promise<HTMLImageElement> {
  return requestedImage ??= import('../../assets/es2/production/enemies/candidates/golem-native-living/golem-idle-native-v1@3x.webp?url').then(async ({default:url})=>{
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  })
}

const read = import.meta.env.DEV ? createGolemLivingReviewImage(loadReviewImage) : undefined
export function golemLivingReviewImage() { return read?.() }

export async function resolveGolemLivingReviewPortrait(): Promise<string|undefined> {
  if (!import.meta.env.DEV) return
  try {
    const image = await loadReviewImage()
    if (image.complete && image.naturalWidth === 1278 && image.naturalHeight === 1230) return image.src
  } catch { /* Keep canonical portrait. */ }
}

/** Front foot is (110,313) in the 340×315 canonical source, (455,1214) in the
 * 1278×1230 candidate. Align art locally, not the world transform or hitbox. */
export const GOLEM_FOOT_DX = 110 / 340 - 455 / 1278
export const GOLEM_FOOT_DY = 313 / 315 - 1214 / 1230
