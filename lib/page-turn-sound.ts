/* A paper page turning, synthesised with Web Audio (no file):
   1. the swish of the sheet moving through the air (noise, band-pass sweeping up then down),
   2. the little crackle of the paper bending (tiny random clicks),
   3. the soft "chloup" when it lands flat on the other pages (low muffled thump).
   Everything is filtered noise: no oscillator, so nothing rings or sounds metallic.
   A rigid cover gives a heavier, shorter landing and almost no crackle. */

let ctx: AudioContext | null = null
let noise: AudioBuffer | null = null

function audio() {
  if (typeof window === "undefined") return null
  if (!ctx) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return null
    ctx = new Ctx()
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (ctx.state === "suspended") ctx.resume()
  return ctx
}

function noiseBurst(c: AudioContext, at: number, length: number, filter: BiquadFilterNode, peak: number, attack = 0.01) {
  const src = c.createBufferSource()
  src.buffer = noise
  src.playbackRate.value = 0.9 + Math.random() * 0.2
  const gain = c.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(peak, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  src.connect(filter).connect(gain).connect(c.destination)
  src.start(at, Math.random() * 0.5)
  src.stop(at + length + 0.05)
}

export function playPageTurn({ cover = false, delay = 0 }: { cover?: boolean; delay?: number } = {}) {
  const c = audio()
  if (!c || !noise) return
  const t = c.currentTime + delay
  const flight = cover ? 0.32 : 0.42

  // 1. swish through the air
  const sweep = c.createBiquadFilter()
  sweep.type = "bandpass"
  sweep.Q.value = 0.7
  sweep.frequency.setValueAtTime(700, t)
  sweep.frequency.exponentialRampToValueAtTime(cover ? 1800 : 3200, t + flight * 0.45)
  sweep.frequency.exponentialRampToValueAtTime(900, t + flight)
  noiseBurst(c, t, flight, sweep, cover ? 0.09 : 0.12, flight * 0.35)

  // 2. paper crackle while the sheet bends
  if (!cover) {
    const clicks = 7 + Math.floor(Math.random() * 6)
    for (let k = 0; k < clicks; k++) {
      // soft, papery: a wide band in the mids rather than a bright high-pass "tick"
      const bp = c.createBiquadFilter()
      bp.type = "bandpass"
      bp.frequency.value = 1200 + Math.random() * 1400
      bp.Q.value = 0.6
      noiseBurst(c, t + 0.03 + Math.random() * flight * 0.8, 0.015 + Math.random() * 0.02, bp, 0.025 + Math.random() * 0.03, 0.004)
    }
  }

  // 3. the "chloup" of the page landing
  const land = t + flight
  const lp = c.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = cover ? 500 : 900
  noiseBurst(c, land, cover ? 0.14 : 0.1, lp, cover ? 0.4 : 0.24, 0.004)
}
