"use client"

/* Race furniture: the start/finish arch with its start lights and finish tape,
   the checkpoint gates, the data cubes and the finish confetti. */

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { ROAD_W, SAMPLES, TRACK_DIRS, TRACK_POINTS } from "@/app/mario-kart/circuit"
import { canvasTexture, checkerTexture, rng, softDot } from "./textures"

const H = ROAD_W / 2
const yawAt = (i: number) => Math.atan2(TRACK_DIRS[i].x, TRACK_DIRS[i].z)

function bannerTexture(title: string, subtitle: string, color: string, checker = false) {
  return canvasTexture(1024, 200, (ctx) => {
    ctx.fillStyle = "#0b0a12"
    ctx.fillRect(0, 0, 1024, 200)
    if (checker) {
      for (let x = 0; x < 64; x++)
        for (let y = 0; y < 2; y++) {
          ctx.fillStyle = (x + y) % 2 ? "#f4f4f4" : "#15151a"
          ctx.fillRect(x * 16, y * 16, 16, 16)
          ctx.fillRect(x * 16, 168 + y * 16, 16, 16)
        }
    }
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.font = '900 86px "Arial Black", Impact, sans-serif'
    ctx.shadowColor = color
    ctx.shadowBlur = 26
    ctx.fillStyle = color
    ctx.fillText(title, 512, subtitle ? 86 : 100)
    ctx.shadowBlur = 0
    if (subtitle) {
      ctx.font = '700 34px Arial, sans-serif'
      ctx.fillStyle = "#ffffff"
      ctx.fillText(subtitle, 512, 150)
    }
  })
}

/* ------------------------------------------------------------------ */
/* Start / finish arch                                                 */
/* ------------------------------------------------------------------ */

