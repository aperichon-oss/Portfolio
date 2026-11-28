/* Reference drawings the player reproduces.
   Sticker style matching the ZigZag mascot: flat colours, rounded shapes and a
   thick charcoal outline. Few shapes each, so they stay easy to redraw. */

export type ReferenceDrawing = {
  name: string
  nameEn: string
  /** Main colour, used to tell whether the player's drawing "looks right". */
  mainHue: Hue
  draw: (ctx: CanvasRenderingContext2D, size: number) => void
}

export type Hue = "pink" | "orange" | "yellow" | "green" | "turquoise" | "violet" | "dark" | "brown" | "white"

const INK = "#2C2A35"
const PINK = "#F54291"
const ORANGE = "#FF912D"
const TURQUOISE = "#40C4D4"
const MINT = "#9BE3DA"
const YELLOW = "#FFD54F"
const VIOLET = "#8B6CEF"
const CREAM = "#FFF4E2"

/** Fill then outline the current path, sticker style. */
function sticker(ctx: CanvasRenderingContext2D, size: number, fill: string, line = 0.028) {
  ctx.fillStyle = fill
  ctx.fill()
  ctx.lineWidth = size * line
  ctx.lineJoin = "round"
  ctx.lineCap = "round"
  ctx.strokeStyle = INK
  ctx.stroke()
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, size: number) {
  ctx.beginPath()
  ctx.moveTo(x - s * 1.1, y + s * 0.45)
  ctx.arc(x - s * 0.65, y + s * 0.05, s * 0.45, Math.PI * 0.85, Math.PI * 1.6)
  ctx.arc(x, y - s * 0.2, s * 0.55, Math.PI * 1.1, Math.PI * 1.95)
  ctx.arc(x + s * 0.7, y + s * 0.08, s * 0.42, Math.PI * 1.35, Math.PI * 0.2)
  ctx.closePath()
  sticker(ctx, size, "#ffffff")
}

