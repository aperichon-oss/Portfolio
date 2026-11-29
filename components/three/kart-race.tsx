"use client"

import { memo, useEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { Kart } from "./kart-model"
import { RECORDS_SOURCE, WORLD_RECORDS, recordStats } from "@/app/mario-kart/records"

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

const ROAD_W = 14
const SIDEWALK = 3
const SAMPLES = 640
const MAX_SPEED = 30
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

// A Manhattan-style loop: two long avenues, cross streets and a Broadway diagonal.
const CONTROL_POINTS: [number, number][] = [
  [0, 0], [50, 0], [100, 0], [130, 10], [142, 40], [142, 80], [130, 106], [100, 116], [60, 116], [30, 100], [10, 78], [-10, 52], [-20, 28], [-12, 8],
]

const NATION_CODE: Record<string, string> = { USA: "USA", Japan: "JPN", France: "FRA", Spain: "ESP", Australia: "AUS", Netherlands: "NED", Norway: "NOR" }
const code = (nation: string) => NATION_CODE[nation] ?? nation.slice(0, 3).toUpperCase()

function seeded(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

/* ------------------------------------------------------------------ */
/* Track                                                               */
/* ------------------------------------------------------------------ */

function ribbon(points: THREE.Vector3[], sides: THREE.Vector3[], from: number, to: number, y: number) {
  const pos: number[] = []
  const idx: number[] = []
  const uv: number[] = []
  let dist = 0
  for (let i = 0; i <= SAMPLES; i++) {
    const p = points[i % SAMPLES]
    const s = sides[i % SAMPLES]
    if (i > 0) dist += points[i % SAMPLES].distanceTo(points[i - 1])
    const a = p.clone().addScaledVector(s, from)
    const b = p.clone().addScaledVector(s, to)
    pos.push(a.x, y, a.z, b.x, y, b.z)
    uv.push(0, dist / 4, 1, dist / 4)
    if (i < SAMPLES) {
      const k = i * 2
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function dashed(points: THREE.Vector3[], sides: THREE.Vector3[], offset: number, width: number, y: number, every = 6, on = 3) {
  const pos: number[] = []
  const idx: number[] = []
  for (let i = 0; i < SAMPLES; i++) {
    if (i % every >= on) continue
    const p = points[i]
    const q = points[(i + 1) % SAMPLES]
    const s = sides[i]
    const k = pos.length / 3
    ;[p, q].forEach((pt) => {
      const a = pt.clone().addScaledVector(s, offset - width / 2)
      const b = pt.clone().addScaledVector(s, offset + width / 2)
      pos.push(a.x, y, a.z, b.x, y, b.z)
    })
    idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function useTrack() {
  return useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal")
    const points = curve.getSpacedPoints(SAMPLES)
    const tangents = points.map((_, i) => curve.getTangentAt(i / SAMPLES).normalize())
    const up = new THREE.Vector3(0, 1, 0)
    const sides = tangents.map((t) => new THREE.Vector3().crossVectors(up, t).normalize())
    const half = ROAD_W / 2
    return {
      points,
      tangents,
      sides,
      road: ribbon(points, sides, -half, half, 0.02),
      sidewalkL: ribbon(points, sides, half, half + SIDEWALK, 0.18),
      sidewalkR: ribbon(points, sides, -half - SIDEWALK, -half, 0.18),
      curbL: ribbon(points, sides, half, half + 0.25, 0.2),
      curbR: ribbon(points, sides, -half - 0.25, -half, 0.2),
      yellow1: dashed(points, sides, 0.18, 0.14, 0.04, 1, 1),
      yellow2: dashed(points, sides, -0.18, 0.14, 0.04, 1, 1),
      laneL: dashed(points, sides, half / 2, 0.16, 0.04),
      laneR: dashed(points, sides, -half / 2, 0.16, 0.04),
    }
  }, [])
}

type Track = ReturnType<typeof useTrack>

function nearestSample(track: Track, position: THREE.Vector3, hint: number) {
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
  return best
}

function minDistanceToTrack(track: Track, x: number, z: number) {
  let min = Infinity
  for (let i = 0; i < SAMPLES; i += 3) {
    const p = track.points[i]
    min = Math.min(min, (p.x - x) ** 2 + (p.z - z) ** 2)
  }
  return Math.sqrt(min)
}

/* ------------------------------------------------------------------ */
/* Textures                                                            */
/* ------------------------------------------------------------------ */

function makeCanvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat = false) {
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext("2d")!)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

const FACADES = [
  { base: "#1c2433", lit: ["#ffe7a3", "#fff4d6", "#bfe3ff"] }, // dark glass
  { base: "#4a2a22", lit: ["#ffd27a", "#ffe7a3"] }, // brick
  { base: "#4a4a52", lit: ["#fff4d6", "#ffe7a3"] }, // stone
  { base: "#16323a", lit: ["#bff7ff", "#e8fbff"] }, // teal glass
]

/** A facade tile (4 x 5 windows, about 8 m wide); repeated over each building via UVs. */
function facadeTexture(variant: number) {
  const f = FACADES[variant]
  return makeCanvasTexture(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = f.base
      ctx.fillRect(0, 0, 256, 256)
      // subtle vertical piers and floor slabs
      ctx.fillStyle = "rgba(255,255,255,0.04)"
      for (let c = 0; c < 4; c++) ctx.fillRect(c * 64, 0, 6, 256)
      ctx.fillStyle = "rgba(0,0,0,0.25)"
      for (let r = 0; r < 5; r++) ctx.fillRect(0, r * 51 + 46, 256, 5)
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 5; r++) {
          const n = seeded(variant * 100 + c * 7 + r * 13)
          const x = c * 64 + 14
          const y = r * 51 + 10
          ctx.fillStyle = n > 0.42 ? f.lit[Math.floor(n * 10) % f.lit.length] : n > 0.2 ? "#1b2230" : "#0b0f16"
          ctx.globalAlpha = n > 0.42 ? 0.75 + n * 0.25 : 1
          ctx.fillRect(x, y, 40, 32)
          ctx.globalAlpha = 1
        }
      }
    },
    true,
  )
}

/* ------------------------------------------------------------------ */
/* City                                                                */
/* ------------------------------------------------------------------ */

type Building = { x: number; z: number; w: number; d: number; h: number; angle: number; variant: number; tower: boolean }

function useBuildings(track: Track) {
  return useMemo(() => {
    const list: Building[] = []
    const clearance = ROAD_W / 2 + SIDEWALK + 0.6
    const tryAdd = (b: Building) => {
      // keep the whole footprint off the road (check its corners and centre)
      const c = Math.cos(b.angle)
      const s = Math.sin(b.angle)
      const corners = [[0, 0], [b.w / 2, b.d / 2], [-b.w / 2, b.d / 2], [b.w / 2, -b.d / 2], [-b.w / 2, -b.d / 2]]
      for (const [lx, lz] of corners) {
        const x = b.x + lx * c + lz * s
        const z = b.z - lx * s + lz * c
        if (minDistanceToTrack(track, x, z) < clearance) return
      }
      if (list.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < (o.w + b.w) * 0.45)) return
      list.push(b)
    }
    let k = 0
    for (let i = 0; i < SAMPLES; i += 9) {
      const p = track.points[i]
      const t = track.tangents[i]
      const side = track.sides[i]
      const angle = Math.atan2(t.x, t.z)
      for (const dir of [1, -1]) {
        for (const row of [0, 1]) {
          const w = 9 + seeded(k * 3 + 1) * 6
          const d = 9 + seeded(k * 3 + 2) * 6
          const h = row === 0 ? 14 + seeded(k * 3 + 3) * 34 : 28 + seeded(k * 3 + 4) * 55
          const dist = ROAD_W / 2 + SIDEWALK + 1 + d / 2 + row * 17
          tryAdd({
            x: p.x + side.x * dist * dir,
            z: p.z + side.z * dist * dir,
            w,
            d,
            h,
            angle,
            variant: Math.floor(seeded(k * 7) * FACADES.length),
            tower: seeded(k * 11) > 0.72,
          })
          k++
        }
      }
    }
    return list
  }, [track])
}