export function FinishArch({ lights, go, armed, broken }: { lights: number; go: boolean; armed: boolean; broken: boolean }) {
  const p = TRACK_POINTS[0]
  const yaw = yawAt(0)
  const checker = useMemo(() => {
    const t = checkerTexture(3, 40)
    return t
  }, [])
  const ground = useMemo(() => checkerTexture(14, 2), [])
  const banner = useMemo(() => bannerTexture("FINISH · ARRIVÉE", "NEW YORK NIGHT RUN · 1 AV", "#ffd23f", true), [])
  const tape = useMemo(
    () =>
      canvasTexture(256, 16, (ctx) => {
        for (let k = 0; k < 16; k++) {
          ctx.fillStyle = k % 2 ? "#ffffff" : "#e0193f"
          ctx.fillRect(k * 16, 0, 16, 16)
        }
      }),
    [],
  )
  const left = useRef<THREE.Group>(null)
  const right = useRef<THREE.Group>(null)
  useFrame(({ clock }, dt) => {
    const t = clock.getElapsedTime()
    const flutter = Math.sin(t * 9) * 0.04
    if (left.current) {
      left.current.rotation.y = THREE.MathUtils.lerp(left.current.rotation.y, broken ? -1.7 : flutter, Math.min(1, dt * 5))
      left.current.rotation.z = THREE.MathUtils.lerp(left.current.rotation.z, broken ? -0.5 : 0, Math.min(1, dt * 3))
    }
    if (right.current) {
      right.current.rotation.y = THREE.MathUtils.lerp(right.current.rotation.y, broken ? 1.7 : -flutter, Math.min(1, dt * 5))
      right.current.rotation.z = THREE.MathUtils.lerp(right.current.rotation.z, broken ? 0.5 : 0, Math.min(1, dt * 3))
    }
  })
  const W = H + 1.4
  return (
    <group position={[p.x, 0, p.z]} rotation={[0, yaw, 0]}>
      {/* the line itself, square to the road */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0]}>
        <planeGeometry args={[ROAD_W, 2.2]} />
        <meshBasicMaterial map={ground} />
      </mesh>
      {[-W, W].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 6.2, 0]}>
            <boxGeometry args={[1.6, 12.4, 1.6]} />
            <meshBasicMaterial color="#14121d" />
          </mesh>
          <mesh position={[x > 0 ? -0.81 : 0.81, 6.2, 0]} rotation={[0, x > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
            <planeGeometry args={[0.9, 12]} />
            <meshBasicMaterial map={checker} />
          </mesh>
          {[-0.82, 0.82].map((z) => (
            <mesh key={z} position={[0, 6.2, z]}>
              <boxGeometry args={[0.5, 12.4, 0.06]} />
              <meshBasicMaterial color="#ff2fb4" toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
      <group position={[0, 12.4, 0]}>
        <mesh>
          <boxGeometry args={[W * 2 + 1.6, 3.4, 1.2]} />
          <meshBasicMaterial color="#0b0a12" />
        </mesh>
        {[0.61, -0.61].map((z) => (
          <mesh key={z} position={[0, 0, z]} rotation={[0, z > 0 ? 0 : Math.PI, 0]}>
            <planeGeometry args={[W * 2 + 1.4, 3.2]} />
            <meshBasicMaterial map={banner} toneMapped={false} />
          </mesh>
        ))}
        {/* five start lights, facing the grid */}
        {[0, 1, 2, 3, 4].map((k) => (
          <mesh key={k} position={[(k - 2) * 1.5, -2.4, -0.4]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.5, 0.5, 0.3, 16]} />
            <meshBasicMaterial color={go ? "#3dff8c" : k < lights ? "#ff2a3a" : "#2a2230"} toneMapped={false} />
          </mesh>
        ))}
        <mesh position={[0, -2.4, -0.2]}>
          <boxGeometry args={[8, 1.4, 0.3]} />
          <meshBasicMaterial color="#0b0a12" />
        </mesh>
      </group>
      {/* finish tape, only for the last stretch */}
      {armed && (
        <>
          <group ref={left} position={[-H - 0.4, 1.15, 0]}>
            <mesh position={[H / 2 + 0.2, 0, 0]}>
              <boxGeometry args={[H + 0.4, 0.22, 0.03]} />
              <meshBasicMaterial map={tape} />
            </mesh>
          </group>
          <group ref={right} position={[H + 0.4, 1.15, 0]}>
            <mesh position={[-H / 2 - 0.2, 0, 0]}>
              <boxGeometry args={[H + 0.4, 0.22, 0.03]} />
              <meshBasicMaterial map={tape} />
            </mesh>
          </group>
        </>
      )}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Checkpoint gates: neon arch + light beams + chevrons on the road    */
/* ------------------------------------------------------------------ */

export const GATE_COLORS = ["#ff3b6b", "#ffd23f", "#3dffa8"]

export function Gate({ index, sample, label, place, passed, next }: { index: number; sample: number; label: string; place: string; passed: boolean; next: boolean }) {
  const p = TRACK_POINTS[sample]
  const yaw = yawAt(sample)
  const color = passed ? "#6b6f7d" : GATE_COLORS[index % GATE_COLORS.length]
  const banner = useMemo(() => bannerTexture(`${index + 1} · ${label.toUpperCase()}`, place.toUpperCase(), color), [index, label, place, color])
  const chevron = useMemo(
    () =>
      canvasTexture(128, 128, (ctx) => {
        ctx.strokeStyle = "#ffffff"
        ctx.lineWidth = 22
        ctx.lineCap = "round"
        ctx.lineJoin = "round"
        ctx.beginPath()
        ctx.moveTo(20, 100)
        ctx.lineTo(64, 40)
        ctx.lineTo(108, 100)
        ctx.stroke()
      }),
    [],
  )
  const gem = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (gem.current) {
      gem.current.rotation.y = clock.getElapsedTime() * 1.5
      gem.current.position.y = 15.6 + Math.sin(clock.getElapsedTime() * 2) * 0.4
    }
  })
  const W = H + 1
  return (
    <group position={[p.x, 0, p.z]} rotation={[0, yaw, 0]}>
      {[-W, W].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 6, 0]}>
            <boxGeometry args={[0.9, 12, 0.9]} />
            <meshBasicMaterial color="#14121d" />
          </mesh>
          <mesh position={[x > 0 ? -0.47 : 0.47, 6, 0]}>
            <boxGeometry args={[0.08, 11.6, 0.5]} />
            <meshBasicMaterial color={color} toneMapped={false} />
          </mesh>
          {!passed && (
            <mesh position={[0, 110, 0]}>
              <cylinderGeometry args={[0.7, 0.9, 200, 12, 1, true]} />
              <meshBasicMaterial color={color} transparent opacity={next ? 0.32 : 0.16} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
          )}
        </group>
      ))}
      <group position={[0, 12, 0]}>
        <mesh>
          <boxGeometry args={[W * 2 + 1, 3, 0.8]} />
          <meshBasicMaterial color="#0b0a12" />
        </mesh>
        {[0.41, -0.41].map((z) => (
          <mesh key={z} position={[0, 0, z]} rotation={[0, z > 0 ? 0 : Math.PI, 0]}>
            <planeGeometry args={[W * 2 + 0.8, 2.8]} />
            <meshBasicMaterial map={banner} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {!passed && (
        <mesh ref={gem} position={[0, 15.6, 0]}>
          <octahedronGeometry args={[1.3]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      )}
      {!passed &&
        [8, 16, 24].map((d) => (
          <mesh key={d} rotation={[-Math.PI / 2, 0, Math.PI]} position={[0, 0.05, -d]}>
            <planeGeometry args={[5, 5]} />
            <meshBasicMaterial map={chevron} color={color} transparent opacity={0.75} depthWrite={false} toneMapped={false} />
          </mesh>
        ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Data cubes ("records" to scrape)                                    */
/* ------------------------------------------------------------------ */

export const CUBE_COUNT = 24

export function cubePositions() {
  const r = rng(300)
  return Array.from({ length: CUBE_COUNT }, (_, k) => {
    const i = Math.floor(((k + 0.6) / CUBE_COUNT) * SAMPLES)
    const d = TRACK_DIRS[i]
    const off = (r() - 0.5) * (ROAD_W - 5)
    return new THREE.Vector3(TRACK_POINTS[i].x - d.z * off, 1.3, TRACK_POINTS[i].z + d.x * off)
  })
}

export function DataCubes({ collected }: { collected: boolean[] }) {
  const refs = useRef<(THREE.Group | null)[]>([])
  const cubes = useMemo(() => cubePositions(), [])
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    refs.current.forEach((g, k) => {
      if (!g) return
      g.rotation.y = t * 1.6 + k
      g.position.y = 1.3 + Math.sin(t * 2.4 + k) * 0.25
    })
  })
  return (
    <group>
      {cubes.map((p, k) =>
        collected[k] ? null : (
          <group
            key={k}
            position={p}
            ref={(el) => {
              refs.current[k] = el
            }}
          >
            <mesh>
              <boxGeometry args={[0.9, 0.9, 0.9]} />
              <meshBasicMaterial color="#22d3ee" transparent opacity={0.85} toneMapped={false} />
            </mesh>
            <mesh>
              <boxGeometry args={[1.05, 1.05, 1.05]} />
              <meshBasicMaterial color="#e0fbff" wireframe toneMapped={false} />
            </mesh>
          </group>
        ),
      )}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Confetti burst at the finish                                        */
/* ------------------------------------------------------------------ */

export function Confetti({ active }: { active: boolean }) {
  const COUNT = 420
  const seedData = useMemo(() => {
    const r = rng(11)
    return Array.from({ length: COUNT }, () => ({ vx: (r() - 0.5) * 16, vy: 8 + r() * 12, vz: (r() - 0.5) * 16 }))
  }, [])
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const palette = ["#ff3b6b", "#ffd23f", "#3dffa8", "#38e1ff", "#ffffff", "#ff2fb4"].map((c) => new THREE.Color(c))
    const col: number[] = []
    for (let i = 0; i < COUNT; i++) {
      const c = palette[i % palette.length]
      col.push(c.r, c.g, c.b)
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(COUNT * 3), 3))
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3))
    return g
  }, [])
  const points = useRef<THREE.Points>(null)
  const time = useRef(0)
  const dot = useMemo(() => softDot(), [])
  useFrame((_, dt) => {
    const pts = points.current
    if (!pts) return
    pts.visible = active
    if (!active) {
      time.current = 0
      return
    }
    time.current += dt
    const t = time.current
    const attr = pts.geometry.attributes.position as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    seedData.forEach((s, i) => {
      arr[i * 3] = s.vx * t
      arr[i * 3 + 1] = Math.max(0.1, 3 + s.vy * t - 9 * t * t)
      arr[i * 3 + 2] = s.vz * t
    })
    attr.needsUpdate = true
  })
  const p = TRACK_POINTS[0]
  return (
    <points ref={points} geometry={geometry} position={[p.x, 0, p.z]} frustumCulled={false} visible={false}>
      <pointsMaterial map={dot} size={0.6} vertexColors transparent depthWrite={false} />
    </points>
  )
}
