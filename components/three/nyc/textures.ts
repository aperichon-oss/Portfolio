/* Canvas textures for the illustrated night city: facades (colour + lit
   windows), signs, banners. Everything is drawn once at load. */

import * as THREE from "three"

export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat = false) {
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

/** Three flat tones: the "drawn" look. */
export function toonRamp() {
  const data = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 255, 255, 255, 255])
  const t = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat)
  t.minFilter = t.magFilter = THREE.NearestFilter
  t.needsUpdate = true
  return t
}

/* ------------------------------------------------------------------ */
/* Facades: one tile = 16 x 16 units = 8 columns x 8 floors            */
/* ------------------------------------------------------------------ */

export type FacadeStyle = "punched" | "ribbon" | "curtain" | "grid"
export type Facade = { wall: string; trim: string; style: FacadeStyle; lit: string[]; ratio: number }

export const FACADES: Facade[] = [
  { wall: "#6a3340", trim: "#4a2230", style: "punched", lit: ["#ffd27f", "#ffc062", "#fff0c4"], ratio: 0.42 }, // 0 red brick
  { wall: "#553052", trim: "#3a1f3a", style: "punched", lit: ["#ffcf86", "#ffe7b0", "#ff9e6b"], ratio: 0.4 }, // 1 plum brick
  { wall: "#4b4a72", trim: "#38375a", style: "punched", lit: ["#fff0c4", "#ffd27f"], ratio: 0.38 }, // 2 lavender stone
  { wall: "#1f3157", trim: "#16233f", style: "curtain", lit: ["#a8dcff", "#e8f6ff", "#ffe6a8"], ratio: 0.36 }, // 3 blue glass
  { wall: "#1b4650", trim: "#123139", style: "curtain", lit: ["#bff7ff", "#e8fbff", "#ffe6a8"], ratio: 0.34 }, // 4 teal glass
  { wall: "#7a6c80", trim: "#5c5064", style: "punched", lit: ["#fff2cf", "#ffd890"], ratio: 0.45 }, // 5 limestone deco
  { wall: "#26243a", trim: "#1a1828", style: "ribbon", lit: ["#ffe9b8", "#cfe8ff"], ratio: 0.5 }, // 6 dark office
  { wall: "#5a3a34", trim: "#3f2824", style: "punched", lit: ["#ffb86b", "#ffd27f"], ratio: 0.48 }, // 7 brownstone
  { wall: "#d9d6e4", trim: "#b9b5c9", style: "grid", lit: ["#ffe9b8", "#fff6dc"], ratio: 0.3 }, // 8 white frame (432 Park)
]

export function facadeTextures(index: number) {
  const f = FACADES[index]
  const size = 512
  const cell = size / 8
  const r = rng(1000 + index * 77)
  const lit: (string | null)[] = []
  for (let i = 0; i < 64; i++) lit.push(r() < f.ratio ? f.lit[Math.floor(r() * f.lit.length)] : null)

  const drawWindows = (ctx: CanvasRenderingContext2D, emissive: boolean) => {
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const on = lit[row * 8 + col]
        const x = col * cell
        const y = row * cell
        if (f.style === "punched") {
          const wx = x + cell * 0.24
          const wy = y + cell * 0.22
          const ww = cell * 0.52
          const wh = cell * 0.56
          if (!emissive) {
            ctx.fillStyle = f.trim
            ctx.fillRect(wx - 3, wy + wh, ww + 6, 4) // sill
          }
          ctx.fillStyle = on ?? (emissive ? "#000" : "#16142a")
          ctx.beginPath()
          ctx.roundRect(wx, wy, ww, wh, 4)
          ctx.fill()
          if (on && !emissive) {
            // a curtain or a silhouette now and then
            ctx.fillStyle = "rgba(120,60,40,0.25)"
            if ((row + col) % 3 === 0) ctx.fillRect(wx, wy, ww * 0.35, wh)
          }
        } else if (f.style === "ribbon") {
          const wy = y + cell * 0.3
          const wh = cell * 0.45
          ctx.fillStyle = on ?? (emissive ? "#000" : "#121426")
          ctx.fillRect(x + 2, wy, cell - 4, wh)
        } else if (f.style === "curtain") {
          ctx.fillStyle = on ?? (emissive ? "#000" : f.wall)
          ctx.globalAlpha = on && emissive ? 0.85 : 1
          ctx.fillRect(x + 3, y + 4, cell - 6, cell - 8)
          ctx.globalAlpha = 1
        } else {
          ctx.fillStyle = on ?? (emissive ? "#000" : "#1b1a2c")
          ctx.fillRect(x + cell * 0.2, y + cell * 0.2, cell * 0.6, cell * 0.6)
        }
      }
    }
  }

  const map = canvasTexture(
    size,
    size,
    (ctx) => {
      ctx.fillStyle = f.wall
      ctx.fillRect(0, 0, size, size)
      // hand-drawn grain
      const g = rng(index * 31 + 5)
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = g() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.06)"
        ctx.fillRect(g() * size, g() * size, 2 + g() * 10, 1 + g() * 3)
      }
      if (f.style === "curtain") {
        ctx.fillStyle = f.trim
        for (let c = 0; c <= 8; c++) ctx.fillRect(c * cell - 2, 0, 4, size)
        for (let rr = 0; rr <= 8; rr++) ctx.fillRect(0, rr * cell - 3, size, 6)
      } else if (f.style === "ribbon") {
        ctx.fillStyle = f.trim
        for (let rr = 0; rr < 8; rr++) ctx.fillRect(0, rr * cell, size, 5)
      } else if (f.style === "punched") {
        ctx.fillStyle = "rgba(0,0,0,0.12)"
        for (let c = 0; c < 8; c += 2) ctx.fillRect(c * cell, 0, 5, size) // piers
      }
      drawWindows(ctx, false)
    },
    true,
  )
  const emissiveMap = canvasTexture(
    size,
    size,
    (ctx) => {
      ctx.fillStyle = "#000"
      ctx.fillRect(0, 0, size, size)
      drawWindows(ctx, true)
    },
    true,
  )
  return { map, emissiveMap }
}

