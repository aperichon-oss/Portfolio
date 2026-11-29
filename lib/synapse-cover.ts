/* The Synapse book cover, drawn on a canvas so the very same artwork is used by
   the 3D book on the desk (as a texture) and by the book that opens (as a page). */

function seeded(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

function goldGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  g.addColorStop(0, "#f8e58c")
  g.addColorStop(0.35, "#c9952c")
  g.addColorStop(0.55, "#fff3b4")
  g.addColorStop(0.8, "#b07a1e")
  g.addColorStop(1, "#f2cf68")
  return g
}

/** Stylised brain (side view) with gyri, in gold foil. */
function drawBrain(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, gold: CanvasGradient) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.strokeStyle = gold
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.shadowColor = "rgba(255, 214, 120, 0.45)"
  ctx.shadowBlur = r * 0.08

  // outline: lobes along the top, flatter base, cerebellum and stem
  ctx.lineWidth = r * 0.06
  ctx.beginPath()
  ctx.moveTo(-r * 0.95, r * 0.15)
  ctx.bezierCurveTo(-r * 1.05, -r * 0.35, -r * 0.75, -r * 0.7, -r * 0.4, -r * 0.72)
  ctx.bezierCurveTo(-r * 0.25, -r * 0.92, r * 0.1, -r * 0.95, r * 0.25, -r * 0.78)
  ctx.bezierCurveTo(r * 0.55, -r * 0.88, r * 0.95, -r * 0.6, r * 0.95, -r * 0.22)
  ctx.bezierCurveTo(r * 1.08, r * 0.08, r * 0.92, r * 0.42, r * 0.62, r * 0.45)
  ctx.bezierCurveTo(r * 0.5, r * 0.62, r * 0.18, r * 0.62, r * 0.05, r * 0.5)
  ctx.bezierCurveTo(-r * 0.2, r * 0.62, -r * 0.6, r * 0.6, -r * 0.78, r * 0.45)
  ctx.bezierCurveTo(-r * 0.9, r * 0.4, -r * 0.95, r * 0.3, -r * 0.95, r * 0.15)
  ctx.stroke()
  // cerebellum
  ctx.beginPath()
  ctx.moveTo(r * 0.35, r * 0.55)
  ctx.bezierCurveTo(r * 0.4, r * 0.82, r * 0.82, r * 0.78, r * 0.78, r * 0.44)
  ctx.stroke()
  // brain stem
  ctx.beginPath()
  ctx.moveTo(r * 0.2, r * 0.6)
  ctx.bezierCurveTo(r * 0.22, r * 0.85, r * 0.15, r * 1.0, r * 0.1, r * 1.1)
  ctx.stroke()

  // gyri
  ctx.lineWidth = r * 0.035
  const folds: [number, number, number, number, number, number, number, number][] = [
    [-0.75, -0.2, -0.55, -0.5, -0.3, -0.25, -0.1, -0.5],
    [-0.1, -0.7, 0.05, -0.45, 0.2, -0.6, 0.35, -0.35],
    [0.4, -0.65, 0.55, -0.4, 0.75, -0.5, 0.8, -0.2],
    [-0.8, 0.15, -0.55, -0.05, -0.4, 0.2, -0.15, 0.05],
    [-0.05, -0.15, 0.15, 0.05, 0.3, -0.15, 0.5, 0.05],
    [0.55, 0.0, 0.7, 0.2, 0.85, 0.05, 0.9, 0.2],
    [-0.65, 0.4, -0.45, 0.25, -0.25, 0.45, 0.0, 0.3],
  ]
  folds.forEach(([x1, y1, cx1, cy1, cx2, cy2, x2, y2]) => {
    ctx.beginPath()
    ctx.moveTo(x1 * r, y1 * r)
    ctx.bezierCurveTo(cx1 * r, cy1 * r, cx2 * r, cy2 * r, x2 * r, y2 * r)
    ctx.stroke()
  })
  // central sulcus
  ctx.beginPath()
  ctx.moveTo(r * 0.1, -r * 0.88)
  ctx.bezierCurveTo(r * 0.0, -r * 0.5, r * 0.25, -r * 0.3, r * 0.1, r * 0.1)
  ctx.stroke()

  // synapse sparks
  ctx.shadowBlur = r * 0.15
  ctx.fillStyle = "#fff6c8"
  ;[[-0.5, -0.35], [0.15, -0.55], [0.6, -0.3], [-0.25, 0.2], [0.35, -0.05]].forEach(([x, y]) => {
    ctx.beginPath()
    ctx.arc(x * r, y * r, r * 0.045, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.restore()
}

export function drawSynapseCover(ctx: CanvasRenderingContext2D, w: number, h: number, subtitle = "Assistant RAG · Thèses") {
  // leather base
  const base = ctx.createRadialGradient(w * 0.35, h * 0.28, w * 0.05, w * 0.5, h * 0.5, w * 0.95)
  base.addColorStop(0, "#7a3120")
  base.addColorStop(0.5, "#52200f")
  base.addColorStop(1, "#2e110a")
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  // leather grain
  for (let i = 0; i < 2600; i++) {
    const x = seeded(i) * w
    const y = seeded(i + 9999) * h
    ctx.fillStyle = seeded(i + 555) > 0.5 ? "rgba(0,0,0,0.12)" : "rgba(255,210,170,0.05)"
    ctx.fillRect(x, y, 1 + seeded(i + 3) * 2, 1 + seeded(i + 7) * 2)
  }
  // worn edges
  const edge = ctx.createLinearGradient(0, 0, w, 0)
  edge.addColorStop(0, "rgba(0,0,0,0.45)")
  edge.addColorStop(0.08, "rgba(0,0,0,0)")
  edge.addColorStop(0.92, "rgba(0,0,0,0)")
  edge.addColorStop(1, "rgba(0,0,0,0.35)")
  ctx.fillStyle = edge
  ctx.fillRect(0, 0, w, h)

  const gold = goldGradient(ctx, 0, 0, w, h)
  ctx.strokeStyle = gold
  // double gilt frame
  ctx.lineWidth = w * 0.012
  ctx.strokeRect(w * 0.06, h * 0.045, w * 0.88, h * 0.91)
  ctx.lineWidth = w * 0.004
  ctx.setLineDash([w * 0.012, w * 0.009])
  ctx.strokeRect(w * 0.085, h * 0.065, w * 0.83, h * 0.87)
  ctx.setLineDash([])
  // corner ornaments
  ctx.fillStyle = gold
  ;[[0.06, 0.045, 1, 1], [0.94, 0.045, -1, 1], [0.94, 0.955, -1, -1], [0.06, 0.955, 1, -1]].forEach(([x, y, sx, sy]) => {
    ctx.save()
    ctx.translate(w * x, h * y)
    ctx.scale(sx, sy)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(w * 0.1, 0)
    ctx.quadraticCurveTo(w * 0.04, w * 0.02, w * 0.03, w * 0.03)
    ctx.quadraticCurveTo(w * 0.02, w * 0.04, 0, w * 0.1)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  })

  // brain
  drawBrain(ctx, w * 0.5, h * 0.38, w * 0.27, goldGradient(ctx, w * 0.2, h * 0.15, w * 0.8, h * 0.6))

  // title
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = `700 ${w * 0.14}px Georgia, "Times New Roman", serif`
  ctx.fillStyle = "rgba(0,0,0,0.55)"
  ctx.fillText("SYNAPSE", w * 0.5 + w * 0.006, h * 0.735 + w * 0.006)
  ctx.fillStyle = goldGradient(ctx, 0, h * 0.68, 0, h * 0.79)
  ctx.fillText("SYNAPSE", w * 0.5, h * 0.735)
  // ornament line
  ctx.strokeStyle = gold
  ctx.lineWidth = w * 0.004
  ctx.beginPath()
  ctx.moveTo(w * 0.28, h * 0.8)
  ctx.lineTo(w * 0.72, h * 0.8)
  ctx.stroke()
  ctx.font = `500 ${w * 0.04}px Georgia, serif`
  ctx.fillStyle = "#e9c46a"
  ctx.fillText(subtitle.toUpperCase(), w * 0.5, h * 0.85)
}

/** Cream page edges seen on the side of the closed book. */
export function drawPageEdges(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#efe0bf"
  ctx.fillRect(0, 0, w, h)
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = `rgba(120,85,40,${0.05 + seeded(y) * 0.12})`
    ctx.fillRect(0, y, w, 1)
  }
}
