"use client"

/* New York Night Run: a lap of Midtown Manhattan at night.
   The city lives in ./nyc, the circuit data in app/mario-kart/circuit.ts. */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Canvas, useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { Kart, type DriftFx } from "./kart-model"
import { KartAudio, saveSoundPreference, soundPreference } from "./nyc/audio"
import {
  CHECKPOINTS,
  CHECKPOINT_FRACTIONS,
  FIFTH_X,
  RIVER_X,
  ROAD_W,
  SAMPLES,
  TRACK_DIRS,
  TRACK_POINTS,
  Z59,
} from "@/app/mario-kart/circuit"
import { CityBlocks, Road, StreetFurniture, useCityLayout } from "./nyc/city"
import { Landmarks } from "./nyc/landmarks"
import { TimesSquareScreens } from "./nyc/screens"
import { Atmosphere, MOON_POSITION } from "./nyc/atmosphere"
import { CUBE_COUNT, Confetti, DataCubes, FinishArch, GATE_COLORS, Gate, cubePositions } from "./nyc/race-props"
import { FACADES, facadeMaterial, softDot, toonRamp } from "./nyc/textures"
import { PARK_EAST, PARK_EDGE } from "./nyc/layout"

const MAX_SPEED = 32
const START_SAMPLE = SAMPLES - 4

export type KartRaceProps = {
  mode: "attract" | "race"
  paused: boolean
  checkpointLabels: string[]
  onProgress: (fraction: number, speedKmh: number, time: number) => void
  onCollect: (collected: number, total: number) => void
  onCheckpoint: (index: number) => void
  onFinish: (time: number) => void
}

function nearestSample(position: THREE.Vector3, hint: number) {
  let best = hint
  let bestDist = Infinity
  for (let k = -40; k <= 40; k++) {
    const i = (hint + k + SAMPLES) % SAMPLES
    const p = TRACK_POINTS[i]
    const d = (p.x - position.x) ** 2 + (p.z - position.z) ** 2
    if (d < bestDist) {
      bestDist = d
      best = i
    }
  }
  return best
}

const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
const yawAt = (i: number) => Math.atan2(TRACK_DIRS[i].x, TRACK_DIRS[i].z)

/* ------------------------------------------------------------------ */
/* Scene + game loop                                                   */
/* ------------------------------------------------------------------ */

type GameProps = KartRaceProps & {
  keys: React.RefObject<Set<string>>
  assist: boolean
  locked: boolean
  lights: number
  go: boolean
  mapDot: React.RefObject<SVGGElement | null>
  audio: React.RefObject<KartAudio | null>
}

const driftTier = (charge: number) => (charge > 2.6 ? 3 : charge > 1.5 ? 2 : charge > 0.6 ? 1 : 0)

