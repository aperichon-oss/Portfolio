/* Sound for the night run, all synthesised with the Web Audio API (no files):
   an original chiptune song in the spirit of kart racers (4 sections, so it
   does not loop every 12 seconds), a buzzy little kart engine, the drift
   screech, mini-turbo, pickups, countdown beeps, chimes and a finish jingle. */

const NOTE: Record<string, number> = {}
;["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].forEach((n, i) => {
  for (let o = 1; o <= 7; o++) NOTE[`${n}${o}`] = 440 * Math.pow(2, (i - 9 + (o - 4) * 12) / 12)
})

/* ------------------------------------------------------------------ */
/* The song: A, B, C (breakdown + build), A' (with harmony) = 32 bars  */
/* One entry per eighth note, "-" = hold or rest.                      */
/* ------------------------------------------------------------------ */

const MELODY: Record<string, string[]> = {
  A: [
    "E5", "G5", "C6", "G5", "E5", "G5", "A5", "G5",
    "E5", "C5", "E5", "A5", "G5", "E5", "D5", "C5",
    "F5", "A5", "C6", "A5", "G5", "F5", "E5", "F5",
    "G5", "-", "D5", "G5", "B5", "A5", "G5", "-",
    "C6", "B5", "A5", "G5", "E5", "G5", "C6", "E6",
    "D6", "C6", "A5", "E5", "A5", "C6", "B5", "A5",
    "F5", "G5", "A5", "C6", "D6", "C6", "A5", "F5",
    "G5", "A5", "B5", "D6", "C6", "-", "-", "-",
  ],
  B: [
    "A5", "-", "C6", "-", "E6", "D6", "C6", "B5",
    "A5", "-", "-", "F5", "A5", "C6", "A5", "-",
    "G5", "-", "E5", "G5", "C6", "-", "B5", "C6",
    "D6", "-", "B5", "-", "G5", "A5", "B5", "-",
    "A5", "C6", "E6", "-", "E6", "F6", "E6", "D6",
    "C6", "-", "A5", "-", "F5", "G5", "A5", "C6",
    "E6", "D6", "C6", "G5", "E5", "G5", "C6", "D6",
    "B5", "-", "G5", "-", "D6", "-", "-", "-",
  ],
  C: [
    "-", "-", "-", "-", "C6", "-", "A5", "-",
    "-", "-", "-", "-", "D6", "-", "B5", "-",
    "-", "-", "-", "-", "E6", "-", "B5", "-",
    "-", "-", "-", "-", "C6", "-", "E6", "-",
    "F5", "A5", "C6", "F6", "E6", "C6", "A5", "C6",
    "G5", "B5", "D6", "G6", "F6", "D6", "B5", "D6",
    "E6", "-", "G6", "-", "E6", "-", "C6", "-",
    "G5", "A5", "B5", "C6", "D6", "E6", "F6", "G6",
  ],
}
const CHORDS: Record<string, string[]> = {
  A: ["C", "Am", "F", "G", "C", "Am", "F", "G"],
  B: ["Am", "F", "C", "G", "Am", "F", "C", "G"],
  C: ["F", "G", "Em", "Am", "F", "G", "C", "C"],
}
const CHORD_NOTES: Record<string, string[]> = {
  C: ["C", "E", "G"],
  Am: ["A", "C", "E"],
  F: ["F", "A", "C"],
  G: ["G", "B", "D"],
  Em: ["E", "G", "B"],
}
const SONG = ["A", "B", "C", "A2"]
const SCALE = ["C", "D", "E", "F", "G", "A", "B"]
const CHROMA = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

/** Same note two steps lower in C major (a third below): the harmony voice. */
function thirdBelow(note: string) {
  const name = note.slice(0, -1)
  const octave = Number(note.slice(-1))
  const i = SCALE.indexOf(name)
  if (i < 0) return note
  const j = i - 2
  return j < 0 ? `${SCALE[j + 7]}${octave - 1}` : `${SCALE[j]}${octave}`
}

