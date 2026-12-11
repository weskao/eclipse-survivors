// The same framing applies to cards and dossiers. Sample only the first atlas
// cell and size the original artwork from its silhouette, including a soft-edge gutter.
export function measureMonsterPortrait(
  source: HTMLImageElement | HTMLCanvasElement, columns = 1, rows = 1,
): Record<string, string> | undefined {
  const sourceWidth = ('naturalWidth' in source ? source.naturalWidth : source.width) / columns
  const sourceHeight = ('naturalHeight' in source ? source.naturalHeight : source.height) / rows
  if (!sourceWidth || !sourceHeight) return

  const scale = Math.min(1, 160 / Math.max(sourceWidth, sourceHeight))
  const sample = document.createElement('canvas')
  const width = sample.width = Math.max(1, Math.round(sourceWidth * scale))
  const height = sample.height = Math.max(1, Math.round(sourceHeight * scale))
  const ctx = sample.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  let data: ImageData['data']
  try {
    ctx.drawImage(source, 0, 0, sourceWidth, sourceHeight, 0, 0, width, height)
    data = ctx.getImageData(0, 0, width, height).data
  } catch { return }
  let left = width, top = height, right = 0, bottom = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3]! < 12) continue
      left = Math.min(left, x); top = Math.min(top, y)
      right = Math.max(right, x + 1); bottom = Math.max(bottom, y + 1)
    }
  }
  if (right <= left || bottom <= top) return
  left = Math.max(0, left - 1); top = Math.max(0, top - 1)
  right = Math.min(width, right + 1); bottom = Math.min(height, bottom + 1)
  const span = Math.max((right - left) / width * sourceWidth, (bottom - top) / height * sourceHeight)
  return {
    '--monster-portrait-width': String(sourceWidth / span),
    '--monster-portrait-height': String(sourceHeight / span),
    '--monster-portrait-x': `${-50 * (left + right) / width}%`,
    '--monster-portrait-y': `${-50 * (top + bottom) / height}%`,
    '--monster-portrait-inset': `${100 * top / height}% ${100 * (width - right) / width}% ${100 * (height - bottom) / height}% ${100 * left / width}%`,
  }
}
