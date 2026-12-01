"use client"

/* Times Square: giant LED screens showing the real Mario Kart 8 Deluxe world
   records (scraped from mkwrs.com), invented ads, a news ticker and neon blades. */

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { RECORDS_SOURCE, WORLD_RECORDS, recordStats } from "@/app/mario-kart/records"
import { streetZ } from "@/app/mario-kart/circuit"
import { canvasTexture, scaleBoxUVs, softDot } from "./textures"

const NATION_CODE: Record<string, string> = { USA: "USA", Japan: "JPN", France: "FRA", Spain: "ESP", Australia: "AUS", Netherlands: "NED", Norway: "NOR" }
const code = (nation: string) => NATION_CODE[nation] ?? nation.slice(0, 3).toUpperCase()

type RecordKind = "record" | "title" | "players" | "nations" | "newyork" | "project"

function drawRecordScreen(ctx: CanvasRenderingContext2D, w: number, h: number, kind: RecordKind, tick: number, seed: number) {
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
  ctx.fillStyle = "rgba(0,0,0,0.25)"
  for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h)
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1)
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  const fit = (text: string, size: number, maxW: number, weight = 900) => {
    let s = size
    ctx.font = `${weight} ${s}px "Arial Black", Impact, sans-serif`
    while (ctx.measureText(text).width > maxW && s > 8) {
      s -= 2
      ctx.font = `${weight} ${s}px "Arial Black", Impact, sans-serif`
    }
  }
  const big = (text: string, y: number, size: number, color: string) => {
    fit(text, size, w * 0.9)
    ctx.shadowColor = color
    ctx.shadowBlur = size * 0.35
    ctx.fillStyle = color
    ctx.fillText(text, w / 2, y)
    ctx.shadowBlur = 0
  }
  const small = (text: string, y: number, size: number, color = "#ffffff") => {
    fit(text, size, w * 0.92, 700)
    ctx.fillStyle = color
    ctx.fillText(text, w / 2, y)
  }
  const m = Math.min(w, h * 1.7)
  if (kind === "record") {
    const r = WORLD_RECORDS[(seed * 7 + tick) % WORLD_RECORDS.length]
    small("WORLD RECORD · 150cc", h * 0.14, m * 0.05, b)
    big(r.track.toUpperCase(), h * 0.36, m * 0.09, "#ffffff")
    big(r.time, h * 0.6, m * 0.15, a)
    small(`${r.player}  ·  ${code(r.nation)}  ·  ${r.date}`, h * 0.84, m * 0.05)
  } else if (kind === "title") {
    small("MARIO KART 8 DELUXE", h * 0.2, m * 0.06, b)
    big("WORLD RECORDS", h * 0.45, m * 0.13, a)
    small(`${stats.total} tracks · ${RECORDS_SOURCE.cc} · ${RECORDS_SOURCE.site} (${RECORDS_SOURCE.date})`, h * 0.75, m * 0.042)
  } else if (kind === "players") {
    small("MOST WORLD RECORDS", h * 0.13, m * 0.055, b)
    stats.topPlayers.forEach(([name, n], i) => {
      ctx.font = `800 ${m * 0.07}px Arial, sans-serif`
      ctx.fillStyle = i === 0 ? a : "#ffffff"
      ctx.textAlign = "left"
      ctx.fillText(`${i + 1}. ${name}`, w * 0.12, h * (0.33 + i * 0.17))
      ctx.textAlign = "right"
      ctx.fillText(`${n}`, w * 0.88, h * (0.33 + i * 0.17))
      ctx.textAlign = "center"
    })
  } else if (kind === "nations") {
    small("RECORDS BY COUNTRY", h * 0.13, m * 0.055, b)
    const max = stats.topNations[0]?.[1] ?? 1
    stats.topNations.forEach(([nation, n], i) => {
      const y = h * (0.32 + i * 0.17)
      ctx.fillStyle = i === 0 ? a : b
      ctx.fillRect(w * 0.3, y - h * 0.05, (w * 0.5 * n) / max, h * 0.1)
      ctx.font = `800 ${m * 0.06}px Arial, sans-serif`
      ctx.fillStyle = "#fff"
      ctx.textAlign = "right"
      ctx.fillText(code(nation), w * 0.26, y)
      ctx.textAlign = "left"
      ctx.fillText(String(n), w * 0.3 + (w * 0.5 * n) / max + 10, y)
      ctx.textAlign = "center"
    })
  } else if (kind === "newyork") {
    const ny = WORLD_RECORDS.find((r) => r.track.includes("New York"))
    small("TOUR NEW YORK MINUTE · WR", h * 0.18, m * 0.06, b)
    big(ny?.time ?? "", h * 0.48, m * 0.17, a)
    small(ny ? `${ny.player} · ${code(ny.nation)} · ${ny.date}` : "", h * 0.78, m * 0.055)
  } else {
    small(tick % 2 ? "WEB SCRAPING" : "DATA PROJECT", h * 0.2, m * 0.06, b)
    big("Python · BeautifulSoup", h * 0.46, m * 0.08, a)
    small("extraction → nettoyage → CSV → analyse", h * 0.74, m * 0.05)
  }
}