function Buildings({ track }: { track: Track }) {
  const buildings = useBuildings(track)
  const materials = useMemo(
    () =>
      FACADES.map((_, v) => {
        const tex = facadeTexture(v)
        return new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.55, roughness: 0.7, metalness: 0.15 })
      }),
    [],
  )
  const geometries = useMemo(
    () =>
      buildings.map((b) => {
        const g = new THREE.BoxGeometry(b.w, b.h, b.d)
        // scale UVs so windows keep the same size on every building (1 tile = 8 m)
        const uv = g.attributes.uv as THREE.BufferAttribute
        const normal = g.attributes.normal as THREE.BufferAttribute
        for (let i = 0; i < uv.count; i++) {
          const nx = Math.abs(normal.getX(i))
          const ny = Math.abs(normal.getY(i))
          const sx = ny > 0.5 ? 0 : nx > 0.5 ? b.d / 8 : b.w / 8
          const sy = ny > 0.5 ? 0 : b.h / 8
          uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy)
        }
        return g
      }),
    [buildings],
  )
  return (
    <group>
      {buildings.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]} rotation={[0, b.angle, 0]}>
          <mesh position={[0, b.h / 2, 0]} geometry={geometries[i]} material={materials[b.variant]} />
          {/* roof cap */}
          <mesh position={[0, b.h + 0.4, 0]}>
            <boxGeometry args={[b.w + 0.4, 0.8, b.d + 0.4]} />
            <meshStandardMaterial color="#2a2c33" roughness={0.9} />
          </mesh>
          {/* classic NYC water tower */}
          {b.tower && b.h < 45 && (
            <group position={[b.w * 0.2, b.h + 0.8, -b.d * 0.15]}>
              {[-0.9, 0.9].map((x) =>
                [-0.9, 0.9].map((z) => (
                  <mesh key={`${x}${z}`} position={[x, 1.2, z]}>
                    <cylinderGeometry args={[0.08, 0.08, 2.4, 6]} />
                    <meshStandardMaterial color="#3b2f26" />
                  </mesh>
                )),
              )}
              <mesh position={[0, 3.6, 0]}>
                <cylinderGeometry args={[1.4, 1.4, 2.6, 16]} />
                <meshStandardMaterial color="#6b4a33" roughness={0.9} />
              </mesh>
              <mesh position={[0, 5.4, 0]}>
                <coneGeometry args={[1.55, 1.1, 16]} />
                <meshStandardMaterial color="#3b2f26" />
              </mesh>
            </group>
          )}
          {/* antenna on the tallest towers */}
          {b.h > 70 && (
            <mesh position={[0, b.h + 6, 0]}>
              <cylinderGeometry args={[0.15, 0.3, 12, 8]} />
              <meshStandardMaterial color="#b9bcc4" metalness={0.6} roughness={0.3} emissive="#ff3b3b" emissiveIntensity={0.2} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  )
}

