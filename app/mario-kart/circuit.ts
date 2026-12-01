/* New York Night Run: circuit data shared by the 3D scene and the page HUD.
   Pure TypeScript (no Three.js), so the page can import it without the 3D bundle.

   The loop follows real Midtown Manhattan streets, driven clockwise:
   from the United Nations on 1st Av into E 42nd St (under the Tudor City bridge,
   past Chrysler / Grand Central and Bryant Park) to Times Square,
   7th Ave north through Times Square to 59th St, Central Park South east past
   The Plaza to 1st Ave, then 1st Ave south past Sutton Place and the United Nations.
   Positions come from the real grid (avenue spacing measured along 42nd St,
   80 m between streets), compressed into game units. */

export type P = { x: number; z: number }

/** Game units per metre: east-west, north-south, and for building heights. */
export const SX = 0.24
export const SZ = 0.3
export const SY = 0.4

export const ROAD_W = 14
export const SAMPLES = 1100
const CORNER_R = 18
export const STREET_GAP = 80 * SZ

/** z of a numbered street (north is -z). 42nd St is z = 0. */
export const streetZ = (n: number) => -(n - 42) * STREET_GAP
const avenueX = (metresEastOf7th: number) => metresEastOf7th * SX

export type Avenue = { name: string; x: number; w: number }
export const AVENUES: Avenue[] = [
  { name: "9 Av", x: avenueX(-488), w: 10 },
  { name: "8 Av", x: avenueX(-244), w: 10 },
  { name: "7 Av", x: 0, w: ROAD_W },
  { name: "6 Av", x: avenueX(280), w: 10 },
  { name: "5 Av", x: avenueX(540), w: 10 },
  { name: "Madison Av", x: avenueX(668), w: 9 },
  { name: "Park Av", x: avenueX(796), w: 12 },
  { name: "Lexington Av", x: avenueX(924), w: 9 },
  { name: "3 Av", x: avenueX(1052), w: 10 },
  { name: "2 Av", x: avenueX(1250), w: 10 },
  { name: "1 Av", x: avenueX(1440), w: ROAD_W },
]
export const avenue = (name: string) => AVENUES.find((a) => a.name === name)!
export const RIVER_X = avenueX(1440 + 235)
export const FIFTH_X = avenue("5 Av").x

export function streetWidth(n: number) {
  if (n === 42 || n === 59) return ROAD_W
  if (n === 34 || n === 57) return 9
  return 6
}
export const streetName = (n: number, x: number) => (n === 59 ? "Central Park S" : `${x < FIFTH_X ? "W" : "E"} ${n} St`)

export const X7 = 0
export const X1 = avenue("1 Av").x
export const Z42 = 0
export const Z59 = streetZ(59)
/** Start / finish on 1st Av, in front of the United Nations (between 43rd and 44th St). */
export const FINISH_Z = streetZ(43.6)

/* ------------------------------------------------------------------ */
/* Centre line                                                         */
/* ------------------------------------------------------------------ */

function unit(a: P, b: P): P {
  const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
  return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }
}

function buildLoop(): P[] {
  const start = { x: X1, z: FINISH_Z }
  const corners = [
    { x: X1, z: Z42 },
    { x: X7, z: Z42 },
    { x: X7, z: Z59 },
    { x: X1, z: Z59 },
  ]
  const pts: P[] = [start]
  corners.forEach((c, i) => {
    const prev = i === 0 ? start : corners[i - 1]
    const next = corners[(i + 1) % corners.length]
    const dIn = unit(prev, c)
    const dOut = unit(c, next)
    const pIn = { x: c.x - dIn.x * CORNER_R, z: c.z - dIn.z * CORNER_R }
    const pOut = { x: c.x + dOut.x * CORNER_R, z: c.z + dOut.z * CORNER_R }
    const centre = { x: pIn.x + dOut.x * CORNER_R, z: pIn.z + dOut.z * CORNER_R }
    const a0 = Math.atan2(pIn.z - centre.z, pIn.x - centre.x)
    let da = Math.atan2(pOut.z - centre.z, pOut.x - centre.x) - a0
    while (da > Math.PI) da -= Math.PI * 2
    while (da < -Math.PI) da += Math.PI * 2
    for (let k = 0; k <= 16; k++) {
      const a = a0 + (da * k) / 16
      pts.push({ x: centre.x + Math.cos(a) * CORNER_R, z: centre.z + Math.sin(a) * CORNER_R })
    }
  })
  pts.push(start)
  return pts
}