function RecordScreen({ kind, seed, position, rotation, size }: { kind: RecordKind; seed: number; position: [number, number, number]; rotation: number; size: [number, number] }) {
  const texture = useMemo(() => {
    const c = document.createElement("canvas")
    c.width = 512
    c.height = Math.max(128, Math.round((512 * size[1]) / size[0]))
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [size])
  const tick = useRef(-1)
  const elapsed = useRef(seed * 0.7)
  const material = useRef<THREE.MeshBasicMaterial>(null)
  useFrame((_, delta) => {
    elapsed.current += delta
    const next = Math.floor(elapsed.current / 3.5)
    if (next === tick.current) return
    tick.current = next
    const map = material.current?.map
    const source = map?.image as HTMLCanvasElement | undefined
    if (map && source) {
      drawRecordScreen(source.getContext("2d")!, source.width, source.height, kind, next, seed)
      map.needsUpdate = true
    }
  })
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0, -0.12]}>
        <boxGeometry args={[size[0] + 0.4, size[1] + 0.4, 0.2]} />
        <meshBasicMaterial color="#0c0b14" />
      </mesh>
      <mesh>
        <planeGeometry args={size} />
        <meshBasicMaterial ref={material} map={texture} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Invented ads (a few nods to the project)                            */
/* ------------------------------------------------------------------ */

const ADS = [
  { bg: ["#e0193f", "#7a0a24"], fg: "#ffffff", title: "I ♥ DATA", sub: "NEW YORK · 24/7" },
  { bg: ["#1b1030", "#05030a"], fg: "#ffd23f", title: "CSV", sub: "THE MUSICAL · TONIGHT 8PM", bulbs: true },
  { bg: ["#06263a", "#020b14"], fg: "#38e1ff", title: "NEON NOODLES", sub: "OPEN LATE", neon2: "#ff2fb4" },
  { bg: ["#ff5a36", "#a3200f"], fg: "#fff6e0", title: "PIXEL COLA", sub: "8-BIT REFRESHMENT" },
  { bg: ["#0e2a1c", "#03100a"], fg: "#3dffa8", title: "BEAUTIFUL SOUP", sub: "NOW PLAYING ON BROADWAY" },
  { bg: ["#2a0d4a", "#0b0418"], fg: "#ff2fb4", title: "NIGHT RUN", sub: "NEW YORK · 5.5 KM", neon2: "#38e1ff" },
]