export const DRAWINGS: ReferenceDrawing[] = [
  {
    name: "Chat",
    nameEn: "Cat",
    mainHue: "orange",
    draw: (ctx, size) => {
      const s = size
      // tail
      ctx.beginPath()
      ctx.moveTo(s * 0.66, s * 0.82)
      ctx.bezierCurveTo(s * 0.92, s * 0.84, s * 0.92, s * 0.55, s * 0.78, s * 0.5)
      ctx.lineWidth = s * 0.07
      ctx.lineCap = "round"
      ctx.strokeStyle = INK
      ctx.stroke()
      ctx.lineWidth = s * 0.045
      ctx.strokeStyle = ORANGE
      ctx.stroke()
      // body (bean)
      ctx.beginPath()
      ctx.moveTo(s * 0.3, s * 0.86)
      ctx.bezierCurveTo(s * 0.24, s * 0.62, s * 0.34, s * 0.5, s * 0.5, s * 0.5)
      ctx.bezierCurveTo(s * 0.66, s * 0.5, s * 0.76, s * 0.62, s * 0.7, s * 0.86)
      ctx.closePath()
      sticker(ctx, s, ORANGE)
      // head with ears
      ctx.beginPath()
      ctx.moveTo(s * 0.27, s * 0.42)
      ctx.lineTo(s * 0.29, s * 0.14)
      ctx.lineTo(s * 0.42, s * 0.25)
      ctx.quadraticCurveTo(s * 0.5, s * 0.22, s * 0.58, s * 0.25)
      ctx.lineTo(s * 0.71, s * 0.14)
      ctx.lineTo(s * 0.73, s * 0.42)
      ctx.bezierCurveTo(s * 0.73, s * 0.58, s * 0.27, s * 0.58, s * 0.27, s * 0.42)
      ctx.closePath()
      sticker(ctx, s, ORANGE)
      // inner ears
      ctx.fillStyle = PINK
      ctx.beginPath()
      ctx.moveTo(s * 0.31, s * 0.22)
      ctx.lineTo(s * 0.38, s * 0.27)
      ctx.lineTo(s * 0.32, s * 0.31)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(s * 0.69, s * 0.22)
      ctx.lineTo(s * 0.62, s * 0.27)
      ctx.lineTo(s * 0.68, s * 0.31)
      ctx.fill()
      // face
      dot(ctx, s * 0.41, s * 0.38, s * 0.03, INK)
      dot(ctx, s * 0.59, s * 0.38, s * 0.03, INK)
      dot(ctx, s * 0.42, s * 0.37, s * 0.01, "#fff")
      dot(ctx, s * 0.6, s * 0.37, s * 0.01, "#fff")
      dot(ctx, s * 0.35, s * 0.45, s * 0.028, "#FF8FB8")
      dot(ctx, s * 0.65, s * 0.45, s * 0.028, "#FF8FB8")
      ctx.beginPath()
      ctx.moveTo(s * 0.48, s * 0.43)
      ctx.lineTo(s * 0.52, s * 0.43)
      ctx.lineTo(s * 0.5, s * 0.455)
      ctx.closePath()
      ctx.fillStyle = PINK
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(s * 0.46, s * 0.475)
      ctx.quadraticCurveTo(s * 0.5, s * 0.5, s * 0.5, s * 0.46)
      ctx.quadraticCurveTo(s * 0.5, s * 0.5, s * 0.54, s * 0.475)
      ctx.lineWidth = s * 0.012
      ctx.strokeStyle = INK
      ctx.stroke()
      // belly
      ctx.beginPath()
      ctx.ellipse(s * 0.5, s * 0.72, s * 0.09, s * 0.12, 0, 0, Math.PI * 2)
      ctx.fillStyle = CREAM
      ctx.fill()
    },
  },
  {
    name: "Arc-en-ciel",
    nameEn: "Rainbow",
    mainHue: "pink",
    draw: (ctx, size) => {
      const s = size
      const cx = s * 0.5
      const cy = s * 0.68
      const bands = [PINK, ORANGE, YELLOW, TURQUOISE]
      bands.forEach((color, i) => {
        const outer = s * (0.4 - i * 0.075)
        const inner = outer - s * 0.075
        ctx.beginPath()
        ctx.arc(cx, cy, outer, Math.PI, 0)
        ctx.arc(cx, cy, inner, 0, Math.PI, true)
        ctx.closePath()
        sticker(ctx, s, color, 0.02)
      })
      cloud(ctx, s * 0.2, s * 0.7, s * 0.13, s)
      cloud(ctx, s * 0.8, s * 0.7, s * 0.13, s)
      // sparkles
      ;[[0.18, 0.25], [0.84, 0.3], [0.5, 0.14]].forEach(([x, y]) => {
        ctx.beginPath()
        ctx.moveTo(s * x, s * (y - 0.035))
        ctx.quadraticCurveTo(s * x, s * y, s * (x + 0.035), s * y)
        ctx.quadraticCurveTo(s * x, s * y, s * x, s * (y + 0.035))
        ctx.quadraticCurveTo(s * x, s * y, s * (x - 0.035), s * y)
        ctx.quadraticCurveTo(s * x, s * y, s * x, s * (y - 0.035))
        ctx.fillStyle = YELLOW
        ctx.fill()
      })
    },
  },
  {
    name: "Papillon",
    nameEn: "Butterfly",
    mainHue: "violet",
    draw: (ctx, size) => {
      const s = size
      const wing = (dir: 1 | -1, top: boolean) => {
        ctx.beginPath()
        ctx.moveTo(s * 0.5, s * (top ? 0.46 : 0.54))
        if (top) {
          ctx.bezierCurveTo(s * (0.5 + dir * 0.12), s * 0.12, s * (0.5 + dir * 0.42), s * 0.14, s * (0.5 + dir * 0.38), s * 0.4)
          ctx.bezierCurveTo(s * (0.5 + dir * 0.35), s * 0.52, s * (0.5 + dir * 0.15), s * 0.52, s * 0.5, s * 0.48)
        } else {
          ctx.bezierCurveTo(s * (0.5 + dir * 0.3), s * 0.52, s * (0.5 + dir * 0.34), s * 0.72, s * (0.5 + dir * 0.24), s * 0.8)
          ctx.bezierCurveTo(s * (0.5 + dir * 0.14), s * 0.86, s * (0.5 + dir * 0.04), s * 0.72, s * 0.5, s * 0.56)
        }
        ctx.closePath()
        sticker(ctx, s, top ? VIOLET : PINK)
      }
      wing(-1, true)
      wing(1, true)
      wing(-1, false)
      wing(1, false)
      // wing spots
      dot(ctx, s * 0.27, s * 0.31, s * 0.05, MINT)
      dot(ctx, s * 0.73, s * 0.31, s * 0.05, MINT)
      dot(ctx, s * 0.33, s * 0.68, s * 0.035, YELLOW)
      dot(ctx, s * 0.67, s * 0.68, s * 0.035, YELLOW)
      // body
      ctx.beginPath()
      ctx.ellipse(s * 0.5, s * 0.52, s * 0.035, s * 0.22, 0, 0, Math.PI * 2)
      sticker(ctx, s, INK, 0.01)
      // antennae
      ctx.beginPath()
      ctx.moveTo(s * 0.49, s * 0.31)
      ctx.quadraticCurveTo(s * 0.44, s * 0.2, s * 0.38, s * 0.18)
      ctx.moveTo(s * 0.51, s * 0.31)
      ctx.quadraticCurveTo(s * 0.56, s * 0.2, s * 0.62, s * 0.18)
      ctx.lineWidth = s * 0.015
      ctx.strokeStyle = INK
      ctx.stroke()
      dot(ctx, s * 0.38, s * 0.18, s * 0.022, INK)
      dot(ctx, s * 0.62, s * 0.18, s * 0.022, INK)
    },
  },
  {
    name: "Glace",
    nameEn: "Ice cream",
    mainHue: "pink",
    draw: (ctx, size) => {
      const s = size
      // cone
      ctx.beginPath()
      ctx.moveTo(s * 0.32, s * 0.52)
      ctx.lineTo(s * 0.68, s * 0.52)
      ctx.lineTo(s * 0.5, s * 0.92)
      ctx.closePath()
      sticker(ctx, s, "#E9A85B")
      ctx.save()
      ctx.clip()
      ctx.strokeStyle = "rgba(44,42,53,0.35)"
      ctx.lineWidth = s * 0.012
      for (let i = -4; i <= 4; i++) {
        ctx.beginPath()
        ctx.moveTo(s * (0.5 + i * 0.07), s * 0.5)
        ctx.lineTo(s * (0.5 + i * 0.07 + 0.25), s * 0.95)
        ctx.moveTo(s * (0.5 + i * 0.07), s * 0.5)
        ctx.lineTo(s * (0.5 + i * 0.07 - 0.25), s * 0.95)
        ctx.stroke()
      }
      ctx.restore()
      // bottom scoop (mint) with drips
      ctx.beginPath()
      ctx.moveTo(s * 0.28, s * 0.52)
      ctx.bezierCurveTo(s * 0.24, s * 0.3, s * 0.76, s * 0.3, s * 0.72, s * 0.52)
      ctx.quadraticCurveTo(s * 0.68, s * 0.6, s * 0.64, s * 0.54)
      ctx.quadraticCurveTo(s * 0.58, s * 0.62, s * 0.52, s * 0.54)
      ctx.quadraticCurveTo(s * 0.44, s * 0.63, s * 0.4, s * 0.54)
      ctx.quadraticCurveTo(s * 0.34, s * 0.6, s * 0.28, s * 0.52)
      ctx.closePath()
      sticker(ctx, s, MINT)
      // top scoop (pink)
      ctx.beginPath()
      ctx.arc(s * 0.5, s * 0.32, s * 0.15, Math.PI * 0.9, Math.PI * 0.1)
      ctx.quadraticCurveTo(s * 0.5, s * 0.46, s * 0.36, s * 0.38)
      ctx.closePath()
      sticker(ctx, s, PINK)
      // cherry
      ctx.beginPath()
      ctx.moveTo(s * 0.52, s * 0.16)
      ctx.quadraticCurveTo(s * 0.56, s * 0.07, s * 0.62, s * 0.06)
      ctx.lineWidth = s * 0.014
      ctx.strokeStyle = INK
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(s * 0.5, s * 0.18, s * 0.045, 0, Math.PI * 2)
      sticker(ctx, s, "#E53950", 0.018)
      // sprinkles
      ;[[0.42, 0.28, 0.4, YELLOW], [0.56, 0.26, -0.5, TURQUOISE], [0.47, 0.36, 1.2, ORANGE], [0.6, 0.34, 0.2, "#fff"]].forEach(([x, y, r, c]) => {
        ctx.save()
        ctx.translate(s * (x as number), s * (y as number))
        ctx.rotate(r as number)
        ctx.fillStyle = c as string
        ctx.fillRect(-s * 0.018, -s * 0.006, s * 0.036, s * 0.012)
        ctx.restore()
      })
    },
  },
]