const BPM = 152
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
  private engineA: OscillatorNode
  private engineB: OscillatorNode
  private engineFilter: BiquadFilterNode
  private engineGain: GainNode
  private putt: OscillatorNode
  private screechGain: GainNode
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

    // engine: two slightly detuned square waves, chopped by a fast "putt-putt"
    // tremolo (cylinder firing) and softened by a low-pass: a toy kart "brrrr",
    // pitch and firing rate both rise with speed. No noise in it at all.
    this.engineA = this.ctx.createOscillator()
    this.engineB = this.ctx.createOscillator()
    this.engineA.type = this.engineB.type = "square"
    this.engineA.frequency.value = 70
    this.engineB.frequency.value = 70
    this.engineB.detune.value = 12
    this.engineFilter = this.ctx.createBiquadFilter()
    this.engineFilter.type = "lowpass"
    this.engineFilter.frequency.value = 700
    this.engineFilter.Q.value = 2
    const chop = this.ctx.createGain()
    chop.gain.value = 0.55
    this.putt = this.ctx.createOscillator()
    this.putt.type = "sine"
    this.putt.frequency.value = 20
    const puttDepth = this.ctx.createGain()
    puttDepth.gain.value = 0.45
    this.putt.connect(puttDepth).connect(chop.gain)
    this.engineGain = this.ctx.createGain()
    this.engineGain.gain.value = 0
    this.engineA.connect(this.engineFilter)
    this.engineB.connect(this.engineFilter)
    this.engineFilter.connect(chop).connect(this.engineGain).connect(this.master)
    this.engineA.start()
    this.engineB.start()
    this.putt.start()

    // tyre screech: looping noise through a narrow band-pass
    const screech = this.ctx.createBufferSource()
    screech.buffer = this.noise
    screech.loop = true
    const screechFilter = this.ctx.createBiquadFilter()
    screechFilter.type = "bandpass"
    screechFilter.frequency.value = 2400
    screechFilter.Q.value = 9
    this.screechGain = this.ctx.createGain()
    this.screechGain.gain.value = 0
    screech.connect(screechFilter).connect(this.screechGain).connect(this.master)
    screech.start()
  }

  setEnabled(on: boolean) {
    this.master.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.05)
    if (on) this.ctx.resume()
  }

  /** Silence everything while the tab is hidden or the game is scrolled away. */
  setAway(away: boolean) {
    if (away) this.ctx.suspend()
    else this.ctx.resume()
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

  /** Soft bell: a sine with a quiet octave partial and a long decay. */
  private bell(freq: number, at: number, length: number, volume: number) {
    this.tone(freq, at, length, "sine", volume, this.master)
    this.tone(freq * 2, at, length * 0.5, "sine", volume * 0.3, this.master)
    this.tone(freq * 3.01, at, length * 0.25, "sine", volume * 0.12, this.master)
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

  private kick(at: number, volume = 0.35) {
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.frequency.setValueAtTime(140, at)
    osc.frequency.exponentialRampToValueAtTime(40, at + 0.12)
    g.gain.setValueAtTime(volume, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.15)
    osc.connect(g).connect(this.music)
    osc.start(at)
    osc.stop(at + 0.16)
  }

  private schedule() {
    while (this.nextTime < this.ctx.currentTime + 0.12) {
      const bars = SONG.length * 8
      const total = this.step % (bars * 8)
      const section = SONG[Math.floor(total / 64)]
      const key = section === "A2" ? "A" : section
      const i = total % 64
      const bar = Math.floor(i / 8)
      const beat = i % 8
      const chord = CHORDS[key][bar]
      const tones = CHORD_NOTES[chord]
      const lap = Math.floor(this.step / (bars * 8)) // second time round: small variations
      const at = this.nextTime
      const melody = MELODY[key]

      // lead, held through "-"
      const note = melody[i]
      if (note !== "-") {
        let len = 1
        while (melody[(i + len) % 64] === "-" && len < 4) len++
        this.tone(NOTE[note], at, EIGHTH * len * 0.9, "square", 0.065)
        if (section === "A2") this.tone(NOTE[thirdBelow(note)], at, EIGHTH * len * 0.9, "triangle", 0.06)
      }

      // bass: bouncing root/fifth (A), octave jumps (B), long notes then bounce (C)
      const root = `${tones[0]}2`
      const fifth = `${tones[2]}${CHROMA.indexOf(tones[2]) < CHROMA.indexOf(tones[0]) ? 3 : 2}`
      if (key === "C" && bar < 4) {
        if (beat === 0) this.tone(NOTE[root], at, EIGHTH * 7.5, "triangle", 0.22)
      } else if (key === "B") {
        this.tone(NOTE[beat % 2 ? `${tones[0]}3` : root], at, EIGHTH * 0.9, "triangle", 0.2)
      } else {
        this.tone(NOTE[beat % 2 ? fifth : root], at, EIGHTH * 0.9, "triangle", 0.2)
      }

      // sparkly arpeggio layer in B, the build-up and the last chorus
      if (key === "B" || key === "C" || section === "A2" || lap > 0) {
        const pattern = [0, 1, 2, 1, 0, 2, 1, 2]
        const arp = `${tones[pattern[beat]]}${key === "C" ? 6 : 5}`
        this.tone(NOTE[arp], at, EIGHTH * 0.5, "square", key === "C" ? 0.035 : 0.022)
      }

      // off-beat chord stabs in the chorus
      if ((key === "A" || section === "A2") && beat % 2 === 1) tones.forEach((t) => this.tone(NOTE[`${t}4`], at, 0.07, "square", 0.012))

      // drums
      const breakdown = key === "C" && bar < 4
      const fill = bar === 7 && beat >= 4
      if (i === 0) this.hit(at, 0.9, 6000, 0.08) // crash at each section
      if (breakdown) {
        if (beat === 0) this.kick(at, 0.25)
        if (beat % 2 === 0) this.hit(at, 0.03, 7000, 0.03)
      } else {
        if (beat === 0 || beat === 4 || (key === "B" && beat === 5)) this.kick(at)
        if (fill) this.hit(at, 0.1, 1800, 0.08 + (beat - 4) * 0.025)
        else if (beat === 2 || beat === 6) this.hit(at, 0.12, 1800, 0.12)
        this.hit(at, 0.03, 7000, beat % 2 ? 0.025 : 0.04)
      }

      this.nextTime += EIGHTH
      this.step++
    }
  }

  /** Called every frame by the game loop. */
  update(speed: number, drifting: boolean) {
    const t = this.ctx.currentTime
    const s = Math.min(1, Math.abs(speed) / 32)
    const pitch = 62 + s * 120
    this.engineA.frequency.setTargetAtTime(pitch, t, 0.12)
    this.engineB.frequency.setTargetAtTime(pitch, t, 0.12)
    this.putt.frequency.setTargetAtTime(16 + s * 34, t, 0.12)
    this.engineFilter.frequency.setTargetAtTime(450 + s * 700, t, 0.12)
    this.engineGain.gain.setTargetAtTime(0.012 + s * 0.03, t, 0.15)
    this.screechGain.gain.setTargetAtTime(drifting ? 0.05 : 0, t, 0.04)
  }

  idle() {
    this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1)
    this.screechGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04)
  }

  beep(go = false) {
    const t = this.ctx.currentTime
    this.tone(go ? NOTE.C6 : NOTE.C5, t, go ? 0.6 : 0.25, "square", 0.1, this.master)
  }

  pickup() {
    const t = this.ctx.currentTime
    this.bell(NOTE.A6, t, 0.25, 0.05)
  }

  boost(level: number) {
    const t = this.ctx.currentTime
    this.hit(t, 0.35 + level * 0.1, 900, 0.2, this.master)
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = "triangle"
    osc.frequency.setValueAtTime(220, t)
    osc.frequency.exponentialRampToValueAtTime(660 + level * 120, t + 0.3)
    g.gain.setValueAtTime(0.08, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4)
    osc.connect(g).connect(this.master)
    osc.start(t)
    osc.stop(t + 0.42)
  }

  /** A soft three-bell chime when a stage gate is crossed. */
  checkpoint() {
    const t = this.ctx.currentTime
    this.bell(NOTE.G5, t, 0.9, 0.09)
    this.bell(NOTE.C6, t + 0.12, 0.9, 0.08)
    this.bell(NOTE.E6, t + 0.24, 1.2, 0.07)
  }

  finish() {
    this.stopMusic()
    const t = this.ctx.currentTime
    ;["G5", "C6", "E6", "G6", "-", "E6", "G6"].forEach((n, i) => {
      if (n !== "-") this.tone(NOTE[n], t + i * 0.13, i === 6 ? 0.8 : 0.18, "square", 0.08, this.master)
    })
    ;["C3", "C3", "G2", "C3"].forEach((n, i) => this.tone(NOTE[n], t + i * 0.26, 0.24, "triangle", 0.2, this.master))
    this.bell(NOTE.C6, t + 0.8, 1.5, 0.06)
  }

  dispose() {
    this.stopMusic()
    this.ctx.close()
  }
}
