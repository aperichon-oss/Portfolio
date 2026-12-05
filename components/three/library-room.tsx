"use client"

/* The study around the Synapse desk, after the reference photo:
   wall-to-wall wooden bookcases with brass picture lights, a rolling ladder
   hooked to its brass rail, a green panel with a gilded antique world map
   between two shaded sconces, a low cabinet, a floor globe, a Persian rug,
   and on the left wall an arched window (square at the bottom, round at the
   top) with small wooden-framed panes and a white plaster surround. */

import { useEffect, useMemo, useRef } from "react"
import * as THREE from "three"

function seeded(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext("2d")!, width, height)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export const WOOD_DARK = "#4e2a17"
export const WOOD = "#6e3a1f"
export const WOOD_LIGHT = "#8a4d28"
const BRASS = "#c9a24a"
const BOOK_COLORS = ["#7b1e22", "#1f4d3a", "#1d3557", "#6b4226", "#a0522d", "#2a2f45", "#2f4f4f", "#8a6d1d", "#5c1a1a", "#334e68", "#3d5a40", "#1b1b22", "#9a8f7a"]

/* ------------------------------------------------------------------ */
/* Bookcase with brass picture light                                   */
/* ------------------------------------------------------------------ */

export function Bookcase({
  position,
  rotation = 0,
  width = 3,
  height = 6.4,
  levels = 7,
  seed = 0,
  lamp = true,
}: {
  position: [number, number, number]
  rotation?: number
  width?: number
  height?: number
  levels?: number
  seed?: number
  lamp?: boolean
}) {
  const depth = 0.55
  const base = 0.9 // closed cupboards at the bottom, as in the photo
  const shelfH = (height - base - 0.15) / levels
  const booksRef = useRef<THREE.InstancedMesh>(null)
  const bays = Math.max(1, Math.round(width / 1.25))

  const books = useMemo(() => {
    const list: { x: number; y: number; w: number; h: number; d: number; tilt: number; color: string }[] = []
    for (let level = 0; level < levels; level++) {
      let x = -width / 2 + 0.1
      let k = 0
      while (x < width / 2 - 0.12) {
        const r = seeded(seed * 1000 + level * 100 + k)
        const bw = 0.05 + r * 0.06
        const bh = shelfH * (0.6 + seeded(seed * 1000 + level * 100 + k + 50) * 0.3)
        const gap = seeded(seed + level + k * 3) > 0.94 ? 0.14 : 0.004
        const tilt = gap > 0.05 && seeded(k + level) > 0.5 ? 0.22 : 0
        // leave the bay dividers free
        const bay = (x + width / 2) / (width / bays)
        if (Math.abs(bay - Math.round(bay)) * (width / bays) < 0.06 && Math.round(bay) > 0 && Math.round(bay) < bays) {
          x += 0.08
          continue
        }
        list.push({
          x: x + bw / 2,
          y: base + level * shelfH + 0.04 + bh / 2,
          w: bw,
          h: bh,
          d: depth * (0.75 + r * 0.15),
          tilt,
          color: BOOK_COLORS[Math.floor(seeded(seed * 77 + level * 13 + k) * BOOK_COLORS.length)],
        })
        x += bw + gap
        k++
      }
    }
    return list
  }, [seed, width, shelfH, levels, bays])

  useEffect(() => {
    const mesh = booksRef.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    books.forEach((b, i) => {
      dummy.position.set(b.x, b.y, 0.02)
      dummy.rotation.set(0, 0, b.tilt)
      dummy.scale.set(b.w, b.h, b.d)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, color.set(b.color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    // bounds of all the books, not of one unit box at the origin: otherwise a
    // whole bookcase seen from the side was culled and looked empty
    mesh.computeBoundingSphere()
  }, [books])

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, height / 2, -depth / 2]} receiveShadow>
        <boxGeometry args={[width, height, 0.05]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.8} />
      </mesh>
      {/* sides and bay dividers */}
      {Array.from({ length: bays + 1 }, (_, i) => -width / 2 + (i * width) / bays).map((x) => (
        <mesh key={x} position={[x, height / 2, 0.01]} castShadow receiveShadow>
          <boxGeometry args={[0.1, height, depth + 0.05]} />
          <meshStandardMaterial color={WOOD} roughness={0.5} />
        </mesh>
      ))}
      {Array.from({ length: levels + 1 }, (_, i) => (
        <mesh key={i} position={[0, base + i * shelfH, 0]} receiveShadow castShadow>
          <boxGeometry args={[width, 0.06, depth]} />
          <meshStandardMaterial color={WOOD_LIGHT} roughness={0.5} />
        </mesh>
      ))}
      {/* cupboards */}
      <mesh position={[0, base / 2, 0.06]} castShadow receiveShadow>
        <boxGeometry args={[width, base, depth + 0.1]} />
        <meshStandardMaterial color={WOOD} roughness={0.45} />
      </mesh>
      {Array.from({ length: bays * 2 }, (_, i) => -width / 2 + ((i + 0.5) * width) / (bays * 2)).map((x) => (
        <group key={x} position={[x, base / 2, 0.37]}>
          <mesh>
            <boxGeometry args={[width / (bays * 2) - 0.12, base - 0.2, 0.02]} />
            <meshStandardMaterial color={WOOD_LIGHT} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.15, 0.02]}>
            <sphereGeometry args={[0.025, 10, 10]} />
            <meshStandardMaterial color={BRASS} metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      ))}
      {/* cornice */}
      <mesh position={[0, height + 0.06, 0.04]} castShadow>
        <boxGeometry args={[width + 0.2, 0.2, depth + 0.16]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.5} />
      </mesh>
      {/* brass picture lights over each bay */}
      {lamp &&
        Array.from({ length: bays }, (_, i) => -width / 2 + ((i + 0.5) * width) / bays).map((x) => (
          <group key={x} position={[x, height - 0.05, 0.42]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.05, 0.05, 0.7, 12]} />
              <meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.25} emissive="#ffcf70" emissiveIntensity={0.25} />
            </mesh>
            <mesh position={[0, -0.06, 0.01]} rotation={[Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.6, 0.05]} />
              <meshBasicMaterial color="#fff0c8" toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}
      <instancedMesh ref={booksRef} args={[undefined, undefined, books.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.7} />
      </instancedMesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Rolling library ladder hooked to a brass rail                       */
/* ------------------------------------------------------------------ */

export function LadderAndRail({ x, from, to }: { x: number; from: number; to: number }) {
  const railY = 5.45
  const railZ = -5.6 + 0.42
  const top = new THREE.Vector3(0, railY, railZ)
  const foot = new THREE.Vector3(0, 0, railZ + 1.75)
  const length = top.distanceTo(foot)
  const tilt = Math.atan2(foot.z - top.z, top.y - foot.y)
  const rungs = Math.floor(length / 0.36)
  return (
    <group>
      <mesh position={[(from + to) / 2, railY, railZ]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.03, 0.03, to - from, 10]} />
        <meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.25} />
      </mesh>
      <group position={[x, 0, 0]}>
        <group position={[0, (top.y + foot.y) / 2, (top.z + foot.z) / 2]} rotation={[-tilt, 0, 0]}>
          {[-0.32, 0.32].map((side) => (
            <mesh key={side} position={[side, 0, 0]} castShadow>
              <boxGeometry args={[0.07, length, 0.1]} />
              <meshStandardMaterial color={WOOD} roughness={0.45} />
            </mesh>
          ))}
          {Array.from({ length: rungs }, (_, i) => -length / 2 + 0.3 + i * 0.36).map((y) => (
            <mesh key={y} position={[0, y, 0]} castShadow>
              <boxGeometry args={[0.64, 0.04, 0.12]} />
              <meshStandardMaterial color={WOOD_LIGHT} roughness={0.45} />
            </mesh>
          ))}
        </group>
        {/* hooks on the rail and little wheels on the floor */}
        {[-0.32, 0.32].map((side) => (
          <group key={side}>
            <mesh position={[side, railY + 0.02, railZ + 0.03]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.06, 0.015, 8, 16, Math.PI * 1.4]} />
              <meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh position={[side, 0.06, foot.z]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.06, 0.06, 0.04, 14]} />
              <meshStandardMaterial color="#1b1b1e" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Green panel, antique world map, sconces, low cabinet                */
/* ------------------------------------------------------------------ */

function drawWorldMap(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#24392c"
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = "#c9a24a"
  ctx.lineWidth = 6
  ctx.strokeRect(14, 14, w - 28, h - 28)
  const r = h * 0.3
  const cy = h * 0.52
  ;[w * 0.29, w * 0.71].forEach((cx, side) => {
    const g = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r)
    g.addColorStop(0, "#f4ead0")
    g.addColorStop(1, "#d9c79c")
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
    // graticule
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.clip()
    ctx.strokeStyle = "rgba(110,80,40,0.35)"
    ctx.lineWidth = 1.2
    for (let k = -4; k <= 4; k++) {
      ctx.beginPath()
      ctx.ellipse(cx, cy, Math.abs(k) * (r / 4.2) + 0.5, r, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx - r, cy + (k * r) / 4.5)
      ctx.lineTo(cx + r, cy + (k * r) / 4.5)
      ctx.stroke()
    }
    // continents, sketched
    ctx.fillStyle = "#b99a62"
    ctx.strokeStyle = "#6b4a24"
    ctx.lineWidth = 1.5
    const blobs =
      side === 0
        ? [
            [-0.25, -0.35, 0.35, 0.28, 0.3],
            [-0.05, -0.05, 0.16, 0.2, -0.4],
            [0.15, 0.35, 0.16, 0.36, 0.2],
          ]
        : [
            [-0.35, -0.3, 0.2, 0.18, 0],
            [-0.25, 0.15, 0.2, 0.34, 0.15],
            [0.2, -0.3, 0.45, 0.26, 0.1],
            [0.45, 0.4, 0.16, 0.1, 0.2],
          ]
    blobs.forEach(([bx, by, rx, ry], i) => {
      ctx.beginPath()
      for (let a = 0; a <= 24; a++) {
        const t = (a / 24) * Math.PI * 2
        const wobble = 1 + Math.sin(t * 5 + i + side * 3) * 0.12 + Math.sin(t * 9 + i) * 0.06
        const px = cx + bx * r + Math.cos(t) * rx * r * wobble
        const py = cy + by * r + Math.sin(t) * ry * r * wobble
        if (a) ctx.lineTo(px, py)
        else ctx.moveTo(px, py)
      }
      ctx.fill()
      ctx.stroke()
    })
    ctx.restore()
    ctx.strokeStyle = "#a8812f"
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.stroke()
  })
  // cartouches
  const cartouche = (x: number, y: number, cw: number, ch: number) => {
    ctx.fillStyle = "#efe2c0"
    ctx.strokeStyle = "#b8892e"
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.roundRect(x - cw / 2, y - ch / 2, cw, ch, ch / 2.5)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = "rgba(90,60,30,0.55)"
    for (let l = 0; l < 3; l++) ctx.fillRect(x - cw * 0.32, y - ch * 0.22 + l * ch * 0.2, cw * 0.64 * (l === 2 ? 0.6 : 1), 3)
    ctx.fillStyle = "#b3342a"
    ;[-1, 1].forEach((s) => {
      ctx.beginPath()
      ctx.ellipse(x + s * (cw / 2 + 12), y, 12, ch / 3, 0, 0, Math.PI * 2)
      ctx.fill()
    })
  }
  cartouche(w * 0.5, h * 0.12, w * 0.2, h * 0.11)
  cartouche(w * 0.12, h * 0.13, w * 0.13, h * 0.1)
  cartouche(w * 0.88, h * 0.13, w * 0.13, h * 0.1)
  cartouche(w * 0.12, h * 0.88, w * 0.13, h * 0.1)
  cartouche(w * 0.5, h * 0.9, w * 0.18, h * 0.09)
  cartouche(w * 0.88, h * 0.88, w * 0.13, h * 0.1)
}

function Sconce({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 0, 0.02]}>
        <cylinderGeometry args={[0.09, 0.09, 0.04, 16]} />
        <meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.1, 0.16]} rotation={[Math.PI / 2.4, 0, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.32, 8]} />
        <meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.42, 0.3]}>
        <cylinderGeometry args={[0.12, 0.22, 0.3, 20, 1, true]} />
        <meshStandardMaterial color="#fbf1dc" emissive="#ffdca0" emissiveIntensity={0.9} side={THREE.DoubleSide} />
      </mesh>
      <pointLight position={[0, 0.35, 0.45]} intensity={2.2} distance={4} decay={2} color="#ffd49a" />
    </group>
  )
}