/** Toon material for a facade: walls catch the moonlight, windows glow. */
export function facadeMaterial(index: number, ramp: THREE.Texture, fog = true) {
  const { map, emissiveMap } = facadeTextures(index)
  const m = new THREE.MeshToonMaterial({ map, emissiveMap, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 1.15, gradientMap: ramp })
  m.fog = fog
  return m
}

/** Set box UVs so one texture tile covers 16 x 16 units on every face. */
export function scaleBoxUVs(g: THREE.BufferGeometry, w: number, h: number, d: number, offset = 0, offsetY = 0) {
  const uv = g.attributes.uv as THREE.BufferAttribute
  const normal = g.attributes.normal as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(normal.getX(i))
    const ny = Math.abs(normal.getY(i))
    if (ny > 0.5) {
      uv.setXY(i, 0.005, 0.005) // roofs: plain wall colour
      continue
    }
    const sx = nx > 0.5 ? d / 16 : w / 16
    uv.setXY(i, uv.getX(i) * sx + offset, uv.getY(i) * (h / 16) + offsetY)
  }
  uv.needsUpdate = true
  return g
}

/* ------------------------------------------------------------------ */
/* Signs                                                               */
/* ------------------------------------------------------------------ */

/** NYC green street-name blade. */
export function streetSign(text: string) {
  return canvasTexture(512, 112, (ctx) => {
    ctx.fillStyle = "#0b6b3a"
    ctx.beginPath()
    ctx.roundRect(0, 0, 512, 112, 14)
    ctx.fill()
    ctx.strokeStyle = "#f3f6f0"
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.roundRect(8, 8, 496, 96, 10)
    ctx.stroke()
    ctx.fillStyle = "#f3f6f0"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    let size = 66
    ctx.font = `700 ${size}px "Arial Narrow", Arial, sans-serif`
    while (ctx.measureText(text).width > 450 && size > 30) {
      size -= 2
      ctx.font = `700 ${size}px "Arial Narrow", Arial, sans-serif`
    }
    ctx.fillText(text, 256, 60)
  })
}

export function neonSign(text: string, color: string, w = 1024, h = 192) {
  return canvasTexture(w, h, (ctx) => {
    ctx.clearRect(0, 0, w, h)
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.font = `900 ${h * 0.62}px "Arial Black", Impact, sans-serif`
    ctx.shadowColor = color
    ctx.shadowBlur = h * 0.25
    ctx.fillStyle = color
    ctx.fillText(text, w / 2, h / 2)
    ctx.shadowBlur = 0
    ctx.fillStyle = "#fff6f0"
    ctx.globalAlpha = 0.55
    ctx.fillText(text, w / 2, h / 2)
  })
}

export function checkerTexture(cols = 8, rows = 2) {
  const t = canvasTexture(cols * 16, rows * 16, (ctx) => {
    for (let x = 0; x < cols; x++)
      for (let y = 0; y < rows; y++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? "#15151a" : "#f4f4f4"
        ctx.fillRect(x * 16, y * 16, 16, 16)
      }
  })
  t.magFilter = THREE.NearestFilter
  return t
}

/** Soft round sprite (snow, steam, glows). */
export function softDot(color = "#ffffff") {
  return canvasTexture(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, color)
    g.addColorStop(0.4, color)
    g.addColorStop(1, "rgba(255,255,255,0)")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
  })
}
