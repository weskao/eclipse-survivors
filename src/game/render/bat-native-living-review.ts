/** Fixed source frame and visible flight anchor. World centre and hitbox never move. */
export const BAT_WIDTH = 1382, BAT_HEIGHT = 1138
export const BAT_EYE_U = 897 / BAT_WIDTH, BAT_EYE_V = 709 / BAT_HEIGHT
export const BAT_FLIGHT_DX = 210 / 340 - BAT_EYE_U, BAT_FLIGHT_DY = 178 / 280 - BAT_EYE_V

/** Battle's synchronous fallback and Catalog's asynchronous portrait share a single decode. */
export function createBatLivingReviewImage(load: () => Promise<HTMLImageElement>) {
  let request: Promise<HTMLImageElement | undefined> | undefined, ready: HTMLImageElement | undefined
  const resolve = () => request ??= load().then(image => {
    if (image.complete && image.naturalWidth === BAT_WIDTH && image.naturalHeight === BAT_HEIGHT) ready = image
    return ready
  }).catch(() => undefined)
  const read = () => { if (!request) void resolve(); return ready }
  return Object.assign(read, { resolve })
}

const read = import.meta.env.DEV ? createBatLivingReviewImage(async () => {
  const { default: url } = await import('../../assets/es2/production/enemies/candidates/bat-native-living/bat-flight-native-v1@3x.webp?url')
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}) : undefined

export function batLivingReviewImage() { return read?.() }
export async function resolveBatLivingReviewPortrait() { return (await read?.resolve())?.src }