export function MapWall({ x0, x1 }: { x0: number; x1: number }) {
  const map = useMemo(() => canvasTexture(1400, 1000, drawWorldMap), [])
  const cx = (x0 + x1) / 2
  const w = x1 - x0
  const z = -5.95
  return (
    <group>
      <mesh position={[cx, 3.5, z]} receiveShadow>
        <planeGeometry args={[w, 7]} />
        <meshStandardMaterial color="#2c4a37" roughness={0.9} />
      </mesh>
      {/* gilded frame + map */}
      <group position={[cx, 3.75, z + 0.06]}>
        <mesh>
          <boxGeometry args={[3.9, 2.9, 0.08]} />
          <meshStandardMaterial color="#b8892e" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[3.6, 2.6]} />
          <meshStandardMaterial map={map} roughness={0.85} />
        </mesh>
      </group>
      <Sconce x={cx - 2.5} y={3.6} z={z} />
      <Sconce x={cx + 2.5} y={3.6} z={z} />
      {/* low cabinet under the map */}
      <mesh position={[cx, 0.55, z + 0.35]} castShadow receiveShadow>
        <boxGeometry args={[w - 0.1, 1.1, 0.65]} />
        <meshStandardMaterial color={WOOD} roughness={0.45} />
      </mesh>
      <mesh position={[cx, 1.13, z + 0.37]} castShadow>
        <boxGeometry args={[w + 0.05, 0.06, 0.75]} />
        <meshStandardMaterial color={WOOD_LIGHT} roughness={0.4} />
      </mesh>
      {Array.from({ length: 4 }, (_, i) => x0 + ((i + 0.5) * w) / 4).map((px) => (
        <mesh key={px} position={[px, 0.55, z + 0.68]}>
          <boxGeometry args={[w / 4 - 0.18, 0.85, 0.02]} />
          <meshStandardMaterial color={WOOD_LIGHT} roughness={0.45} />
        </mesh>
      ))}
      {/* things on the cabinet: candlestick, a box, books */}
      <group position={[cx - 1.7, 1.16, z + 0.4]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.03, 0.09, 0.5, 14]} />
          <meshStandardMaterial color="#d9d9e0" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.58, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.16, 10]} />
          <meshStandardMaterial color="#f6efdc" />
        </mesh>
      </group>
      <mesh position={[cx - 0.6, 1.26, z + 0.4]} castShadow>
        <boxGeometry args={[0.5, 0.22, 0.32]} />
        <meshStandardMaterial color="#1c1a1d" roughness={0.4} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[cx + 0.8, 1.19 + i * 0.07, z + 0.4]} rotation={[0, i * 0.12, 0]} castShadow>
          <boxGeometry args={[0.55 - i * 0.04, 0.06, 0.38]} />
          <meshStandardMaterial color={["#8a3a2a", "#c9b48a", "#2a3d52"][i]} roughness={0.7} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Arched window on the left wall                                      */
