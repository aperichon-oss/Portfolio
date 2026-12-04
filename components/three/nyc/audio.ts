/* Sound for the night run, all synthesised with the Web Audio API (no files):
   an original chiptune loop in the spirit of kart racers, the engine hum,
   the drift screech, mini-turbo, pickups, countdown beeps and a finish jingle. */

const NOTE: Record<string, number> = {}
;["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].forEach((n, i) => {
  for (let o = 1; o <= 7; o++) NOTE[`${n}${o}`] = 440 * Math.pow(2, (i - 9 + (o - 4) * 12) / 12)
})

// Original 8-bar tune (one entry per eighth note, "-" = hold / rest), C - Am - F - G.
const LEAD = [
  "E5", "G5", "C6", "G5", "E5", "G5", "A5", "G5",
  "E5", "C5", "E5", "A5", "G5", "E5", "D5", "C5",
  "F5", "A5", "C6", "A5", "G5", "F5", "E5", "F5",
  "G5", "-", "D5", "G5", "B5", "A5", "G5", "-",
  "C6", "B5", "A5", "G5", "E5", "G5", "C6", "E6",
  "D6", "C6", "A5", "E5", "A5", "C6", "B5", "A5",
  "F5", "G5", "A5", "C6", "D6", "C6", "A5", "F5",
  "G5", "A5", "B5", "D6", "C6", "-", "-", "-",
]
const ROOTS = ["C3", "A2", "F2", "G2", "C3", "A2", "F2", "G2"]
const FIFTHS = ["G3", "E3", "C3", "D3", "G3", "E3", "C3", "D3"]

const BPM = 150
const EIGHTH = 60 / BPM / 2
const STORAGE_KEY = "nyc-night-run-sound"

export function soundPreference() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off"
  } catch {
    return true
  }
}
export function saveSoundPreference(on: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? "on" : "off")
  } catch {
    /* private mode: keep the default */
  }
}

export class KartAudio {
  private ctx: AudioContext
  private master: GainNode
  private music: GainNode
  private noise: AudioBuffer
  private engineOsc: OscillatorNode
  private engineGain: GainNode
  private engineFilter: BiquadFilterNode
  private screechGain: GainNode
  private screechFilter: BiquadFilterNode
  private step = 0
  private nextTime = 0
  private timer: number | null = null
  private musicLevel = 0.5

  constructor(on: boolean) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new Ctx()
    this.master = this.ctx.createGain()
    this.master.gain.value = on ? 0.55 : 0
    this.master.connect(this.ctx.destination)
    this.music = this.ctx.createGain()
    this.music.gain.value = this.musicLevel
    this.music.connect(this.master)

    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

