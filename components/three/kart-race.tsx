"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { Html } from "@react-three/drei"
import * as THREE from "three"

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

const TRACK_WIDTH = 8
const SAMPLES = 480
const MAX_SPEED = 26
const OFFROAD_MAX_SPEED = 9
const CUBE_COUNT = 24

export const CHECKPOINT_FRACTIONS = [0.25, 0.55, 0.85]

export type KartRaceProps = {
  paused: boolean
  checkpointLabels: string[]
  onProgress: (fraction: number, speedKmh: number) => void
  onCollect: (collected: number, total: number) => void
  onCheckpoint: (index: number) => void
  onFinish: () => void
}

// Closed circuit in the XZ plane
const CONTROL_POINTS: [number, number][] = [
  [0, 0], [38, -6], [64, 14], [60, 46], [30, 58], [8, 82], [-30, 86], [-58, 60], [-46, 30], [-66, 6], [-40, -22],
]

function seeded(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

/* ------------------------------------------------------------------ */
/* Track geometry                                                      */
/* ------------------------------------------------------------------ */

function useTrack() {
  return useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      "centripetal",
    )
    const points = curve.getSpacedPoints(SAMPLES)
    const tangents = points.map((_, i) => curve.getTangentAt(i / SAMPLES).normalize())
    const up = new THREE.Vector3(0, 1, 0)
    const sides = tangents.map((t) => new THREE.Vector3().crossVectors(up, t).normalize())

    // Road ribbon
    const road = new THREE.BufferGeometry()
    const roadPos: number[] = []
    const roadIdx: number[] = []
    // Curbs (red/white) with vertex colors
    const curbPos: number[] = []
    const curbCol: number[] = []
    const curbIdx: number[] = []
    // Dashed centre line
    const linePos: number[] = []
    const lineIdx: number[] = []

    const red = new THREE.Color("#e2384d")
    const white = new THREE.Color("#f8f4ec")

    for (let i = 0; i <= SAMPLES; i++) {
      const p = points[i % SAMPLES]
      const s = sides[i % SAMPLES]
      const half = TRACK_WIDTH / 2
      const l = p.clone().addScaledVector(s, half)
      const r = p.clone().addScaledVector(s, -half)
      roadPos.push(l.x, 0.02, l.z, r.x, 0.02, r.z)
      if (i < SAMPLES) {
        const a = i * 2
        roadIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }

      // curbs: 0.9 wide strip on each edge
      const lo = p.clone().addScaledVector(s, half + 0.9)
      const ro = p.clone().addScaledVector(s, -half - 0.9)
      curbPos.push(l.x, 0.04, l.z, lo.x, 0.04, lo.z, r.x, 0.04, r.z, ro.x, 0.04, ro.z)
      const c = Math.floor(i / 3) % 2 === 0 ? red : white
      for (let k = 0; k < 4; k++) curbCol.push(c.r, c.g, c.b)
      if (i < SAMPLES) {
        const a = i * 4
        curbIdx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5)
        curbIdx.push(a + 2, a + 3, a + 6, a + 3, a + 7, a + 6)
      }

      // centre dashes
      if (i < SAMPLES && Math.floor(i / 4) % 2 === 0) {
        const next = points[(i + 1) % SAMPLES]
        const a = linePos.length / 3
        const w = 0.14
        const p1 = p.clone().addScaledVector(s, w)
        const p2 = p.clone().addScaledVector(s, -w)
        const p3 = next.clone().addScaledVector(s, w)
        const p4 = next.clone().addScaledVector(s, -w)
        linePos.push(p1.x, 0.05, p1.z, p2.x, 0.05, p2.z, p3.x, 0.05, p3.z, p4.x, 0.05, p4.z)
        lineIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }

    road.setAttribute("position", new THREE.Float32BufferAttribute(roadPos, 3))
    road.setIndex(roadIdx)
    road.computeVertexNormals()

    const curbs = new THREE.BufferGeometry()
    curbs.setAttribute("position", new THREE.Float32BufferAttribute(curbPos, 3))
    curbs.setAttribute("color", new THREE.Float32BufferAttribute(curbCol, 3))
    curbs.setIndex(curbIdx)
    curbs.computeVertexNormals()

    const centre = new THREE.BufferGeometry()
    centre.setAttribute("position", new THREE.Float32BufferAttribute(linePos, 3))
    centre.setIndex(lineIdx)
    centre.computeVertexNormals()

    return { curve, points, tangents, sides, road, curbs, centre }
  }, [])
}