/* ------------------------------------------------------------------ */

const WIN_W = 2.6
const WIN_RECT = 2.5 // height of the square part
const WIN_Y0 = 1.25 // sill height

function windowOutline(w: number, rect: number, grow = 0) {
  const s = new THREE.Shape()
  const r = w / 2 + grow
  s.moveTo(-r, -grow)
  s.lineTo(r, -grow)
  s.lineTo(r, rect)
  s.absarc(0, rect, r, 0, Math.PI, false)
  s.lineTo(-r, -grow)
  return s
}

/** `along` = position of the window along its wall; wallFrom/wallTo = extent of the plaster wall, in the same local axis. */
export function ArchedWindow({ position, rotation, wallFrom, wallTo }: { position: [number, number]; rotation: number; wallFrom: number; wallTo: number }) {
  const parts = useMemo(() => {
    const r = WIN_W / 2
    // plaster wall with the window opening
    const wall = new THREE.Shape()
    wall.moveTo(wallFrom, -WIN_Y0)
    wall.lineTo(wallTo, -WIN_Y0)
    wall.lineTo(wallTo, 8 - WIN_Y0)
    wall.lineTo(wallFrom, 8 - WIN_Y0)
    wall.lineTo(wallFrom, -WIN_Y0)
    wall.holes.push(windowOutline(WIN_W, WIN_RECT, 0.28))
    // white surround (deep reveal)
    const surround = windowOutline(WIN_W, WIN_RECT, 0.28)
    surround.holes.push(windowOutline(WIN_W, WIN_RECT, 0.04))
    // wooden frame
    const frame = windowOutline(WIN_W, WIN_RECT, 0.04)
    frame.holes.push(windowOutline(WIN_W - 0.16, WIN_RECT - 0.04, -0.04))
    const sky = canvasTexture(256, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, "#9fc4ea")
      g.addColorStop(0.6, "#d4e7f7")
      g.addColorStop(1, "#f2f6ee")
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = "rgba(255,255,255,0.7)"
      ;[[60, 120, 50], [170, 90, 40], [120, 200, 36]].forEach(([x, y, rr]) => {
        ctx.beginPath()
        ctx.ellipse(x, y, rr, rr * 0.4, 0, 0, Math.PI * 2)
        ctx.fill()
      })
    })
    const glass = new THREE.ShapeGeometry(windowOutline(WIN_W, WIN_RECT, 0), 32)
    // map glass UVs to the sky texture
    glass.computeBoundingBox()
    const bb = glass.boundingBox!
    const uv = glass.attributes.uv as THREE.BufferAttribute
    const pos = glass.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y))
    return {
      wall: new THREE.ShapeGeometry(wall, 32),
      surround: new THREE.ExtrudeGeometry(surround, { depth: 0.3, bevelEnabled: false, curveSegments: 32 }),
      frame: new THREE.ExtrudeGeometry(frame, { depth: 0.1, bevelEnabled: false, curveSegments: 32 }),
      glass,
      sky,
      r,
    }
  }, [wallFrom, wallTo])

  const r = parts.r
  const bar = (key: string, x: number, y: number, w: number, h: number, rot = 0) => (
    <mesh key={key} position={[x, y, 0.06]} rotation={[0, 0, rot]}>
      <boxGeometry args={[w, h, 0.06]} />
      <meshStandardMaterial color={WOOD} roughness={0.5} />
    </mesh>
  )
  const cols = [-r / 2, 0, r / 2]
  const rows = [WIN_RECT * 0.25, WIN_RECT * 0.5, WIN_RECT * 0.75]
  return (
    // the wall itself, with the opening; local z points into the room
    <group position={[position[0], WIN_Y0, position[1]]} rotation={[0, rotation, 0]}>
      <mesh geometry={parts.wall} receiveShadow>
        <meshStandardMaterial color="#e8dac0" roughness={0.95} />
      </mesh>
      <mesh geometry={parts.surround} position={[0, 0, -0.26]}>
        <meshStandardMaterial color="#f7f3ea" roughness={0.9} />
      </mesh>
      <mesh geometry={parts.glass} position={[0, 0, -0.2]}>
        <meshBasicMaterial map={parts.sky} toneMapped={false} />
      </mesh>
      <mesh geometry={parts.frame} position={[0, 0, -0.18]}>
        <meshStandardMaterial color={WOOD} roughness={0.5} />
      </mesh>
      <group position={[0, 0, -0.18]}>
        {/* square part: central post, two more verticals, transom and glazing bars */}
        {bar("c", 0, WIN_RECT / 2 + r / 2, 0.09, WIN_RECT + r)}
        {cols.filter((c) => c !== 0).map((c) => bar(`v${c}`, c, WIN_RECT / 2, 0.045, WIN_RECT))}
        {bar("t", 0, WIN_RECT, WIN_W, 0.09)}
        {bar("m", 0, WIN_RECT * 0.42, WIN_W, 0.07)}
        {rows.map((y) => bar(`h${y}`, 0, y, WIN_W, 0.035))}
        {/* arched top: an inner half-ring and spokes fanning out in each half */}
        <mesh position={[0, WIN_RECT, 0.06]}>
          <torusGeometry args={[r * 0.45, 0.025, 6, 32, Math.PI]} />
          <meshStandardMaterial color={WOOD} roughness={0.5} />
        </mesh>
        {[Math.PI / 6, Math.PI / 3, (2 * Math.PI) / 3, (5 * Math.PI) / 6].map((a) =>
          bar(`s${a}`, Math.cos(a) * r * 0.5, WIN_RECT + Math.sin(a) * r * 0.5, r * 0.9, 0.03, a),
        )}
      </group>
      {/* stone sill */}
      <mesh position={[0, -0.06, -0.05]}>
        <boxGeometry args={[WIN_W + 0.8, 0.12, 0.5]} />
        <meshStandardMaterial color="#9a8a80" roughness={0.8} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Floor globe and Persian rug                                         */
/* ------------------------------------------------------------------ */

export function FloorGlobe({ position }: { position: [number, number, number] }) {
  const texture = useMemo(
    () =>
      canvasTexture(512, 256, (ctx, w, h) => {
        ctx.fillStyle = "#c9b484"
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = "#8a7448"
        for (let i = 0; i < 22; i++) {
          ctx.beginPath()
          ctx.ellipse(seeded(i + 7) * w, h * 0.2 + seeded(i + 47) * h * 0.6, 18 + seeded(i + 87) * 40, 10 + seeded(i + 97) * 28, seeded(i + 3) * 3, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.strokeStyle = "rgba(80,60,30,0.35)"
        for (let x = 0; x < w; x += w / 12) {
          ctx.beginPath()
          ctx.moveTo(x, 0)
          ctx.lineTo(x, h)
          ctx.stroke()
        }
      }),
    [],
  )
  return (
    <group position={position}>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * 0.28, 0.45, Math.sin(a) * 0.28]} rotation={[Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25]} castShadow>
            <cylinderGeometry args={[0.03, 0.04, 0.95, 8]} />
            <meshStandardMaterial color={WOOD_DARK} roughness={0.5} />
          </mesh>
        )
      })}
      <mesh position={[0, 0.95, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.5, 0.05, 8, 40]} />
        <meshStandardMaterial color={WOOD} roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.08, 0]} rotation={[0, 0.6, 0.4]} castShadow>
        <sphereGeometry args={[0.45, 40, 40]} />
        <meshStandardMaterial map={texture} roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.08, 0]} rotation={[0, Math.PI / 2, 0.4]}>
        <torusGeometry args={[0.49, 0.015, 8, 48, Math.PI * 1.3]} />
        <meshStandardMaterial color={BRASS} metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  )
}

