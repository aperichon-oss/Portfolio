/* Reference drawings the player reproduces, rendered with Canvas 2D. */

export type ReferenceDrawing = {
  name: string
  nameEn: string
  draw: (ctx: CanvasRenderingContext2D, size: number) => void
}

// Fun colorful drawings to reproduce - more artistic, less geometric
export const DRAWINGS: ReferenceDrawing[] = [
  {
    name: "Chat",
    nameEn: "Cat",
    draw: (ctx: CanvasRenderingContext2D, size: number) => {
      const cx = size / 2, cy = size / 2
      // Head
      ctx.fillStyle = "#F97316"
      ctx.beginPath()
      ctx.arc(cx, cy + 10, size * 0.28, 0, Math.PI * 2)
      ctx.fill()
      // Ears
      ctx.beginPath()
      ctx.moveTo(cx - size * 0.22, cy - size * 0.1)
      ctx.lineTo(cx - size * 0.15, cy - size * 0.3)
      ctx.lineTo(cx - size * 0.05, cy - size * 0.1)
      ctx.fillStyle = "#F97316"
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(cx + size * 0.22, cy - size * 0.1)
      ctx.lineTo(cx + size * 0.15, cy - size * 0.3)
      ctx.lineTo(cx + size * 0.05, cy - size * 0.1)
      ctx.fill()
      // Inner ears
      ctx.fillStyle = "#FBBF24"
      ctx.beginPath()
      ctx.moveTo(cx - size * 0.18, cy - size * 0.08)
      ctx.lineTo(cx - size * 0.15, cy - size * 0.2)
      ctx.lineTo(cx - size * 0.1, cy - size * 0.08)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(cx + size * 0.18, cy - size * 0.08)
      ctx.lineTo(cx + size * 0.15, cy - size * 0.2)
      ctx.lineTo(cx + size * 0.1, cy - size * 0.08)
      ctx.fill()
      // Eyes
      ctx.fillStyle = "#1a1a2e"
      ctx.beginPath()
      ctx.ellipse(cx - size * 0.1, cy, size * 0.04, size * 0.06, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(cx + size * 0.1, cy, size * 0.04, size * 0.06, 0, 0, Math.PI * 2)
      ctx.fill()
      // Eye shine
      ctx.fillStyle = "#FFFFFF"
      ctx.beginPath()
      ctx.arc(cx - size * 0.11, cy - size * 0.02, size * 0.015, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(cx + size * 0.09, cy - size * 0.02, size * 0.015, 0, Math.PI * 2)
      ctx.fill()
      // Nose
      ctx.fillStyle = "#EC4899"
      ctx.beginPath()
      ctx.moveTo(cx, cy + size * 0.08)
      ctx.lineTo(cx - size * 0.03, cy + size * 0.12)
      ctx.lineTo(cx + size * 0.03, cy + size * 0.12)
      ctx.fill()
      // Mouth
      ctx.strokeStyle = "#1a1a2e"
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(cx, cy + size * 0.12)
      ctx.quadraticCurveTo(cx - size * 0.08, cy + size * 0.2, cx - size * 0.12, cy + size * 0.15)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx, cy + size * 0.12)
      ctx.quadraticCurveTo(cx + size * 0.08, cy + size * 0.2, cx + size * 0.12, cy + size * 0.15)
      ctx.stroke()
      // Whiskers
      ctx.strokeStyle = "#1a1a2e"
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(cx - size * 0.15, cy + size * 0.08)
      ctx.lineTo(cx - size * 0.35, cy + size * 0.05)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx - size * 0.15, cy + size * 0.12)
      ctx.lineTo(cx - size * 0.35, cy + size * 0.14)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx + size * 0.15, cy + size * 0.08)
      ctx.lineTo(cx + size * 0.35, cy + size * 0.05)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx + size * 0.15, cy + size * 0.12)
      ctx.lineTo(cx + size * 0.35, cy + size * 0.14)
      ctx.stroke()
    }
  },
  {
    name: "Cupcake",
    nameEn: "Cupcake",
    draw: (ctx: CanvasRenderingContext2D, size: number) => {
      const cx = size / 2, cy = size / 2
      // Wrapper
      ctx.fillStyle = "#EC4899"
      ctx.beginPath()
      ctx.moveTo(cx - size * 0.25, cy + size * 0.05)
      ctx.lineTo(cx - size * 0.2, cy + size * 0.35)
      ctx.lineTo(cx + size * 0.2, cy + size * 0.35)
      ctx.lineTo(cx + size * 0.25, cy + size * 0.05)
      ctx.closePath()
      ctx.fill()
      // Wrapper lines
      ctx.strokeStyle = "#DB2777"
      ctx.lineWidth = 2
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath()
        ctx.moveTo(cx + i * size * 0.08, cy + size * 0.05)
        ctx.lineTo(cx + i * size * 0.065, cy + size * 0.35)
        ctx.stroke()
      }
      // Frosting
      ctx.fillStyle = "#A855F7"
      ctx.beginPath()
      ctx.moveTo(cx - size * 0.28, cy + size * 0.05)
      ctx.quadraticCurveTo(cx - size * 0.3, cy - size * 0.1, cx - size * 0.15, cy - size * 0.1)
      ctx.quadraticCurveTo(cx - size * 0.1, cy - size * 0.25, cx, cy - size * 0.2)
      ctx.quadraticCurveTo(cx + size * 0.1, cy - size * 0.25, cx + size * 0.15, cy - size * 0.1)
      ctx.quadraticCurveTo(cx + size * 0.3, cy - size * 0.1, cx + size * 0.28, cy + size * 0.05)
      ctx.closePath()
      ctx.fill()
      // Cherry
      ctx.fillStyle = "#EF4444"
      ctx.beginPath()
      ctx.arc(cx, cy - size * 0.22, size * 0.08, 0, Math.PI * 2)
      ctx.fill()
      // Cherry stem
      ctx.strokeStyle = "#22C55E"
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(cx, cy - size * 0.3)
      ctx.quadraticCurveTo(cx + size * 0.05, cy - size * 0.38, cx + size * 0.08, cy - size * 0.35)
      ctx.stroke()
      // Cherry shine
      ctx.fillStyle = "#FFFFFF"
      ctx.beginPath()
      ctx.arc(cx - size * 0.025, cy - size * 0.24, size * 0.02, 0, Math.PI * 2)
      ctx.fill()
    }
  },
  {
    name: "Arc-en-ciel",
    nameEn: "Rainbow",
    draw: (ctx: CanvasRenderingContext2D, size: number) => {
      const cx = size / 2, cy = size * 0.65
      const colors = ["#EF4444", "#F97316", "#FBBF24", "#22C55E", "#06B6D4", "#8B5CF6"]
      const baseRadius = size * 0.45
      const bandWidth = size * 0.06
      
      colors.forEach((color, i) => {
        ctx.strokeStyle = color
        ctx.lineWidth = bandWidth
        ctx.beginPath()
        ctx.arc(cx, cy, baseRadius - i * bandWidth, Math.PI, 0, false)
        ctx.stroke()
      })
      
      // Clouds
      const drawCloud = (x: number, y: number, scale: number) => {
        ctx.fillStyle = "#FFFFFF"
        ctx.beginPath()
        ctx.arc(x, y, size * 0.08 * scale, 0, Math.PI * 2)
        ctx.arc(x + size * 0.06 * scale, y - size * 0.03 * scale, size * 0.06 * scale, 0, Math.PI * 2)
        ctx.arc(x + size * 0.1 * scale, y, size * 0.07 * scale, 0, Math.PI * 2)
        ctx.arc(x - size * 0.05 * scale, y - size * 0.02 * scale, size * 0.05 * scale, 0, Math.PI * 2)
        ctx.fill()
      }
      
      drawCloud(cx - size * 0.35, cy, 1)
      drawCloud(cx + size * 0.35, cy, 1)
    }
  },
  {
    name: "Fleur",
    nameEn: "Flower",
    draw: (ctx: CanvasRenderingContext2D, size: number) => {
      const cx = size / 2, cy = size / 2
      // Stem
      ctx.strokeStyle = "#22C55E"
      ctx.lineWidth = size * 0.04
      ctx.lineCap = "round"
      ctx.beginPath()
      ctx.moveTo(cx, cy + size * 0.1)
      ctx.quadraticCurveTo(cx - size * 0.1, cy + size * 0.25, cx, cy + size * 0.4)
      ctx.stroke()
      // Leaves
      ctx.fillStyle = "#22C55E"
      ctx.beginPath()
      ctx.ellipse(cx - size * 0.12, cy + size * 0.25, size * 0.08, size * 0.04, -Math.PI / 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(cx + size * 0.08, cy + size * 0.32, size * 0.07, size * 0.035, Math.PI / 4, 0, Math.PI * 2)
      ctx.fill()
      // Petals
      const petalColors = ["#EC4899", "#F472B6", "#EC4899", "#F472B6", "#EC4899"]
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = petalColors[i]
        const angle = (i * Math.PI * 2) / 5 - Math.PI / 2
        const px = cx + Math.cos(angle) * size * 0.15
        const py = cy - size * 0.05 + Math.sin(angle) * size * 0.15
        ctx.beginPath()
        ctx.ellipse(px, py, size * 0.12, size * 0.08, angle + Math.PI / 2, 0, Math.PI * 2)
        ctx.fill()
      }
      // Center
      ctx.fillStyle = "#FBBF24"
      ctx.beginPath()
      ctx.arc(cx, cy - size * 0.05, size * 0.1, 0, Math.PI * 2)
      ctx.fill()
      // Center details
      ctx.fillStyle = "#F59E0B"
      for (let i = 0; i < 5; i++) {
        const angle = (i * Math.PI * 2) / 5
        ctx.beginPath()
        ctx.arc(cx + Math.cos(angle) * size * 0.04, cy - size * 0.05 + Math.sin(angle) * size * 0.04, size * 0.015, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  },
  {
    name: "Glace",
    nameEn: "Ice Cream",
    draw: (ctx: CanvasRenderingContext2D, size: number) => {
      const cx = size / 2, cy = size / 2
      // Cone
      ctx.fillStyle = "#D97706"
      ctx.beginPath()
      ctx.moveTo(cx - size * 0.18, cy + size * 0.05)
      ctx.lineTo(cx, cy + size * 0.4)
      ctx.lineTo(cx + size * 0.18, cy + size * 0.05)
      ctx.closePath()
      ctx.fill()
      // Cone pattern
      ctx.strokeStyle = "#B45309"
      ctx.lineWidth = 1.5
      for (let i = 0; i < 4; i++) {
        const y = cy + size * 0.1 + i * size * 0.07
        const w = size * 0.15 - i * size * 0.035
        ctx.beginPath()
        ctx.moveTo(cx - w, y)
        ctx.lineTo(cx + w, y)
        ctx.stroke()
      }
      // Cross pattern
      ctx.beginPath()
      ctx.moveTo(cx - size * 0.12, cy + size * 0.08)
      ctx.lineTo(cx + size * 0.05, cy + size * 0.32)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx + size * 0.12, cy + size * 0.08)
      ctx.lineTo(cx - size * 0.05, cy + size * 0.32)
      ctx.stroke()
      // Ice cream scoops
      ctx.fillStyle = "#F472B6" // Pink scoop
      ctx.beginPath()
      ctx.arc(cx - size * 0.08, cy - size * 0.02, size * 0.12, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#A855F7" // Purple scoop
      ctx.beginPath()
      ctx.arc(cx + size * 0.08, cy - size * 0.02, size * 0.12, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#06B6D4" // Cyan scoop on top
      ctx.beginPath()
      ctx.arc(cx, cy - size * 0.18, size * 0.13, 0, Math.PI * 2)
      ctx.fill()
      // Sprinkles on top scoop
      const sprinkleColors = ["#FBBF24", "#EC4899", "#22C55E", "#FFFFFF"]
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = sprinkleColors[i % sprinkleColors.length]
        const angle = (i / 8) * Math.PI * 2
        const r = size * 0.08
        ctx.beginPath()
        ctx.ellipse(
          cx + Math.cos(angle) * r,
          cy - size * 0.18 + Math.sin(angle) * r * 0.6,
          size * 0.012,
          size * 0.005,
          angle,
          0,
          Math.PI * 2
        )
        ctx.fill()
      }
    }
  },
  {
    name: "Papillon",
    nameEn: "Butterfly",
    draw: (ctx: CanvasRenderingContext2D, size: number) => {
      const cx = size / 2, cy = size / 2
      // Wings
      // Top left wing
      ctx.fillStyle = "#A855F7"
      ctx.beginPath()
      ctx.ellipse(cx - size * 0.18, cy - size * 0.1, size * 0.15, size * 0.2, -Math.PI / 6, 0, Math.PI * 2)
      ctx.fill()
      // Top right wing
      ctx.beginPath()
      ctx.ellipse(cx + size * 0.18, cy - size * 0.1, size * 0.15, size * 0.2, Math.PI / 6, 0, Math.PI * 2)
      ctx.fill()
      // Bottom left wing
      ctx.fillStyle = "#EC4899"
      ctx.beginPath()
      ctx.ellipse(cx - size * 0.15, cy + size * 0.12, size * 0.12, size * 0.15, -Math.PI / 4, 0, Math.PI * 2)
      ctx.fill()
      // Bottom right wing
      ctx.beginPath()
      ctx.ellipse(cx + size * 0.15, cy + size * 0.12, size * 0.12, size * 0.15, Math.PI / 4, 0, Math.PI * 2)
      ctx.fill()
      // Wing patterns
      ctx.fillStyle = "#06B6D4"
      ctx.beginPath()
      ctx.arc(cx - size * 0.2, cy - size * 0.12, size * 0.05, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(cx + size * 0.2, cy - size * 0.12, size * 0.05, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#FBBF24"
      ctx.beginPath()
      ctx.arc(cx - size * 0.15, cy + size * 0.1, size * 0.035, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(cx + size * 0.15, cy + size * 0.1, size * 0.035, 0, Math.PI * 2)
      ctx.fill()
      // Body
      ctx.fillStyle = "#1a1a2e"
      ctx.beginPath()
      ctx.ellipse(cx, cy, size * 0.03, size * 0.18, 0, 0, Math.PI * 2)
      ctx.fill()
      // Head
      ctx.beginPath()
      ctx.arc(cx, cy - size * 0.2, size * 0.045, 0, Math.PI * 2)
      ctx.fill()
      // Antennae
      ctx.strokeStyle = "#1a1a2e"
      ctx.lineWidth = 2
      ctx.lineCap = "round"
      ctx.beginPath()
      ctx.moveTo(cx - size * 0.02, cy - size * 0.23)
      ctx.quadraticCurveTo(cx - size * 0.08, cy - size * 0.35, cx - size * 0.1, cy - size * 0.32)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx + size * 0.02, cy - size * 0.23)
      ctx.quadraticCurveTo(cx + size * 0.08, cy - size * 0.35, cx + size * 0.1, cy - size * 0.32)
      ctx.stroke()
      // Antenna tips
      ctx.fillStyle = "#1a1a2e"
      ctx.beginPath()
      ctx.arc(cx - size * 0.1, cy - size * 0.32, size * 0.02, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(cx + size * 0.1, cy - size * 0.32, size * 0.02, 0, Math.PI * 2)
      ctx.fill()
    }
  },
]
