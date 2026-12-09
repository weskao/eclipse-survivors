/** Original danger one-shot. Baked once per shared audio context; never loops. */
export const LOW_HEALTH_SAMPLE_SECONDS = 1.92

export function renderLowHealthSample(rate: number): Float32Array {
  const pcm = new Float32Array(Math.ceil(rate * LOW_HEALTH_SAMPLE_SECONDS))
  const tau = Math.PI * 2
  const pulse = (t: number, pitch: number) => {
    if (t <= 0) return 0
    const envelope = (1 - Math.exp(-t * 96)) * Math.exp(-t * 15)
    const phase = tau * (pitch * t + .85 * (1 - Math.exp(-t * 24)))
    return envelope * (Math.sin(phase) + .43 * Math.sin(phase * 2) + .21 * Math.sin(phase * 3))
  }
  const beacon = (t: number, pitch: number) => {
    if (t <= 0) return 0
    const envelope = (1 - Math.exp(-t * 55)) * Math.exp(-t * 5.8)
    const phase = tau * (pitch * t - 24 * t * t)
    return envelope * (.72 * Math.sin(phase) + .22 * Math.sin(phase * 1.51) + .13 * Math.sin(phase * 2.16))
  }
  const delay = Math.max(1, Math.round(rate * .057))
  for (let i = 1; i < pcm.length - 1; i++) {
    const t = i / rate
    // Three spaced heartbeat groups with a falling midrange alert above the score.
    const heartbeat = .41 * pulse(t, 82) + .23 * pulse(t - .15, 69)
      + .29 * pulse(t - .53, 77) + .17 * pulse(t - .68, 65)
      + .23 * pulse(t - 1.05, 73) + .12 * pulse(t - 1.20, 63)
    const alert = .42 * beacon(t - .022, 512) + .33 * beacon(t - .545, 461)
      + .29 * beacon(t - 1.065, 408)
    const room = i >= delay ? pcm[i - delay]! * .12 : 0
    const fade = Math.min(1, (pcm.length - 1 - i) / (rate * .20))
    pcm[i] = Math.tanh(heartbeat + alert + room) * fade
  }
  return pcm
}