    // engine: a low sawtooth through a low-pass, pitched by the speed
    this.engineOsc = this.ctx.createOscillator()
    this.engineOsc.type = "sawtooth"
    this.engineOsc.frequency.value = 55
    this.engineFilter = this.ctx.createBiquadFilter()
    this.engineFilter.type = "lowpass"
    this.engineFilter.frequency.value = 400
    this.engineGain = this.ctx.createGain()
    this.engineGain.gain.value = 0
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master)
    this.engineOsc.start()

    // tyre screech: looping noise through a narrow band-pass
    const screech = this.ctx.createBufferSource()
    screech.buffer = this.noise
    screech.loop = true
    this.screechFilter = this.ctx.createBiquadFilter()
    this.screechFilter.type = "bandpass"
    this.screechFilter.frequency.value = 2200
    this.screechFilter.Q.value = 6
    this.screechGain = this.ctx.createGain()
    this.screechGain.gain.value = 0
    screech.connect(this.screechFilter).connect(this.screechGain).connect(this.master)
    screech.start()
  }

  setEnabled(on: boolean) {
    this.master.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.05)
    if (on) this.ctx.resume()
  }

  /** Quieter music while a project card is open. */
  setDucked(ducked: boolean) {
    this.music.gain.setTargetAtTime(ducked ? 0.12 : this.musicLevel, this.ctx.currentTime, 0.2)
  }

  startMusic() {
    if (this.timer !== null) return
    this.ctx.resume()
    this.nextTime = this.ctx.currentTime + 0.1
    this.timer = window.setInterval(() => this.schedule(), 25)
  }

  stopMusic() {
    if (this.timer !== null) window.clearInterval(this.timer)
    this.timer = null
  }

  private tone(freq: number, at: number, length: number, type: OscillatorType, volume: number, out: AudioNode = this.music) {
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(volume, at + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    osc.connect(gain).connect(out)
    osc.start(at)
    osc.stop(at + length + 0.02)
  }

  private hit(at: number, length: number, freq: number, volume: number, out: AudioNode = this.music) {
    const src = this.ctx.createBufferSource()
    src.buffer = this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = freq > 3000 ? "highpass" : "bandpass"
    filter.frequency.value = freq
    const gain = this.ctx.createGain()
    gain.gain.setValueAtTime(volume, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    src.connect(filter).connect(gain).connect(out)
    src.start(at)
    src.stop(at + length + 0.02)
  }

  private schedule() {
    while (this.nextTime < this.ctx.currentTime + 0.12) {
      const i = this.step % LEAD.length
      const bar = Math.floor(i / 8)
      const at = this.nextTime
      // lead, held through "-"
      if (LEAD[i] !== "-") {
        let len = 1
        while (LEAD[(i + len) % LEAD.length] === "-" && len < 4) len++
        this.tone(NOTE[LEAD[i]], at, EIGHTH * len * 0.9, "square", 0.07)
      }
      // bouncing bass: root / fifth
      this.tone(NOTE[i % 2 ? FIFTHS[bar] : ROOTS[bar]], at, EIGHTH * 0.9, "triangle", 0.2)
      // drums: kick on beats 1 and 3, snare on 2 and 4, hats on every eighth
      if (i % 4 === 0) {
        const osc = this.ctx.createOscillator()
        const g = this.ctx.createGain()
        osc.frequency.setValueAtTime(140, at)
        osc.frequency.exponentialRampToValueAtTime(40, at + 0.12)
        g.gain.setValueAtTime(0.35, at)
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.15)
        osc.connect(g).connect(this.music)
        osc.start(at)
        osc.stop(at + 0.16)
      }
      if (i % 4 === 2) this.hit(at, 0.12, 1800, 0.12)
      this.hit(at, 0.03, 7000, 0.04)
      this.nextTime += EIGHTH
      this.step++
    }
  }

  /** Called every frame by the game loop. */
  update(speed: number, drifting: boolean) {
    const t = this.ctx.currentTime
    const s = Math.min(1, Math.abs(speed) / 32)
    this.engineOsc.frequency.setTargetAtTime(48 + s * 95, t, 0.08)
    this.engineFilter.frequency.setTargetAtTime(300 + s * 900, t, 0.08)
    this.engineGain.gain.setTargetAtTime(0.03 + s * 0.06, t, 0.1)
    this.screechGain.gain.setTargetAtTime(drifting ? 0.07 : 0, t, 0.04)
  }

  idle() {
    this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1)
    this.screechGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04)
  }

  beep(go = false) {
    const t = this.ctx.currentTime
    this.tone(go ? NOTE.C6 : NOTE.C5, t, go ? 0.6 : 0.25, "square", 0.12, this.master)
  }

  pickup() {
    const t = this.ctx.currentTime
    this.tone(NOTE.E6, t, 0.08, "square", 0.06, this.master)
    this.tone(NOTE.B6, t + 0.07, 0.14, "square", 0.06, this.master)
  }

  boost(level: number) {
    const t = this.ctx.currentTime
    this.hit(t, 0.35 + level * 0.1, 900, 0.25, this.master)
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = "sawtooth"
    osc.frequency.setValueAtTime(220, t)
    osc.frequency.exponentialRampToValueAtTime(660 + level * 120, t + 0.3)
    g.gain.setValueAtTime(0.06, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4)
    osc.connect(g).connect(this.master)
    osc.start(t)
    osc.stop(t + 0.42)
  }

  checkpoint() {
    const t = this.ctx.currentTime
    ;["C5", "E5", "G5", "C6"].forEach((n, i) => this.tone(NOTE[n], t + i * 0.08, 0.2, "square", 0.08, this.master))
  }

  finish() {
    this.stopMusic()
    const t = this.ctx.currentTime
    ;["G5", "C6", "E6", "G6", "-", "E6", "G6"].forEach((n, i) => {
      if (n !== "-") this.tone(NOTE[n], t + i * 0.13, i === 6 ? 0.8 : 0.18, "square", 0.09, this.master)
    })
    ;["C3", "C3", "G2", "C3"].forEach((n, i) => this.tone(NOTE[n], t + i * 0.26, 0.24, "triangle", 0.2, this.master))
  }

  dispose() {
    this.stopMusic()
    this.ctx.close()
  }
}