function resample(poly: P[], n: number) {
  const cum = [0]
  for (let i = 1; i < poly.length; i++) cum.push(cum[i - 1] + Math.hypot(poly[i].x - poly[i - 1].x, poly[i].z - poly[i - 1].z))
  const total = cum[cum.length - 1]
  const out: P[] = []
  let j = 1
  for (let i = 0; i < n; i++) {
    const d = (i / n) * total
    while (cum[j] < d) j++
    const t = (d - cum[j - 1]) / (cum[j] - cum[j - 1] || 1)
    out.push({ x: poly[j - 1].x + (poly[j].x - poly[j - 1].x) * t, z: poly[j - 1].z + (poly[j].z - poly[j - 1].z) * t })
  }
  return { points: out, length: total }
}

const loop = resample(buildLoop(), SAMPLES)
export const TRACK_POINTS = loop.points
export const TRACK_LENGTH = loop.length
/** Unit direction of travel at each sample. */
export const TRACK_DIRS: P[] = TRACK_POINTS.map((_, i) => unit(TRACK_POINTS[(i - 1 + SAMPLES) % SAMPLES], TRACK_POINTS[(i + 1) % SAMPLES]))

export function nearestIndex(p: P) {
  let best = 0
  let bestD = Infinity
  TRACK_POINTS.forEach((q, i) => {
    const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2
    if (d < bestD) {
      bestD = d
      best = i
    }
  })
  return best
}

/** Real-world metres driven from the finish line to each sample. */
export const METRES: number[] = (() => {
  const out = [0]
  for (let i = 1; i <= SAMPLES; i++) {
    const a = TRACK_POINTS[i - 1]
    const b = TRACK_POINTS[i % SAMPLES]
    out.push(out[i - 1] + Math.hypot((b.x - a.x) / SX, (b.z - a.z) / SZ))
  }
  return out
})()
export const LAP_METRES = METRES[SAMPLES]

/* ------------------------------------------------------------------ */
/* Checkpoints and districts                                           */
/* ------------------------------------------------------------------ */

export const CHECKPOINTS = [
  { place: "Times Square", at: { x: X7, z: streetZ(44.5) } },
  { place: "Central Park South", at: { x: 86, z: Z59 } },
  { place: "Sutton Place", at: { x: X1, z: streetZ(54.5) } },
].map((c) => ({ ...c, index: nearestIndex(c.at) }))

export const CHECKPOINT_FRACTIONS = CHECKPOINTS.map((c) => c.index / SAMPLES)

function districtOf(p: P) {
  const legs = [Math.abs(p.z - Z42), Math.abs(p.x - X7), Math.abs(p.z - Z59), Math.abs(p.x - X1)]
  const leg = legs.indexOf(Math.min(...legs))
  if (leg === 0) {
    if (p.x > 270) return "E 42 St · Tudor City"
    if (p.x > 164) return "E 42 St · Grand Central & Chrysler"
    if (p.x > 40) return "42 St · Bryant Park"
    return "Times Square"
  }
  if (leg === 1) {
    if (p.z > streetZ(47.5)) return "Times Square"
    if (p.z > streetZ(55.5)) return "7 Av · Theater District"
    return "W 57 St · Carnegie Hall"
  }
  if (leg === 2) {
    if (p.x < FIFTH_X - 6) return "Central Park South"
    if (p.x < avenue("Park Av").x) return "5 Av · The Plaza"
    return "E 59 St · Queensboro Bridge"
  }
  if (p.z < streetZ(49.5)) return "1 Av · Sutton Place"
  if (p.z > FINISH_Z + 4) return "E 42 St · Tudor City"
  return "1 Av · United Nations"
}

export const DISTRICT_AT: string[] = TRACK_POINTS.map(districtOf)

/** Time format used on the HUD and the finish screen: 1'21"472. */
export function formatLapTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds - m * 60
  return `${m}'${s.toFixed(3).padStart(6, "0").replace(".", '"')}`
}