export function PersianRug() {
  const texture = useMemo(
    () =>
      canvasTexture(768, 512, (ctx, w, h) => {
        ctx.fillStyle = "#5a1a1e"
        ctx.fillRect(0, 0, w, h)
        // borders
        ctx.fillStyle = "#1e2236"
        ctx.fillRect(22, 22, w - 44, h - 44)
        ctx.fillStyle = "#7a2228"
        ctx.fillRect(56, 56, w - 112, h - 112)
        ctx.strokeStyle = "#d4b06a"
        ctx.lineWidth = 3
        ;[22, 56].forEach((m) => ctx.strokeRect(m, m, w - m * 2, h - m * 2))
        // border motifs
        ctx.fillStyle = "#c98a4a"
        for (let x = 40; x < w - 20; x += 26) {
          ctx.beginPath()
          ctx.arc(x, 39, 6, 0, Math.PI * 2)
          ctx.arc(x, h - 39, 6, 0, Math.PI * 2)
          ctx.fill()
        }
        for (let y = 66; y < h - 50; y += 26) {
          ctx.beginPath()
          ctx.arc(39, y, 6, 0, Math.PI * 2)
          ctx.arc(w - 39, y, 6, 0, Math.PI * 2)
          ctx.fill()
        }
        // field pattern: small flowers in a lattice
        for (let x = 80; x < w - 70; x += 34) {
          for (let y = 80; y < h - 70; y += 30) {
            ctx.fillStyle = (x + y) % 3 === 0 ? "#2b3a5a" : "#b8743a"
            ctx.beginPath()
            ctx.moveTo(x, y - 7)
            ctx.lineTo(x + 7, y)
            ctx.lineTo(x, y + 7)
            ctx.lineTo(x - 7, y)
            ctx.fill()
          }
        }
      }),
    [],
  )
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0.4]} receiveShadow>
      <planeGeometry args={[8, 5.4]} />
      <meshStandardMaterial map={texture} roughness={1} />
    </mesh>
  )
}