function Game({ mode, paused, checkpointLabels, onProgress, onCollect, onCheckpoint, onFinish, keys, assist, locked, lights, go, mapDot, audio }: GameProps) {
  const ramp = useMemo(() => toonRamp(), [])
  const mats = useMemo(() => FACADES.map((_, v) => facadeMaterial(v, ramp)), [ramp])
  const layout = useCityLayout()
  const kart = useRef<THREE.Group>(null)
  const steer = useRef(0)
  const lean = useRef(0)
  const wheelSpin = useRef(0)
  const start = TRACK_POINTS[START_SAMPLE]
  const state = useRef({
    position: new THREE.Vector3(start.x, 0, start.z),
    heading: yawAt(START_SAMPLE),
    speed: 0,
    sample: START_SAMPLE,
    lastFraction: START_SAMPLE / SAMPLES,
    nextCheckpoint: 0,
    finished: false,
    finishedAt: 0,
    reported: false,
    time: 0,
    lastReport: 0,
    drifting: false,
    driftDir: 0,
    charge: 0,
    boost: 0,
    hop: 0,
    hopV: 0,
    driftYaw: 0,
  })
  const driftFx = useRef<DriftFx>({ level: 0, boost: 0, hop: 0, side: 0 })
  const cubes = useMemo(() => cubePositions(), [])
  const [collected, setCollected] = useState<boolean[]>(() => Array(CUBE_COUNT).fill(false))
  const collectedRef = useRef(collected)
  const [passed, setPassed] = useState(0)
  const [broken, setBroken] = useState(false)
  const camTarget = useMemo(() => new THREE.Vector3(), [])
  const camLook = useMemo(() => new THREE.Vector3(), [])
  const lookCur = useMemo(() => new THREE.Vector3(200, 46, -6), [])
  const attractShot = useRef(0)
  const beam = useMemo(() => softDot("#fff1c9"), [])

  // dev only: lets the preview jump the kart around the city
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return
    ;(window as unknown as { __nycKart?: unknown }).__nycKart = state.current
  }, [])

  useFrame((frame, rawDelta) => {
    const camera = frame.camera as THREE.PerspectiveCamera
    const s = state.current
    const dt = Math.min(rawDelta, 0.05)
    const now = frame.clock.getElapsedTime()
    const k = keys.current ?? new Set<string>()
    const racing = mode === "race" && !locked && !paused && !s.finished

    if (paused) audio.current?.idle()
    if (!paused) {
      const throttle = racing && (k.has("ArrowUp") || k.has("w") || k.has("z")) ? 1 : 0
      const brake = racing && (k.has("ArrowDown") || k.has("s")) ? 1 : 0
      const left = racing && (k.has("ArrowLeft") || k.has("a") || k.has("q")) ? 1 : 0
      const right = racing && (k.has("ArrowRight") || k.has("d")) ? 1 : 0
      const driftKey = racing && (k.has("Shift") || k.has(" "))

      const index = nearestSample(s.position, s.sample)
      s.sample = index
      const centre = TRACK_POINTS[index]
      const dir = TRACK_DIRS[index]
      const side = { x: -dir.z, z: dir.x }
      const lateral = (s.position.x - centre.x) * side.x + (s.position.z - centre.z) * side.z

      // mini-turbo after a drift: more speed for a short while
      const topSpeed = s.boost > 0 ? MAX_SPEED + 9 : MAX_SPEED
      if (s.boost > 0) {
        s.boost -= dt
        s.speed += 34 * dt
      }
      if (throttle) s.speed += 18 * dt
      if (brake) s.speed -= (s.speed > 0 ? 30 : 10) * dt
      if (!throttle && !brake) s.speed *= 1 - (s.finished ? 1.4 : 0.9) * dt
      if (s.speed > topSpeed) s.speed = Math.max(topSpeed, s.speed - 14 * dt)
      s.speed = THREE.MathUtils.clamp(s.speed, -8, MAX_SPEED + 9)

      const steerInput = left - right

      // drift: hold Shift / Space while turning at speed, release to fire the mini-turbo
      if (!s.drifting && driftKey && steerInput !== 0 && s.speed > 14) {
        s.drifting = true
        s.driftDir = steerInput
        s.charge = 0
        s.hopV = 3.4
      } else if (s.drifting && (!driftKey || s.speed < 9 || !racing)) {
        const tier = driftTier(s.charge)
        if (tier > 0 && racing && s.speed >= 9) {
          s.boost = 0.45 + tier * 0.45
          audio.current?.boost(tier)
        }
        s.drifting = false
      }
      s.hopV -= 22 * dt
      s.hop = Math.max(0, s.hop + s.hopV * dt)
      if (s.hop === 0) s.hopV = Math.max(0, s.hopV)

      // steering: player input + assistance that follows the road ahead
      steer.current = THREE.MathUtils.lerp(steer.current, s.drifting ? s.driftDir * 0.6 + steerInput * 0.4 : steerInput, 8 * dt)
      const grip = Math.min(1, Math.abs(s.speed) / 6)
      const speedFactor = 1 - Math.min(0.45, Math.abs(s.speed) / MAX_SPEED / 2)
      if (s.drifting) {
        // tighter, steerable arc: push into the turn to tighten it and charge faster
        const into = steerInput * s.driftDir
        s.heading += s.driftDir * (1.2 + 0.6 * into) * speedFactor * dt
        s.charge += dt * (into > 0 ? 1.4 : 1)
      } else {
        s.heading += steer.current * 1.6 * speedFactor * grip * dt * Math.sign(s.speed || 1)
      }
      if ((assist || s.finished) && s.speed > 0.5) {
        // aim at the road ~13 units ahead, drifting back towards the middle
        const desired = yawAt((index + 10) % SAMPLES) + THREE.MathUtils.clamp(lateral * 0.05, -0.35, 0.35)
        const gain = s.drifting ? 0.5 : steerInput ? 0.9 : 2.6
        s.heading += angleDiff(desired, s.heading) * gain * dt
      }
      lean.current = steer.current * Math.min(1, Math.abs(s.speed) / MAX_SPEED)
      s.driftYaw = THREE.MathUtils.lerp(s.driftYaw, s.drifting ? s.driftDir * 0.4 : 0, Math.min(1, dt * 8))

      s.position.x += Math.sin(s.heading) * s.speed * dt
      s.position.z += Math.cos(s.heading) * s.speed * dt
      if (s.drifting) {
        // the rear slides out a little
        const slide = s.driftDir * s.speed * 0.1 * dt
        s.position.x += -Math.cos(s.heading) * slide
        s.position.z += Math.sin(s.heading) * slide
      }

      // police barricades and curbs keep the kart on the course
      const limit = ROAD_W / 2 - 1.2
      const lat2 = (s.position.x - centre.x) * side.x + (s.position.z - centre.z) * side.z
      if (Math.abs(lat2) > limit) {
        const push = Math.abs(lat2) - limit
        s.position.x -= side.x * Math.sign(lat2) * push
        s.position.z -= side.z * Math.sign(lat2) * push
        s.speed *= 1 - 1.5 * dt
        s.heading += angleDiff(yawAt(index), s.heading) * 4 * dt
        if (push > 0.4) s.drifting = false // a wall kills the drift (no turbo)
      }
      driftFx.current.side = s.drifting ? s.driftDir : 0
      driftFx.current.level = driftTier(s.charge)
      driftFx.current.boost = s.boost
      driftFx.current.hop = s.hop
      if (mode === "race" && !s.finished) audio.current?.update(s.speed, s.drifting)
      else audio.current?.idle()
      wheelSpin.current += (s.speed * dt) / 0.42

      if (racing) {
        s.time += dt
        const fraction = index / SAMPLES
        if (s.nextCheckpoint < CHECKPOINT_FRACTIONS.length) {
          const target = CHECKPOINT_FRACTIONS[s.nextCheckpoint]
          if (fraction >= target && fraction < target + 0.05) {
            const i = s.nextCheckpoint
            s.nextCheckpoint++
            s.speed *= 0.3
            s.drifting = false
            s.boost = 0
            setPassed(s.nextCheckpoint)
            audio.current?.checkpoint()
            onCheckpoint(i)
          }
        } else if (s.lastFraction > 0.9 && fraction < 0.1) {
          s.finished = true
          s.finishedAt = now
          setBroken(true)
          audio.current?.finish()
          onProgress(1, Math.round(Math.abs(s.speed) * 5), s.time)
        }
        s.lastFraction = fraction

        cubes.forEach((p, i) => {
          if (!collectedRef.current[i] && Math.hypot(p.x - s.position.x, p.z - s.position.z) < 2.3) {
            const next = [...collectedRef.current]
            next[i] = true
            collectedRef.current = next
            setCollected(next)
            audio.current?.pickup()
            onCollect(next.filter(Boolean).length, CUBE_COUNT)
          }
        })

        if (now - s.lastReport > 0.1) {
          s.lastReport = now
          const lapFraction = s.nextCheckpoint === 0 && fraction > 0.9 ? 0 : fraction
          onProgress(lapFraction, Math.round(Math.abs(s.speed) * 5), s.time)
        }
      }
      if (s.finished && !s.reported && now - s.finishedAt > 2.6) {
        s.reported = true
        onFinish(s.time)
      }
    }

    if (kart.current) {
      kart.current.position.copy(s.position)
      kart.current.rotation.y = s.heading + s.driftYaw
    }
    const dot = mapDot.current
    if (dot) dot.setAttribute("transform", `translate(${s.position.x.toFixed(1)} ${s.position.z.toFixed(1)}) rotate(${((-s.heading * 180) / Math.PI).toFixed(0)})`)

    if (mode === "attract") {
      const phase = now % 16
      const shot = phase < 8 ? 0 : 1
      if (shot === 0) {
        // the postcard, from the Tudor City Place bridge: down 42nd St
        // towards the Chrysler Building and the moon
        camTarget.set(329 - phase * 0.9, 10.8, 1.5)
        camLook.set(200, 46, -6)
      } else {
        // slow turntable around Scrapy on the start grid
        const a = now * 0.22
        camTarget.set(s.position.x + Math.sin(a) * 6.5, 2.3 + Math.sin(now * 0.3) * 0.4, s.position.z + Math.cos(a) * 6.5)
        camLook.set(s.position.x, 1.5, s.position.z)
      }
      if (shot !== attractShot.current) {
        // hard cut between the two shots (no flying through buildings)
        attractShot.current = shot
        camera.position.copy(camTarget)
        lookCur.copy(camLook)
      }
      camera.position.lerp(camTarget, 1 - Math.pow(0.02, dt))
      lookCur.lerp(camLook, 1 - Math.pow(0.03, dt))
      camera.lookAt(lookCur)
      camera.fov = THREE.MathUtils.lerp(camera.fov, 52, 0.05)
    } else {
      const back = 7 + Math.abs(s.speed) * 0.05
      camTarget.set(s.position.x - Math.sin(s.heading) * back, 3.6 + Math.abs(s.speed) * 0.03, s.position.z - Math.cos(s.heading) * back)
      if (attractShot.current !== -1) {
        attractShot.current = -1 // first race frame: cut straight behind the kart
        camera.position.copy(camTarget)
      }
      camera.position.lerp(camTarget, 1 - Math.pow(0.002, dt))
      camLook.set(s.position.x + Math.sin(s.heading) * 5, 1.8, s.position.z + Math.cos(s.heading) * 5)
      camera.lookAt(camLook)
      camera.fov = THREE.MathUtils.lerp(camera.fov, 60 + Math.abs(s.speed) * 0.45, 0.08)
    }
    camera.updateProjectionMatrix()
  })

  return (
    <>
      <color attach="background" args={["#0b0d26"]} />
      <fog attach="fog" args={["#1d1742", 80, 430]} />
      <hemisphereLight args={["#9a98ff", "#3a2648", 1.35]} />
      <ambientLight intensity={0.35} color="#ffd9c2" />
      <directionalLight position={MOON_POSITION.clone().normalize().multiplyScalar(100)} intensity={1.2} color="#d6dcff" />

      <Atmosphere />
      <Road crossings={layout.crossings} />
      <CityBlocks lots={layout.lots} blocks={layout.blocks} ramp={ramp} materials={mats} />
      <StreetFurniture crossings={layout.crossings} barricades={layout.barricades} ramp={ramp} />
      <Landmarks mats={mats} ramp={ramp} />
      <TimesSquareScreens mats={mats} />

      <FinishArch lights={lights} go={go} armed={passed >= CHECKPOINTS.length && mode === "race"} broken={broken} />
      {CHECKPOINTS.map((c, i) => (
        <Gate key={i} index={i} sample={c.index} label={checkpointLabels[i] ?? ""} place={c.place} passed={passed > i} next={passed === i} />
      ))}
      <DataCubes collected={collected} />
      <Confetti active={broken} />

      <group ref={kart}>
        <pointLight position={[0, 2.5, 2.5]} intensity={5} distance={11} color="#fff1d6" />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 6]}>
          <planeGeometry args={[5, 9]} />
          <meshBasicMaterial map={beam} transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <Kart steer={steer} wheelSpin={wheelSpin} lean={lean} drift={driftFx} />
      </group>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Mini map                                                            */