function drawAd(ctx: CanvasRenderingContext2D, w: number, h: number, index: number) {
  const ad = ADS[index % ADS.length]
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, ad.bg[0])
  g.addColorStop(1, ad.bg[1])
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  const vertical = h > w * 1.3
  const lines = vertical ? ad.title.split(" ") : [ad.title]
  const size = Math.min(w / (Math.max(...lines.map((l) => l.length)) * 0.68), h / (lines.length * 1.6 + 1.2))
  ctx.font = `900 ${size}px "Arial Black", Impact, sans-serif`
  ctx.shadowColor = ad.neon2 ?? ad.fg
  ctx.shadowBlur = size * 0.35
  ctx.fillStyle = ad.fg
  lines.forEach((l, i) => ctx.fillText(l, w / 2, h * 0.45 + (i - (lines.length - 1) / 2) * size * 1.1))
  ctx.shadowBlur = 0
  ctx.font = `700 ${Math.max(12, size * 0.28)}px Arial, sans-serif`
  ctx.fillStyle = ad.neon2 ?? "#ffffff"
  ctx.fillText(ad.sub, w / 2, h * 0.45 + (lines.length / 2) * size * 1.1 + size * 0.45)
  if (ad.bulbs) {
    ctx.fillStyle = "#fff3c4"
    for (let x = 12; x < w; x += 24) {
      ctx.beginPath()
      ctx.arc(x, 10, 5, 0, Math.PI * 2)
      ctx.arc(x, h - 10, 5, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function AdScreen({ index, position, rotation, size }: { index: number; position: [number, number, number]; rotation: number; size: [number, number] }) {
  const texture = useMemo(() => canvasTexture(512, Math.max(128, Math.round((512 * size[1]) / size[0])), (ctx) => drawAd(ctx, ctx.canvas.width, ctx.canvas.height, index)), [index, size])
  const material = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    const m = material.current
    if (m) m.color.setScalar(0.88 + Math.sin(clock.getElapsedTime() * 2 + index * 1.7) * 0.12)
  })
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0, -0.12]}>
        <boxGeometry args={[size[0] + 0.4, size[1] + 0.4, 0.2]} />
        <meshBasicMaterial color="#0c0b14" />
      </mesh>
      <mesh>
        <planeGeometry args={size} />
        <meshBasicMaterial ref={material} map={texture} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Ticker({ position, rotation, length }: { position: [number, number, number]; rotation: number; length: number }) {
  const texture = useMemo(() => {
    const items = WORLD_RECORDS.slice(0, 18).map((r) => `${r.track.toUpperCase()}  ${r.time}  ${r.player} (${code(r.nation)})`)
    const t = canvasTexture(
      4096,
      96,
      (ctx) => {
        ctx.fillStyle = "#050507"
        ctx.fillRect(0, 0, 4096, 96)
        ctx.font = '800 56px "Arial Narrow", Arial, sans-serif'
        ctx.textBaseline = "middle"
        ctx.fillStyle = "#ffcf5a"
        ctx.fillText(`★ WORLD RECORDS 150cc · ${items.join("  ★  ")}`, 10, 50)
      },
      true,
    )
    t.repeat.set(length / 40, 1)
    return t
  }, [length])
  const material = useRef<THREE.MeshBasicMaterial>(null)
  useFrame((_, dt) => {
    const map = material.current?.map
    if (map) map.offset.x = (map.offset.x + dt * 0.035) % 1
  })
  return (
    <mesh position={position} rotation={[0, rotation, 0]}>
      <planeGeometry args={[length, 1.6]} />
      <meshBasicMaterial ref={material} map={texture} toneMapped={false} />
    </mesh>
  )
}

function verticalNeon(text: string, color: string) {
  return canvasTexture(128, 128 * text.length, (ctx) => {
    ctx.fillStyle = "#120a1c"
    ctx.fillRect(0, 0, 128, 128 * text.length)
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.font = '900 100px "Arial Black", Impact, sans-serif'
    ctx.shadowColor = color
    ctx.shadowBlur = 24
    ctx.fillStyle = color
    ;[...text].forEach((ch, i) => ctx.fillText(ch, 64, 64 + i * 128))
  })
}