function StreetFurniture({ track }: { track: Track }) {
  const lamps = useMemo(() => {
    const list: { x: number; z: number; angle: number }[] = []
    for (let i = 0; i < SAMPLES; i += 16) {
      for (const dir of [1, -1]) {
        const p = track.points[i]
        const s = track.sides[i]
        const d = ROAD_W / 2 + 0.9
        list.push({ x: p.x + s.x * d * dir, z: p.z + s.z * d * dir, angle: Math.atan2(-s.x * dir, -s.z * dir) })
      }
    }
    return list
  }, [track])

  const taxis = useMemo(() => {
    const list: { x: number; z: number; angle: number; color: string }[] = []
    for (let i = 7; i < SAMPLES; i += 37) {
      const p = track.points[i]
      const s = track.sides[i]
      const t = track.tangents[i]
      const dir = i % 2 ? 1 : -1
      const d = ROAD_W / 2 - 1.4
      list.push({ x: p.x + s.x * d * dir, z: p.z + s.z * d * dir, angle: Math.atan2(t.x, t.z), color: i % 3 ? "#f7c600" : "#e8e8ea" })
    }
    return list
  }, [track])

  const crosswalks = useMemo(() => [40, 150, 300, 420, 560].map((i) => ({ p: track.points[i], angle: Math.atan2(track.tangents[i].x, track.tangents[i].z) })), [track])

  return (
    <group>
      {lamps.map((l, i) => (
        <group key={i} position={[l.x, 0.18, l.z]} rotation={[0, l.angle, 0]}>
          <mesh position={[0, 3, 0]}>
            <cylinderGeometry args={[0.09, 0.13, 6, 8]} />
            <meshStandardMaterial color="#2f3a33" metalness={0.5} roughness={0.5} />
          </mesh>
          <mesh position={[0, 5.9, 0.8]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 1.6, 6]} />
            <meshStandardMaterial color="#2f3a33" />
          </mesh>
          <mesh position={[0, 5.75, 1.5]}>
            <sphereGeometry args={[0.28, 12, 12]} />
            <meshBasicMaterial color="#ffe3a6" toneMapped={false} />
          </mesh>
        </group>
      ))}
      {taxis.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]} rotation={[0, t.angle, 0]}>
          <mesh position={[0, 0.75, 0]}>
            <boxGeometry args={[1.9, 0.8, 4.4]} />
            <meshStandardMaterial color={t.color} roughness={0.4} metalness={0.3} />
          </mesh>
          <mesh position={[0, 1.4, -0.2]}>
            <boxGeometry args={[1.7, 0.6, 2.2]} />
            <meshStandardMaterial color="#1b2330" roughness={0.1} metalness={0.6} />
          </mesh>
          {[-0.75, 0.75].map((x) =>
            [-1.4, 1.4].map((z) => (
              <mesh key={`${x}${z}`} position={[x, 0.4, z]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.38, 0.38, 0.3, 12]} />
                <meshStandardMaterial color="#111" />
              </mesh>
            )),
          )}
          <mesh position={[0, 0.85, -2.21]}>
            <planeGeometry args={[1.6, 0.25]} />
            <meshBasicMaterial color="#ff2a2a" toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      {crosswalks.map((c, i) => (
        <group key={i} position={[c.p.x, 0.05, c.p.z]} rotation={[0, c.angle, 0]}>
          {Array.from({ length: 8 }, (_, k) => (
            <mesh key={k} position={[-ROAD_W / 2 + 1 + k * 1.7, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.8, 3]} />
              <meshStandardMaterial color="#e9e9ea" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Giant LED screens with the real world records                       */
/* ------------------------------------------------------------------ */

type ScreenKind = "record" | "title" | "players" | "nations" | "newyork" | "project"

function drawScreen(ctx: CanvasRenderingContext2D, w: number, h: number, kind: ScreenKind, tick: number, seed: number) {
  const stats = recordStats()
  const palettes = [
    ["#0a0f2c", "#ff2fb4", "#38e1ff"],
    ["#140a24", "#ffcf33", "#ff5a5a"],
    ["#06201b", "#3dffa8", "#c6ff3d"],
    ["#1a0710", "#ff5a36", "#ffd23f"],
  ]
  const [bg, a, b] = palettes[(seed + tick) % palettes.length]
  const grad = ctx.createLinearGradient(0, 0, w, h)
  grad.addColorStop(0, bg)
  grad.addColorStop(1, "#000")
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
  // LED pixel grid
  ctx.fillStyle = "rgba(0,0,0,0.25)"
  for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h)
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1)
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  const big = (text: string, y: number, size: number, color: string) => {
    ctx.font = `900 ${size}px "Arial Black", Impact, sans-serif`
    ctx.shadowColor = color
    ctx.shadowBlur = size * 0.35
    ctx.fillStyle = color
    ctx.fillText(text, w / 2, y)
    ctx.shadowBlur = 0
  }
  const small = (text: string, y: number, size: number, color = "#ffffff") => {
    ctx.font = `700 ${size}px Arial, sans-serif`
    ctx.fillStyle = color
    ctx.fillText(text, w / 2, y)
  }

  if (kind === "record") {
    const r = WORLD_RECORDS[(seed * 7 + tick) % WORLD_RECORDS.length]
    small("WORLD RECORD · 150cc", h * 0.14, h * 0.08, b)
    big(r.track.toUpperCase(), h * 0.34, Math.min(h * 0.13, (w * 1.6) / r.track.length), "#ffffff")
    big(r.time, h * 0.58, h * 0.22, a)
    small(`${r.player}  ·  ${code(r.nation)}  ·  ${r.date}`, h * 0.83, h * 0.08, "#ffffff")
  } else if (kind === "title") {
    small("MARIO KART 8 DELUXE", h * 0.2, h * 0.1, b)
    big("WORLD RECORDS", h * 0.45, h * 0.2, a)
    small(`${stats.total} circuits · ${RECORDS_SOURCE.cc} · source ${RECORDS_SOURCE.site} (${RECORDS_SOURCE.date})`, h * 0.75, h * 0.065)
  } else if (kind === "players") {
    small("MOST WORLD RECORDS", h * 0.15, h * 0.09, b)
    stats.topPlayers.forEach(([name, n], i) => {
      ctx.font = `800 ${h * 0.11}px Arial, sans-serif`
      ctx.fillStyle = i === 0 ? a : "#ffffff"
      ctx.textAlign = "left"
      ctx.fillText(`${i + 1}. ${name}`, w * 0.12, h * (0.36 + i * 0.16))
      ctx.textAlign = "right"
      ctx.fillText(`${n}`, w * 0.88, h * (0.36 + i * 0.16))
      ctx.textAlign = "center"
    })
  } else if (kind === "nations") {
    small("RECORDS BY COUNTRY", h * 0.15, h * 0.09, b)
    const max = stats.topNations[0]?.[1] ?? 1
    stats.topNations.forEach(([nation, n], i) => {
      const y = h * (0.32 + i * 0.16)
      ctx.fillStyle = i === 0 ? a : b
      ctx.fillRect(w * 0.3, y - h * 0.05, (w * 0.5 * n) / max, h * 0.1)
      ctx.font = `800 ${h * 0.09}px Arial, sans-serif`
      ctx.fillStyle = "#fff"
      ctx.textAlign = "right"
      ctx.fillText(code(nation), w * 0.26, y)
      ctx.textAlign = "left"
      ctx.fillText(String(n), w * 0.3 + (w * 0.5 * n) / max + 10, y)
      ctx.textAlign = "center"
    })
  } else if (kind === "newyork") {
    const ny = WORLD_RECORDS.find((r) => r.track.includes("New York"))
    small("TOUR NEW YORK MINUTE", h * 0.18, h * 0.1, b)
    big(ny?.time ?? "", h * 0.48, h * 0.26, a)
    small(ny ? `${ny.player} · ${code(ny.nation)} · ${ny.date}` : "", h * 0.78, h * 0.09)
  } else {
    small(tick % 2 ? "WEB SCRAPING" : "DATA PROJECT", h * 0.2, h * 0.1, b)
    big("Python · BeautifulSoup", h * 0.46, h * 0.12, a)
    small("extraction → nettoyage → CSV → analyse", h * 0.72, h * 0.08)
  }
}

function LedScreen({ kind, seed, position, rotation, size }: { kind: ScreenKind; seed: number; position: [number, number, number]; rotation: number; size: [number, number] }) {
  const canvas = useMemo(() => {
    const c = document.createElement("canvas")
    c.width = 512
    c.height = Math.round((512 * size[1]) / size[0])
    return c
  }, [size])
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [canvas])
  const tick = useRef(-1)
  const elapsed = useRef(seed * 0.7)
  const material = useRef<THREE.MeshBasicMaterial>(null)

  useFrame((_, delta) => {
    elapsed.current += delta
    const next = Math.floor(elapsed.current / 3.5)
    if (next !== tick.current) {
      tick.current = next
      const map = material.current?.map
      const source = map?.image as HTMLCanvasElement | undefined
      if (map && source) {
        drawScreen(source.getContext("2d")!, source.width, source.height, kind, next, seed)
        map.needsUpdate = true
      }
    }
  })

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0, -0.15]}>
        <boxGeometry args={[size[0] + 0.5, size[1] + 0.5, 0.3]} />
        <meshStandardMaterial color="#111216" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh>
        <planeGeometry args={size} />
        <meshBasicMaterial ref={material} map={texture} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Screens({ track }: { track: Track }) {
  const screens = useMemo(() => {
    const kinds: ScreenKind[] = ["title", "record", "newyork", "record", "players", "record", "nations", "record", "project", "record", "record", "title"]
    // a "Times Square" cluster around the middle of the lap, plus a few along the avenues
    const spots = [70, 110, 260, 290, 320, 345, 370, 395, 470, 520, 590, 20]
    return spots.map((i, k) => {
      const dir = k % 2 ? 1 : -1
      const p = track.points[i]
      const s = track.sides[i]
      const d = ROAD_W / 2 + SIDEWALK + 0.75
      const big = k === 0 || k === 2 || k === 4
      const size: [number, number] = big ? [16, 9] : k % 3 === 0 ? [7, 11] : [11, 6.5]
      return {
        kind: kinds[k],
        seed: k,
        position: [p.x + s.x * d * dir, 5 + size[1] / 2 + (k % 3) * 3, p.z + s.z * d * dir] as [number, number, number],
        rotation: Math.atan2(-s.x * dir, -s.z * dir),
        size,
      }
    })
  }, [track])
  return (
    <group>
      {screens.map((s, i) => (
        <LedScreen key={i} {...s} />
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Gates, start line, collectibles                                     */
/* ------------------------------------------------------------------ */

function GateBanner({ label, index, passed }: { label: string; index: number; passed: boolean }) {
  const texture = useMemo(
    () =>
      makeCanvasTexture(1024, 160, (ctx) => {
        ctx.fillStyle = "#07070c"
        ctx.fillRect(0, 0, 1024, 160)
        ctx.font = '900 92px "Arial Black", Impact, sans-serif'
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        const color = passed ? "#7d828c" : ["#ff3b6b", "#ffd23f", "#3dffa8"][index % 3]
        ctx.shadowColor = color
        ctx.shadowBlur = 30
        ctx.fillStyle = color
        ctx.fillText(`${index + 1} · ${label.toUpperCase()}`, 512, 84)
      }),
    [label, index, passed],
  )
  return (
    <mesh position={[0, 0, 0.36]}>
      <planeGeometry args={[ROAD_W + 2, (ROAD_W + 2) * (160 / 1024)]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  )
}

function Gate({ track, fraction, label, index, passed }: { track: Track; fraction: number; label: string; index: number; passed: boolean }) {
  const i = Math.floor(fraction * SAMPLES)
  const p = track.points[i]
  const angle = Math.atan2(track.tangents[i].x, track.tangents[i].z) + Math.PI
  const half = ROAD_W / 2 + 1
  return (
    <group position={[p.x, 0, p.z]} rotation={[0, angle, 0]}>
      {[-half, half].map((x) => (
        <mesh key={x} position={[x, 4, 0]}>
          <boxGeometry args={[0.6, 8, 0.6]} />
          <meshStandardMaterial color="#202228" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      <group position={[0, 8.2, 0]}>
        <mesh>
          <boxGeometry args={[half * 2 + 1, 2.4, 0.6]} />
          <meshStandardMaterial color="#15161b" metalness={0.5} roughness={0.4} />
        </mesh>
        <GateBanner label={label} index={index} passed={passed} />
        <group rotation={[0, Math.PI, 0]}>
          <GateBanner label={label} index={index} passed={passed} />
        </group>
      </group>
    </group>
  )
}

function StartLine({ track }: { track: Track }) {
  const texture = useMemo(() => {
    const t = makeCanvasTexture(112, 16, (ctx) => {
      for (let x = 0; x < 28; x++)
        for (let y = 0; y < 4; y++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? "#111" : "#f2f2f2"
          ctx.fillRect(x * 4, y * 4, 4, 4)
        }
    })
    t.magFilter = THREE.NearestFilter
    return t
  }, [])
  const p = track.points[0]
  const angle = Math.atan2(track.tangents[0].x, track.tangents[0].z)
  return (
    <mesh position={[p.x, 0.05, p.z]} rotation={[-Math.PI / 2, 0, angle + Math.PI / 2]}>
      <planeGeometry args={[ROAD_W, 2]} />
      <meshStandardMaterial map={texture} />
    </mesh>
  )
}

function getCubePositions(track: Track) {
  return Array.from({ length: CUBE_COUNT }, (_, k) => {
    const i = Math.floor(((k + 0.5) / CUBE_COUNT) * SAMPLES)
    const offset = (seeded(k + 300) - 0.5) * (ROAD_W - 4)
    return track.points[i].clone().addScaledVector(track.sides[i], offset)
  })
}

function DataCubes({ track, collected }: { track: Track; collected: boolean[] }) {
  const refs = useRef<(THREE.Group | null)[]>([])
  const cubes = useMemo(() => getCubePositions(track).map((p) => p.setY(1.3)), [track])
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
/* Game loop (with driving assistance)                                 */
/* ------------------------------------------------------------------ */

function angleDiff(a: number, b: number) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b))
}

function Game({ paused, checkpointLabels, onProgress, onCollect, onCheckpoint, onFinish, keys, assist }: KartRaceProps & { keys: React.RefObject<Set<string>>; assist: boolean }) {
  const track = useTrack()
  const kart = useRef<THREE.Group>(null)
  const steer = useRef(0)
  const lean = useRef(0)
  const wheelSpin = useRef(0)
  const state = useRef({
    position: track.points[3].clone(),
    heading: Math.atan2(track.tangents[3].x, track.tangents[3].z),
    speed: 0,
    sample: 3,
    lastFraction: 3 / SAMPLES,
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

      const index = nearestSample(track, s.position, s.sample)
      s.sample = index
      const centre = track.points[index]
      const sideVec = track.sides[index]
      const lateral = (s.position.x - centre.x) * sideVec.x + (s.position.z - centre.z) * sideVec.z

      // speed
      if (throttle) s.speed += 18 * dt
      if (brake) s.speed -= (s.speed > 0 ? 30 : 10) * dt
      if (!throttle && !brake) s.speed *= 1 - 0.9 * dt
      s.speed = THREE.MathUtils.clamp(s.speed, -8, MAX_SPEED)

      // steering: user input + assistance that follows the road ahead
      const steerInput = left - right
      steer.current = THREE.MathUtils.lerp(steer.current, steerInput, 8 * dt)
      const grip = Math.min(1, Math.abs(s.speed) / 6)
      const speedFactor = 1 - Math.min(0.45, Math.abs(s.speed) / MAX_SPEED / 2)
      s.heading += steer.current * 1.6 * speedFactor * grip * dt * Math.sign(s.speed || 1)
      if (assist && s.speed > 0.5) {
        const ahead = track.tangents[(index + 14) % SAMPLES]
        let desired = Math.atan2(ahead.x, ahead.z)
        desired += THREE.MathUtils.clamp(-lateral * 0.05, -0.35, 0.35) // drift back towards the middle
        const gain = steerInput ? 0.9 : 2.6
        s.heading += angleDiff(desired, s.heading) * gain * dt
      }
      lean.current = steer.current * Math.min(1, Math.abs(s.speed) / MAX_SPEED)

      s.position.x += Math.sin(s.heading) * s.speed * dt
      s.position.z += Math.cos(s.heading) * s.speed * dt

      // the road is lined by sidewalks and buildings: bump softly off the curb
      const limit = ROAD_W / 2 - 2.9 // parked cars line the curb
      const lat2 = (s.position.x - centre.x) * sideVec.x + (s.position.z - centre.z) * sideVec.z
      if (Math.abs(lat2) > limit) {
        const push = Math.abs(lat2) - limit
        s.position.x -= sideVec.x * Math.sign(lat2) * push
        s.position.z -= sideVec.z * Math.sign(lat2) * push
        s.speed *= 1 - 1.5 * dt
        const t = track.tangents[index]
        s.heading += angleDiff(Math.atan2(t.x, t.z), s.heading) * 4 * dt
      }
      wheelSpin.current += (s.speed * dt) / 0.4

      const fraction = index / SAMPLES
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
        s.finished = true
        s.speed = 0
        onProgress(1, 0)
        onFinish()
      }
      s.lastFraction = fraction

      cubePositions.forEach((p, i) => {
        if (!collectedRef.current[i] && Math.hypot(p.x - s.position.x, p.z - s.position.z) < 2.3) {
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
        onProgress(lapFraction, Math.round(Math.abs(s.speed) * 5))
      }
    } else {
      s.speed *= 0.9
    }

    if (kart.current) {
      kart.current.position.copy(s.position)
      kart.current.rotation.y = s.heading
    }

    // chase camera
    const back = 7 + Math.abs(s.speed) * 0.05
    camTarget.set(s.position.x - Math.sin(s.heading) * back, 3.6 + Math.abs(s.speed) * 0.03, s.position.z - Math.cos(s.heading) * back)
    camera.position.lerp(camTarget, 1 - Math.pow(0.002, dt))
    camLook.set(s.position.x + Math.sin(s.heading) * 5, 1.6, s.position.z + Math.cos(s.heading) * 5)
    camera.lookAt(camLook)
    camera.fov = THREE.MathUtils.lerp(camera.fov, 60 + Math.abs(s.speed) * 0.45, 0.08)
    camera.updateProjectionMatrix()
  })

  return (
    <>
      {/* dusk over Manhattan */}
      <color attach="background" args={["#1b1f45"]} />
      <fog attach="fog" args={["#2a2350", 55, 230]} />
      <hemisphereLight args={["#8fa6ff", "#2a2233", 0.9]} />
      <ambientLight intensity={0.35} color="#ffd9c2" />
      <directionalLight position={[-80, 40, -60]} intensity={1.1} color="#ff9e6b" />
      <mesh position={[0, 80, -260]}>
        <planeGeometry args={[900, 260]} />
        <meshBasicMaterial color="#ff8a5c" transparent opacity={0.35} fog={false} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[60, -0.02, 58]}>
        <planeGeometry args={[600, 600]} />
        <meshStandardMaterial color="#3a3d45" roughness={1} />
      </mesh>
      <mesh geometry={track.road}>
        <meshStandardMaterial color="#26282e" roughness={0.85} />
      </mesh>
      <mesh geometry={track.sidewalkL}>
        <meshStandardMaterial color="#8d8f96" roughness={0.9} />
      </mesh>
      <mesh geometry={track.sidewalkR}>
        <meshStandardMaterial color="#8d8f96" roughness={0.9} />
      </mesh>
      <mesh geometry={track.curbL}>
        <meshStandardMaterial color="#b9bbc0" />
      </mesh>
      <mesh geometry={track.curbR}>
        <meshStandardMaterial color="#b9bbc0" />
      </mesh>
      <mesh geometry={track.yellow1}>
        <meshBasicMaterial color="#f2c230" />
      </mesh>
      <mesh geometry={track.yellow2}>
        <meshBasicMaterial color="#f2c230" />
      </mesh>
      <mesh geometry={track.laneL}>
        <meshBasicMaterial color="#d9d9dc" />
      </mesh>
      <mesh geometry={track.laneR}>
        <meshBasicMaterial color="#d9d9dc" />
      </mesh>

      <StartLine track={track} />
      <Buildings track={track} />
      <StreetFurniture track={track} />
      <Screens track={track} />
      {CHECKPOINT_FRACTIONS.map((f, i) => (
        <Gate key={i} track={track} fraction={f} index={i} label={checkpointLabels[i] ?? ""} passed={passed > i} />
      ))}
      <DataCubes track={track} collected={collected} />

      <group ref={kart}>
        <pointLight position={[0, 2.5, 2]} intensity={6} distance={10} color="#fff1d6" />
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

const CONTROL_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d", "z", "q"]

function KartRace(props: KartRaceProps) {
  const keys = useRef<Set<string>>(new Set())
  const [assist, setAssist] = useState(true)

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
      <Canvas camera={{ position: [0, 6, -10], fov: 60, near: 0.1, far: 600 }} dpr={[1, 1.75]}>
        <Game {...props} keys={keys} assist={assist} />
      </Canvas>

      <button
        type="button"
        onClick={() => setAssist((value) => !value)}
        className={`absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border px-4 py-1.5 text-xs font-semibold backdrop-blur transition md:bottom-auto md:left-auto md:right-3 md:top-14 md:translate-x-0 ${
          assist ? "border-emerald-300/60 bg-emerald-500/30 text-emerald-50" : "border-white/30 bg-black/40 text-white/80"
        }`}
      >
        {assist ? "✓ Conduite assistée" : "Conduite assistée : off"}
      </button>

      <div className="pointer-events-none absolute inset-x-0 bottom-16 flex items-end justify-between px-4 md:hidden">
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

// The page updates its HUD ~10 times per second: don't re-render the 3D scene for that.
export default memo(KartRace)