/* ------------------------------------------------------------------ */

const MAP = { x0: -75, x1: 425, z0: -470, z1: 55 }
const routePath = TRACK_POINTS.filter((_, i) => i % 8 === 0)
  .map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.z.toFixed(1)}`)
  .join(" ")
  .concat(" Z")

function MiniMap({ dot, passed }: { dot: React.RefObject<SVGGElement | null>; passed: number }) {
  return (
    <svg viewBox={`${MAP.x0} ${MAP.z0} ${MAP.x1 - MAP.x0} ${MAP.z1 - MAP.z0}`} className="h-full w-full" aria-hidden="true">
      <rect x={MAP.x0} y={MAP.z0} width={MAP.x1 - MAP.x0} height={MAP.z1 - MAP.z0} fill="#14122a" opacity={0.85} rx={18} />
      <rect x={MAP.x0} y={MAP.z0} width={PARK_EAST - MAP.x0} height={PARK_EDGE - MAP.z0} fill="#1f4a35" />
      <rect x={RIVER_X} y={MAP.z0} width={MAP.x1 - RIVER_X} height={MAP.z1 - MAP.z0} fill="#1b2a5a" />
      <rect x={72} y={7} width={52} height={38} fill="#1f4a35" />
      <text x={-40} y={Z59 - 30} fill="#8fd6a8" fontSize={18} fontWeight={700}>CENTRAL PARK</text>
      <text x={RIVER_X + 4} y={-200} fill="#8fb0ff" fontSize={14} fontWeight={700} transform={`rotate(90 ${RIVER_X + 4} -200)`}>EAST RIVER</text>
      <text x={20} y={-70} fill="#ff9ad5" fontSize={15} fontWeight={700}>TIMES SQ</text>
      <text x={FIFTH_X - 30} y={-20} fill="#c9c3ff" fontSize={14} fontWeight={700}>42 ST</text>
      <path d={routePath} fill="none" stroke="#3a355e" strokeWidth={16} strokeLinejoin="round" />
      <path d={routePath} fill="none" stroke="#f2efff" strokeWidth={5} strokeLinejoin="round" />
      {CHECKPOINTS.map((c, i) => (
        <g key={i} transform={`translate(${TRACK_POINTS[c.index].x} ${TRACK_POINTS[c.index].z})`}>
          <circle r={13} fill={passed > i ? "#55596a" : GATE_COLORS[i]} stroke="#0b0a12" strokeWidth={3} />
          <text textAnchor="middle" dominantBaseline="central" fontSize={15} fontWeight={900} fill="#0b0a12">
            {i + 1}
          </text>
        </g>
      ))}
      <g transform={`translate(${TRACK_POINTS[0].x} ${TRACK_POINTS[0].z})`}>
        <rect x={-5} y={-12} width={10} height={24} fill="#ffffff" stroke="#0b0a12" strokeWidth={2} />
        <rect x={-5} y={-12} width={5} height={6} fill="#0b0a12" />
        <rect x={0} y={-6} width={5} height={6} fill="#0b0a12" />
        <rect x={-5} y={0} width={5} height={6} fill="#0b0a12" />
        <rect x={0} y={6} width={5} height={6} fill="#0b0a12" />
      </g>
      <g ref={dot}>
        <circle r={14} fill="#f7c21a" stroke="#0b0a12" strokeWidth={4} />
        <path d="M0 -9 L6 5 L0 2 L-6 5 Z" fill="#0b0a12" transform="rotate(180)" />
      </g>
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Public component: canvas, countdown, controls                       */
/* ------------------------------------------------------------------ */

function TouchKey({ keys, control, label, className, children }: { keys: React.RefObject<Set<string>>; control: string; label: string; className: string; children: React.ReactNode }) {
  const release = () => keys.current.delete(control)
  return (
    <button
      type="button"
      aria-label={label}
      className={className}
      onPointerDown={(event) => {
        event.preventDefault()
        keys.current.add(control)
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
    >
      {children}
    </button>
  )
}

const CONTROL_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d", "z", "q", "Shift", " "]

function KartRace(props: KartRaceProps) {
  const keys = useRef<Set<string>>(new Set())
  const mapDot = useRef<SVGGElement>(null)
  const [assist, setAssist] = useState(true)
  const [count, setCount] = useState<string | null>(null)
  const [lights, setLights] = useState(0)
  const [go, setGo] = useState(false)
  const [locked, setLocked] = useState(true)
  const [passed, setPassed] = useState(0)
  const [sound, setSound] = useState(soundPreference)
  const audio = useRef<KartAudio | null>(null)
  const { mode, paused, onCheckpoint } = props

  useEffect(() => {
    if (mode !== "race") return
    // the click on "start" is the user gesture that lets the page play sound
    try {
      audio.current = new KartAudio(soundPreference())
    } catch {
      audio.current = null
    }
    const beep = (goBeep = false) => audio.current?.beep(goBeep)
    const steps: [number, () => void][] = [
      [0, () => (setCount("3"), setLights(2), beep())],
      [800, () => (setCount("2"), setLights(4), beep())],
      [1600, () => (setCount("1"), setLights(5), beep())],
      [2400, () => (setCount("GO !"), setGo(true), setLocked(false), beep(true), audio.current?.startMusic())],
      [3400, () => setCount(null)],
    ]
    const ids = steps.map(([ms, fn]) => window.setTimeout(fn, ms))
    return () => {
      ids.forEach((id) => window.clearTimeout(id))
      audio.current?.dispose()
      audio.current = null
    }
  }, [mode])

  useEffect(() => {
    audio.current?.setDucked(paused)
  }, [paused])

  // no sound when the tab is hidden or the game is not on screen
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let hidden = document.hidden
    let offscreen = false
    const apply = () => audio.current?.setAway(hidden || offscreen)
    const onVisibility = () => {
      hidden = document.hidden
      apply()
    }
    const observer = new IntersectionObserver(([entry]) => {
      offscreen = !entry.isIntersecting
      apply()
    })
    if (root.current) observer.observe(root.current)
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      observer.disconnect()
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [mode])

  const toggleSound = () => {
    setSound((on) => {
      saveSoundPreference(!on)
      audio.current?.setEnabled(!on)
      return !on
    })
  }

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
      if (CONTROL_KEYS.includes(key)) {
        e.preventDefault()
        keys.current.add(key)
      }
    }
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)
    const clear = () => keys.current.clear()
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    window.addEventListener("blur", clear)
    return () => {
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
      window.removeEventListener("blur", clear)
    }
  }, [])

  const handleCheckpoint = useCallback(
    (i: number) => {
      setPassed(i + 1)
      onCheckpoint(i)
    },
    [onCheckpoint],
  )

  const pad = "flex h-14 w-14 select-none items-center justify-center rounded-2xl border border-white/30 bg-black/35 text-2xl font-bold text-white backdrop-blur active:bg-white/30"
  const racing = mode === "race"

  return (
    <div ref={root} className="relative h-full w-full">
      <Canvas camera={{ position: [329, 10.8, 1.5], fov: 52, near: 0.1, far: 2400 }} dpr={[1, 1.5]}>
        <Game {...props} onCheckpoint={handleCheckpoint} keys={keys} assist={assist} locked={locked} lights={lights} go={go} mapDot={mapDot} audio={audio} />
      </Canvas>

      {racing && (
        <div className="pointer-events-none absolute bottom-3 right-3 hidden h-40 w-36 overflow-hidden rounded-2xl border border-white/15 shadow-xl md:block">
          <MiniMap dot={mapDot} passed={passed} />
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <AnimatePresence>
          {count && (
            <motion.span
              key={count}
              initial={{ scale: 1.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="absolute text-7xl font-black tracking-tight text-white drop-shadow-[0_0_24px_rgba(255,47,180,0.85)] md:text-8xl"
            >
              {count}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {racing && (
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2 md:bottom-3 md:left-3 md:translate-x-0">
          <button
            type="button"
            onClick={() => setAssist((value) => !value)}
            className={`rounded-full border px-4 py-1.5 text-xs font-semibold backdrop-blur transition ${
              assist ? "border-emerald-300/60 bg-emerald-500/30 text-emerald-50" : "border-white/30 bg-black/40 text-white/80"
            }`}
          >
            {assist ? "✓ Conduite assistée" : "Conduite assistée : off"}
          </button>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={sound ? "Couper le son" : "Activer le son"}
            className="rounded-full border border-white/30 bg-black/40 px-3 py-1.5 text-xs font-semibold text-white/90 backdrop-blur"
          >
            {sound ? "🔊 Son" : "🔇 Son"}
          </button>
          <span className="hidden rounded-full border border-white/20 bg-black/40 px-3 py-1.5 text-xs text-white/80 backdrop-blur md:inline">
            Maj / Espace + ← → : drift
          </span>
        </div>
      )}

      {racing && (
        <div className="pointer-events-none absolute inset-x-0 bottom-16 flex items-end justify-between px-4 md:hidden">
          <div className="pointer-events-auto flex gap-3">
            <TouchKey keys={keys} control="ArrowLeft" label="Gauche" className={pad}>
              ←
            </TouchKey>
            <TouchKey keys={keys} control="ArrowRight" label="Droite" className={pad}>
              →
            </TouchKey>
            <TouchKey keys={keys} control="Shift" label="Drift" className={`${pad} w-16 text-xs font-black tracking-wide`}>
              DRIFT
            </TouchKey>
          </div>
          <div className="pointer-events-auto flex gap-3">
            <TouchKey keys={keys} control="ArrowDown" label="Frein" className={pad}>
              ↓
            </TouchKey>
            <TouchKey keys={keys} control="ArrowUp" label="Accélérer" className={`${pad} bg-emerald-500/60`}>
              ↑
            </TouchKey>
          </div>
        </div>
      )}
    </div>
  )
}

// The page updates its HUD ~10 times per second: don't re-render the 3D scene for that.
export default memo(KartRace)