/* ------------------------------------------------------------------ */
/* Leather desk chair (behind the desk, facing the room)               */
/* ------------------------------------------------------------------ */

export function DeskChair({ position }: { position: [number, number, number] }) {
  const leather = useMemo(() => new THREE.MeshStandardMaterial({ color: "#7a3f1f", roughness: 0.55 }), [])
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2a2422", roughness: 0.4, metalness: 0.4 }), [])
  const tufts = useMemo(() => {
    const list: [number, number][] = []
    for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) list.push([-0.45 + col * 0.3 + (row % 2) * 0.15, 0.35 + row * 0.32])
    return list.filter(([x]) => x < 0.5)
  }, [])
  return (
    <group position={position}>
      {/* five-star swivel base */}
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2
        return (
          <group key={i} rotation={[0, a, 0]}>
            <mesh position={[0, 0.12, 0.3]} material={dark}>
              <boxGeometry args={[0.07, 0.05, 0.6]} />
            </mesh>
            <mesh position={[0, 0.05, 0.58]} material={dark}>
              <sphereGeometry args={[0.05, 10, 10]} />
            </mesh>
          </group>
        )
      })}
      <mesh position={[0, 0.4, 0]} material={dark}>
        <cylinderGeometry args={[0.05, 0.07, 0.55, 12]} />
      </mesh>
      {/* seat */}
      <mesh position={[0, 0.78, 0]} castShadow material={leather}>
        <boxGeometry args={[1.1, 0.2, 1]} />
      </mesh>
      {/* tufted back, slightly reclined, on the far side of the seat */}
      <group position={[0, 0.85, -0.45]} rotation={[-0.12, 0, 0]}>
        <mesh position={[0, 0.65, 0]} castShadow material={leather}>
          <boxGeometry args={[1.1, 1.3, 0.2]} />
        </mesh>
        <mesh position={[0, 1.32, 0]} rotation={[0, 0, Math.PI / 2]} material={leather}>
          <cylinderGeometry args={[0.12, 0.12, 1.12, 16]} />
        </mesh>
        {tufts.map(([x, y]) => (
          <mesh key={`${x}${y}`} position={[x, y, 0.105]}>
            <sphereGeometry args={[0.025, 8, 8]} />
            <meshStandardMaterial color="#4a2410" />
          </mesh>
        ))}
      </group>
      {/* rolled arms */}
      {[-0.58, 0.58].map((x) => (
        <group key={x}>
          <mesh position={[x, 1.08, -0.05]} rotation={[Math.PI / 2, 0, 0]} castShadow material={leather}>
            <cylinderGeometry args={[0.09, 0.09, 0.85, 14]} />
          </mesh>
          <mesh position={[x, 0.93, 0.0]} material={leather}>
            <boxGeometry args={[0.12, 0.3, 0.8]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
