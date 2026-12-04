/** Original one-shot dark-fantasy danger cue; rendered once per audio context. */
export function renderLowHealthSample(rate: number): Float32Array {
  const pcm = new Float32Array(Math.ceil(rate * 1.18))
  const tau = Math.PI * 2
  const pulse = (t: number, pitch: number) => {
    if (t < 0) return 0
    const envelope = (1 - Math.exp(-t * 58)) * Math.exp(-t * 12)
    const phase = tau * (pitch * t + .9 * (1 - Math.exp(-t * 20)))
    return envelope * (Math.sin(phase) + .29 * Math.sin(phase * 2) + .12 * Math.sin(phase * 3))
  }
  const delay = Math.max(1, Math.round(rate * .071))
  for (let i = 1; i < pcm.length - 1; i++) {
    const t = i / rate
    const u = Math.max(0, t - .09)
    const swell = (1 - Math.exp(-u * 9)) * Math.exp(-u * 3.5)
    const note = (Math.sin(tau * 146.83 * u) + .38 * Math.sin(tau * 220 * u) +
      .20 * Math.sin(tau * (311.13 * u - 6 * u * u))) * swell
    const room = i >= delay ? pcm[i - delay]! * .14 : 0
    const fade = Math.min(1, Math.max(0, (pcm.length - 1 - i) / (rate * .15)))
    pcm[i] = Math.tanh(.40 * pulse(t, 67) + .28 * pulse(t - .25, 59) + .17 * note + room) * fade
  }
  // Normalize signed zero at the fade boundary (no DC discontinuity).
  pcm[pcm.length - 1] = 0
  return pcm
}