type Track = ReturnType<typeof useTrack>

function nearestSample(track: Track, position: THREE.Vector3, hint: number) {
  // search a window around the previous index (cheap and avoids jumping across the track)
  let best = hint
  let bestDist = Infinity
  for (let k = -40; k <= 40; k++) {
    const i = (hint + k + SAMPLES) % SAMPLES
    const d = track.points[i].distanceToSquared(position)
    if (d < bestDist) {
      bestDist = d
      best = i
    }
  }
  return { index: best, distance: Math.sqrt(bestDist) }
}

/* ------------------------------------------------------------------ */
/* Scenery                                                             */
/* ------------------------------------------------------------------ */

function StartLine({ track }: { track: Track }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas")
    canvas.width = 64
    canvas.height = 16
    const ctx = canvas.getContext("2d")!
    for (let x = 0; x < 16; x++)
      for (let y = 0; y < 4; y++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? "#111" : "#fff"
        ctx.fillRect(x * 4, y * 4, 4, 4)
      }
    const t = new THREE.CanvasTexture(canvas)
    t.magFilter = THREE.NearestFilter
    return t
  }, [])
  const p = track.points[0]
  const angle = Math.atan2(track.tangents[0].x, track.tangents[0].z)
  return (
    <mesh position={[p.x, 0.06, p.z]} rotation={[-Math.PI / 2, 0, angle]}>
      <planeGeometry args={[TRACK_WIDTH, 2]} />
      <meshStandardMaterial map={texture} />
    </mesh>
  )
}

const GATE_COLORS = ["#e2384d", "#f5b700", "#2bb673"]