function Blade({ text, color, position, rotation }: { text: string; color: string; position: [number, number, number]; rotation: number }) {
  const texture = useMemo(() => verticalNeon(text, color), [text, color])
  const h = text.length * 1.5
  return (
    <mesh position={[position[0], position[1] + h / 2, position[2]]} rotation={[0, rotation, 0]}>
      <boxGeometry args={[1.5, h, 0.35]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  )
}

/* ------------------------------------------------------------------ */

const BLOCKS = [43, 44, 45, 46].map((n) => {
  const z0 = streetZ(n) - 3 - 2.4
  const z1 = streetZ(n + 1) + 3 + 2.4
  return { n, z: (z0 + z1) / 2, w: Math.abs(z0 - z1) }
})
const EAST = 9.28 // facade line of the buildings east of 7th Av
const WEST = -24.3 // the screen towers behind the pedestrian plaza
const R_EAST = -Math.PI / 2
const R_WEST = Math.PI / 2

export function TimesSquareScreens({ mats }: { mats: THREE.Material[] }) {
  const towers = useMemo(
    () =>
      BLOCKS.map((b, i) => {
        const h = [64, 72, 60, 76][i]
        const g = scaleBoxUVs(new THREE.BoxGeometry(12, h, b.w), 12, h, b.w, i / 8)
        g.translate(WEST - 6, h / 2, b.z)
        return g
      }),
    [],
  )
  const glow = useMemo(() => ({ pink: softDot("#ff2fb4"), cyan: softDot("#38e1ff") }), [])

  const records: { kind: RecordKind; position: [number, number, number]; rotation: number; size: [number, number] }[] = [
    { kind: "title", position: [-9.3, 16, 15.2], rotation: R_WEST, size: [10.5, 6.5] },
    { kind: "newyork", position: [-9.3, 9, -15.2], rotation: R_WEST, size: [10.5, 6] },
    { kind: "record", position: [EAST, 9, -14], rotation: R_EAST, size: [8, 5.5] },
    { kind: "record", position: [EAST, 9.5, BLOCKS[0].z], rotation: R_EAST, size: [12, 7] },
    { kind: "players", position: [WEST, 9.5, BLOCKS[0].z], rotation: R_WEST, size: [12, 7.5] },
    { kind: "record", position: [EAST, 10, BLOCKS[1].z], rotation: R_EAST, size: [12, 7] },
    { kind: "record", position: [WEST, 9, BLOCKS[1].z], rotation: R_WEST, size: [12, 6] },
    { kind: "nations", position: [EAST, 10, BLOCKS[2].z], rotation: R_EAST, size: [12, 7] },
    { kind: "record", position: [WEST, 10, BLOCKS[2].z], rotation: R_WEST, size: [12, 7] },
    { kind: "project", position: [EAST, 10, BLOCKS[3].z], rotation: R_EAST, size: [12, 7] },
    { kind: "record", position: [WEST, 10, BLOCKS[3].z], rotation: R_WEST, size: [12, 7] },
  ]
  const ads: { position: [number, number, number]; rotation: number; size: [number, number] }[] = [
    { position: [-9.3, 33, -15.2], rotation: R_WEST, size: [10.5, 22] },
    { position: [-9.3, 33, 15.2], rotation: R_WEST, size: [10.5, 14] },
    { position: [EAST, 24, -14], rotation: R_EAST, size: [8, 14] },
    ...BLOCKS.flatMap((b, i) => [
      { position: [EAST, 23 + (i % 2) * 3, b.z] as [number, number, number], rotation: R_EAST, size: [12, 10] as [number, number] },
      { position: [EAST, 38, b.z] as [number, number, number], rotation: R_EAST, size: [i % 2 ? 7 : 12, i % 2 ? 12 : 8] as [number, number] },
      { position: [WEST, 24, b.z] as [number, number, number], rotation: R_WEST, size: [12, 11] as [number, number] },
      { position: [WEST, 40, b.z] as [number, number, number], rotation: R_WEST, size: [i % 2 ? 12 : 8, i % 2 ? 9 : 14] as [number, number] },
    ]),
  ]

  return (
    <group>
      {towers.map((g, i) => (
        <mesh key={i} geometry={g} material={mats[6]} />
      ))}
      {records.map((s, i) => (
        <RecordScreen key={i} seed={i} {...s} />
      ))}
      {ads.map((s, i) => (
        <AdScreen key={i} index={i} {...s} />
      ))}
      <Ticker position={[WEST + 0.05, 15.6, BLOCKS[1].z]} rotation={R_WEST} length={BLOCKS[1].w} />
      <Ticker position={[EAST - 0.05, 16.4, BLOCKS[2].z]} rotation={R_EAST} length={BLOCKS[2].w} />
      <Blade text="BROADWAY" color="#ffd23f" position={[EAST - 0.9, 14, BLOCKS[0].z + BLOCKS[0].w / 2 - 0.6]} rotation={0} />
      <Blade text="PIZZA" color="#ff5a36" position={[EAST - 0.9, 4, BLOCKS[3].z - BLOCKS[3].w / 2 + 0.6]} rotation={0} />
      <Blade text="THEATRE" color="#38e1ff" position={[WEST + 0.9, 18, BLOCKS[2].z + BLOCKS[2].w / 2 - 0.6]} rotation={0} />
      {/* coloured light spilling on the road */}
      {BLOCKS.map((b, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[i % 2 ? 4 : -4, 0.05, b.z]}>
          <planeGeometry args={[16, 22]} />
          <meshBasicMaterial map={i % 2 ? glow.pink : glow.cyan} transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}
