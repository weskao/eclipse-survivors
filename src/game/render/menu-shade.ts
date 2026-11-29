import type { Ctx2D } from './ctx'

const shades = new WeakMap<Ctx2D, { W: number; H: number; dpr: number; gradient: CanvasGradient }>()

export function drawMenuShade(ctx: Ctx2D, W: number, H: number, dpr: number): void {
  let cached = shades.get(ctx)
  if (!cached || cached.W !== W || cached.H !== H || cached.dpr !== dpr) {
    const gradient = ctx.createRadialGradient(W / 2, H * 0.49, 55, W / 2, H * 0.49, Math.max(W, H) * 0.76)
    gradient.addColorStop(0, '#090f1207'); gradient.addColorStop(1, '#03070ab8')
    cached = { W, H, dpr, gradient }
    shades.set(ctx, cached)
  }
  ctx.fillStyle = cached.gradient
  ctx.fillRect(0, 0, W, H)
}