function Gate({ track, fraction, label, index, passed }: { track: Track; fraction: number; label: string; index: number; passed: boolean }) {
  const i = Math.floor(fraction * SAMPLES)
  const p = track.points[i]
  const angle = Math.atan2(track.tangents[i].x, track.tangents[i].z)
  const color = passed ? "#9ca3af" : GATE_COLORS[index % GATE_COLORS.length]
  const half = TRACK_WIDTH / 2 + 1.4
  return (
    <group position={[p.x, 0, p.z]} rotation={[0, angle, 0]}>
      {[-half, half].map((x) => (
        <mesh key={x} position={[x, 2.6, 0]} castShadow>
          <cylinderGeometry args={[0.35, 0.45, 5.2, 12]} />
          <meshStandardMaterial color="#f8f4ec" />
        </mesh>
      ))}
      <mesh position={[0, 5.4, 0]} castShadow>
        <boxGeometry args={[half * 2 + 1, 1.4, 0.5]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <Html position={[0, 5.4, 0.3]} center transform distanceFactor={9} occlude={false}>
        <div className="pointer-events-none select-none whitespace-nowrap rounded-md px-3 py-0.5 text-[15px] font-black uppercase tracking-wider text-white drop-shadow">
          {index + 1}. {label}
        </div>
      </Html>
    </group>
  )
}

function Trees({ track }: { track: Track }) {
  const trees = useMemo(() => {
    const list: { x: number; z: number; s: number }[] = []
    let n = 0
    for (let k = 0; list.length < 140 && k < 2000; k++) {
      const x = (seeded(k * 2 + 1) - 0.5) * 220
      const z = (seeded(k * 2 + 2) - 0.5) * 220 + 30
      const p = new THREE.Vector3(x, 0, z)
      let min = Infinity
      for (let i = 0; i < SAMPLES; i += 6) min = Math.min(min, track.points[i].distanceTo(p))
      if (min > TRACK_WIDTH + 4) list.push({ x, z, s: 0.8 + seeded(n++ + 900) * 1.1 })
    }
    return list
  }, [track])

  return (
    <group>
      {trees.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]} scale={t.s}>
          <mesh position={[0, 1, 0]} castShadow>
            <cylinderGeometry args={[0.25, 0.35, 2, 6]} />
            <meshStandardMaterial color="#7a5230" />
          </mesh>
          <mesh position={[0, 3, 0]} castShadow>
            <coneGeometry args={[1.5, 3.4, 7]} />
            <meshStandardMaterial color={i % 3 === 0 ? "#3f9b4f" : i % 3 === 1 ? "#2f8a45" : "#56b35f"} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Clouds() {
  const clouds = useMemo(
    () => Array.from({ length: 14 }, (_, i) => ({ x: (seeded(i + 50) - 0.5) * 260, y: 28 + seeded(i + 70) * 14, z: (seeded(i + 90) - 0.5) * 260 + 30, s: 2 + seeded(i + 110) * 3 })),
    [],
  )
  return (
    <group>
      {clouds.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          {[[0, 0, 0, 1.2], [1.2, -0.2, 0.2, 0.9], [-1.1, -0.25, -0.1, 0.85], [0.3, 0.5, -0.4, 0.8]].map(([x, y, z, r], k) => (
            <mesh key={k} position={[x, y, z]}>
              <sphereGeometry args={[r, 12, 12]} />
              <meshStandardMaterial color="#ffffff" roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Data cubes = "scraped records" to collect                           */
/* ------------------------------------------------------------------ */

function DataCubes({ track, collected }: { track: Track; collected: boolean[] }) {
  const refs = useRef<(THREE.Group | null)[]>([])
  const cubes = useMemo(() => getCubePositions(track).map((p) => p.setY(1.2)), [track])
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    refs.current.forEach((g, k) => {
      if (!g) return
      g.rotation.y = t * 1.6 + k
      g.position.y = 1.2 + Math.sin(t * 2.4 + k) * 0.25
    })
  })
  return (
    <group>
      {cubes.map((p, k) =>
        collected[k] ? null : (
          <group key={k} position={p} ref={(el) => {
            refs.current[k] = el
          }}>
            <mesh castShadow>
              <boxGeometry args={[0.9, 0.9, 0.9]} />
              <meshStandardMaterial color="#22d3ee" emissive="#0891b2" emissiveIntensity={0.8} transparent opacity={0.85} />
            </mesh>
            <mesh>
              <boxGeometry args={[1.05, 1.05, 1.05]} />
              <meshBasicMaterial color="#a5f3fc" wireframe />
            </mesh>
          </group>
        ),
      )}
    </group>
  )
}

function getCubePositions(track: Track) {
  return Array.from({ length: CUBE_COUNT }, (_, k) => {
    const i = Math.floor(((k + 0.5) / CUBE_COUNT) * SAMPLES)
    const offset = (seeded(k + 300) - 0.5) * (TRACK_WIDTH - 2.5)
    return track.points[i].clone().addScaledVector(track.sides[i], offset)
  })
}

/* ------------------------------------------------------------------ */
/* The kart + driver (original design, inspired by the portfolio art)  */
/* ------------------------------------------------------------------ */

function starShape() {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.32 : 0.14
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  return shape
}

function Kart({ steer, wheelSpin, lean }: { steer: React.RefObject<number>; wheelSpin: React.RefObject<number>; lean: React.RefObject<number> }) {
  const body = useRef<THREE.Group>(null)
  const frontWheels = useRef<(THREE.Group | null)[]>([])
  const wheels = useRef<(THREE.Mesh | null)[]>([])
  const hair = useRef<THREE.Mesh>(null)
  const star = useMemo(() => new THREE.ExtrudeGeometry(starShape(), { depth: 0.05, bevelEnabled: false }), [])

  useFrame(({ clock }) => {
    frontWheels.current.forEach((g) => g && (g.rotation.y = (steer.current ?? 0) * 0.45))
    wheels.current.forEach((w) => w && (w.rotation.x = wheelSpin.current ?? 0))
    if (body.current) {
      body.current.rotation.z = THREE.MathUtils.lerp(body.current.rotation.z, -(lean.current ?? 0) * 0.08, 0.15)
      body.current.position.y = 0.05 + Math.sin(clock.getElapsedTime() * 30) * 0.012 * Math.min(1, Math.abs(wheelSpin.current ?? 0))
    }
    if (hair.current) hair.current.rotation.x = 0.25 + Math.sin(clock.getElapsedTime() * 8) * 0.06
  })

  const wheel = (x: number, z: number, front: boolean, k: number) => (
    <group key={k} position={[x, 0.4, z]} ref={front ? (el) => {
      frontWheels.current[k] = el
    } : undefined}>
      <mesh rotation={[0, 0, Math.PI / 2]} ref={(el) => {
        wheels.current[k] = el
      }} castShadow>
        <cylinderGeometry args={[0.4, 0.4, 0.38, 18]} />
        <meshStandardMaterial color="#1f1f24" roughness={0.9} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[x > 0 ? 0.2 : -0.2, 0, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.02, 12]} />
        <meshStandardMaterial color="#d4a017" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  )

  return (
    <group>
      {/* shadow blob */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[1.5, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.22} />
      </mesh>
      {wheel(0.9, 0.95, true, 0)}
      {wheel(-0.9, 0.95, true, 1)}
      {wheel(0.95, -0.95, false, 2)}
      {wheel(-0.95, -0.95, false, 3)}
      <group ref={body}>
        {/* chassis */}
        <mesh position={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[1.5, 0.38, 2.5]} />
          <meshStandardMaterial color="#d9506b" roughness={0.45} />
        </mesh>
        {/* nose */}
        <mesh position={[0, 0.62, 1.35]} rotation={[0.35, 0, 0]} castShadow>
          <boxGeometry args={[1.3, 0.3, 0.7]} />
          <meshStandardMaterial color="#d9506b" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.8, 1.32]} rotation={[0.35 - Math.PI / 2, 0, 0]}>
          <primitive object={star} attach="geometry" />
          <meshStandardMaterial color="#e8b931" metalness={0.5} roughness={0.35} />
        </mesh>
        {/* cream side stripes */}
        {[0.76, -0.76].map((x) => (
          <mesh key={x} position={[x, 0.6, 0]}>
            <boxGeometry args={[0.03, 0.16, 2.2]} />
            <meshStandardMaterial color="#f3e0bf" />
          </mesh>
        ))}
        {/* gold bumper */}
        <mesh position={[0, 0.45, 1.75]}>
          <boxGeometry args={[1.5, 0.12, 0.12]} />
          <meshStandardMaterial color="#d4a017" metalness={0.6} roughness={0.3} />
        </mesh>
        {/* headlights */}
        {[0.5, -0.5].map((x) => (
          <mesh key={x} position={[x, 0.62, 1.68]}>
            <sphereGeometry args={[0.12, 12, 12]} />
            <meshStandardMaterial color="#fff7d6" emissive="#ffe9a0" emissiveIntensity={0.8} />
          </mesh>
        ))}
        {/* seat */}
        <mesh position={[0, 1.05, -0.65]} castShadow>
          <boxGeometry args={[0.9, 0.9, 0.25]} />
          <meshStandardMaterial color="#26262b" />
        </mesh>
        {/* steering wheel */}
        <mesh position={[0, 1.05, 0.45]} rotation={[-0.9, 0, 0]}>
          <torusGeometry args={[0.24, 0.05, 8, 20]} />
          <meshStandardMaterial color="#1a1a1e" />
        </mesh>

        {/* driver: grey blazer, long brown hair */}
        <group position={[0, 0.75, -0.25]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <boxGeometry args={[0.72, 0.75, 0.42]} />
            <meshStandardMaterial color="#5f5f68" roughness={0.8} />
          </mesh>
          {/* black top under blazer */}
          <mesh position={[0, 0.62, 0.215]}>
            <boxGeometry args={[0.26, 0.5, 0.02]} />
            <meshStandardMaterial color="#141416" />
          </mesh>
          {/* arms to the wheel */}
          {[0.33, -0.33].map((x) => (
            <mesh key={x} position={[x * 0.9, 0.55, 0.38]} rotation={[1.15, 0, x > 0 ? -0.25 : 0.25]} castShadow>
              <boxGeometry args={[0.17, 0.62, 0.17]} />
              <meshStandardMaterial color="#5f5f68" />
            </mesh>
          ))}
          {/* head */}
          <mesh position={[0, 1.18, 0.02]} castShadow>
            <sphereGeometry args={[0.3, 20, 20]} />
            <meshStandardMaterial color="#f0c8a4" roughness={0.7} />
          </mesh>
          {/* hair cap */}
          <mesh position={[0, 1.24, -0.04]} castShadow>
            <sphereGeometry args={[0.33, 20, 20, 0, Math.PI * 2, 0, Math.PI / 1.7]} />
            <meshStandardMaterial color="#6b3a1f" roughness={0.9} />
          </mesh>
          {/* long hair flowing back */}
          <mesh ref={hair} position={[0, 0.95, -0.28]} castShadow>
            <boxGeometry args={[0.6, 0.75, 0.16]} />
            <meshStandardMaterial color="#6b3a1f" roughness={0.9} />
          </mesh>
        </group>

        {/* rear exhaust */}
        {[0.4, -0.4].map((x) => (
          <mesh key={x} position={[x, 0.55, -1.32]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.09, 0.11, 0.3, 10]} />
            <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.25} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Game loop                                                           */
/* ------------------------------------------------------------------ */

function Game({ paused, checkpointLabels, onProgress, onCollect, onCheckpoint, onFinish, keys }: KartRaceProps & { keys: React.RefObject<Set<string>> }) {
  const track = useTrack()
  const kart = useRef<THREE.Group>(null)
  const steer = useRef(0)
  const lean = useRef(0)
  const wheelSpin = useRef(0)
  const state = useRef({
    position: track.points[2].clone(),
    heading: Math.atan2(track.tangents[2].x, track.tangents[2].z),
    speed: 0,
    sample: 2,
    lastFraction: 2 / SAMPLES,
    nextCheckpoint: 0,
    finished: false,
    lastReport: 0,
  })
  const cubePositions = useMemo(() => getCubePositions(track), [track])
  const [collected, setCollected] = useState<boolean[]>(() => Array(CUBE_COUNT).fill(false))
  const collectedRef = useRef(collected)
  const [passed, setPassed] = useState(0)
  const camTarget = useMemo(() => new THREE.Vector3(), [])
  const camLook = useMemo(() => new THREE.Vector3(), [])

  useFrame((frame, rawDelta) => {
    const camera = frame.camera as THREE.PerspectiveCamera
    const s = state.current
    const dt = Math.min(rawDelta, 0.05)
    const k = keys.current ?? new Set<string>()

    if (!paused && !s.finished) {
      const throttle = k.has("ArrowUp") || k.has("w") || k.has("z") ? 1 : 0
      const brake = k.has("ArrowDown") || k.has("s") ? 1 : 0
      const left = k.has("ArrowLeft") || k.has("a") || k.has("q") ? 1 : 0
      const right = k.has("ArrowRight") || k.has("d") ? 1 : 0

      // R = back on the track
      if (k.has("r")) {
        k.delete("r")
        const p = track.points[s.sample]
        s.position.set(p.x, 0, p.z)
        s.heading = Math.atan2(track.tangents[s.sample].x, track.tangents[s.sample].z)
        s.speed = 0
      }

      const { index, distance } = nearestSample(track, s.position, s.sample)
      s.sample = index
      const offroad = distance > TRACK_WIDTH / 2 + 0.6
      const maxSpeed = offroad ? OFFROAD_MAX_SPEED : MAX_SPEED

      if (throttle) s.speed += 20 * dt
      if (brake) s.speed -= (s.speed > 0 ? 34 : 12) * dt
      if (!throttle && !brake) s.speed *= 1 - 1.2 * dt
      if (s.speed > maxSpeed) s.speed = THREE.MathUtils.lerp(s.speed, maxSpeed, 4 * dt)
      s.speed = Math.max(-8, s.speed)

      const steerInput = left - right
      steer.current = THREE.MathUtils.lerp(steer.current, steerInput, 10 * dt)
      const grip = Math.min(1, Math.abs(s.speed) / 6)
      s.heading += steer.current * 1.9 * grip * dt * Math.sign(s.speed || 1)
      lean.current = steer.current * Math.min(1, Math.abs(s.speed) / MAX_SPEED)

      s.position.x += Math.sin(s.heading) * s.speed * dt
      s.position.z += Math.cos(s.heading) * s.speed * dt
      // keep inside the world
      s.position.x = THREE.MathUtils.clamp(s.position.x, -110, 110)
      s.position.z = THREE.MathUtils.clamp(s.position.z, -80, 140)
      wheelSpin.current += (s.speed * dt) / 0.4

      // progress along the lap (0..1)
      const fraction = index / SAMPLES

      // checkpoints, in order
      if (s.nextCheckpoint < CHECKPOINT_FRACTIONS.length) {
        const target = CHECKPOINT_FRACTIONS[s.nextCheckpoint]
        if (fraction >= target && fraction < target + 0.12) {
          const i = s.nextCheckpoint
          s.nextCheckpoint++
          s.speed *= 0.3
          setPassed(s.nextCheckpoint)
          onCheckpoint(i)
        }
      } else if (s.lastFraction > 0.9 && fraction < 0.1) {
        // crossed the start/finish line after every checkpoint
        s.finished = true
        s.speed = 0
        onProgress(1, 0)
        onFinish()
      }
      s.lastFraction = fraction

      // collect data cubes
      const pickRadius = 2.1
      cubePositions.forEach((p, i) => {
        if (!collectedRef.current[i] && Math.hypot(p.x - s.position.x, p.z - s.position.z) < pickRadius) {
          const next = [...collectedRef.current]
          next[i] = true
          collectedRef.current = next
          setCollected(next)
          onCollect(next.filter(Boolean).length, CUBE_COUNT)
        }
      })

      const now = frame.clock.getElapsedTime()
      if (now - s.lastReport > 0.1) {
        s.lastReport = now
        const lapFraction = s.nextCheckpoint === 0 && fraction > 0.9 ? 0 : fraction
        onProgress(lapFraction, Math.round(Math.abs(s.speed) * 6))
      }
    } else {
      s.speed *= 0.9
    }

    // apply to kart
    if (kart.current) {
      kart.current.position.copy(s.position)
      kart.current.rotation.y = s.heading
    }

    // chase camera
    const back = 9 + Math.abs(s.speed) * 0.08
    camTarget.set(s.position.x - Math.sin(s.heading) * back, 4.2 + Math.abs(s.speed) * 0.03, s.position.z - Math.cos(s.heading) * back)
    camera.position.lerp(camTarget, 1 - Math.pow(0.002, dt))
    camLook.set(s.position.x + Math.sin(s.heading) * 4, 1.2, s.position.z + Math.cos(s.heading) * 4)
    camera.lookAt(camLook)
    camera.fov = THREE.MathUtils.lerp(camera.fov, 58 + Math.abs(s.speed) * 0.5, 0.08)
    camera.updateProjectionMatrix()
  })

  return (
    <>
      <color attach="background" args={["#8ed1fc"]} />
      <fog attach="fog" args={["#bfe6ff", 60, 190]} />
      <hemisphereLight args={["#e0f2fe", "#4d7c3a", 0.9]} />
      <directionalLight position={[40, 60, 20]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-40} shadow-camera-right={40} shadow-camera-top={40} shadow-camera-bottom={-40} />

      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 30]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#79c35a" roughness={1} />
      </mesh>
      <mesh geometry={track.road} receiveShadow>
        <meshStandardMaterial color="#3d4250" roughness={0.9} />
      </mesh>
      <mesh geometry={track.curbs} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.7} />
      </mesh>
      <mesh geometry={track.centre}>
        <meshStandardMaterial color="#f8f4ec" />
      </mesh>
      <StartLine track={track} />
      {CHECKPOINT_FRACTIONS.map((f, i) => (
        <Gate key={i} track={track} fraction={f} index={i} label={checkpointLabels[i] ?? ""} passed={passed > i} />
      ))}
      <Trees track={track} />
      <Clouds />
      <DataCubes track={track} collected={collected} />

      <group ref={kart}>
        <Kart steer={steer} wheelSpin={wheelSpin} lean={lean} />
      </group>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Public component with keyboard + touch controls                     */
/* ------------------------------------------------------------------ */

function TouchKey({
  keys,
  control,
  label,
  className,
  children,
}: {
  keys: React.RefObject<Set<string>>
  control: string
  label: string
  className: string
  children: React.ReactNode
}) {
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

const CONTROL_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d", "z", "q", "r"]

export default function KartRace(props: KartRaceProps) {
  const keys = useRef<Set<string>>(new Set())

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

  const pad = "flex h-14 w-14 select-none items-center justify-center rounded-2xl border border-white/30 bg-black/35 text-2xl font-bold text-white backdrop-blur active:bg-white/30"

  return (
    <div className="relative h-full w-full">
      <Canvas shadows camera={{ position: [0, 6, -10], fov: 60, near: 0.1, far: 400 }} dpr={[1, 1.75]}>
        <Game {...props} keys={keys} />
      </Canvas>

      {/* touch controls (shown on touch devices / small screens) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 flex items-end justify-between px-4 md:hidden">
        <div className="pointer-events-auto flex gap-3">
          <TouchKey keys={keys} control="ArrowLeft" label="Gauche" className={pad}>←</TouchKey>
          <TouchKey keys={keys} control="ArrowRight" label="Droite" className={pad}>→</TouchKey>
        </div>
        <div className="pointer-events-auto flex gap-3">
          <TouchKey keys={keys} control="ArrowDown" label="Frein" className={pad}>↓</TouchKey>
          <TouchKey keys={keys} control="ArrowUp" label="Accélérer" className={`${pad} bg-emerald-500/60`}>↑</TouchKey>
        </div>
      </div>
    </div>
  )
}
