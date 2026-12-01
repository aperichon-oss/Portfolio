/* City layout on the real Manhattan grid: blocks, lots, intersections along
   the route. Pure data, generated once. */

import {
  AVENUES,
  FIFTH_X,
  RIVER_X,
  ROAD_W,
  STREET_GAP,
  TRACK_DIRS,
  TRACK_POINTS,
  X1,
  X7,
  Z42,
  Z59,
  avenue,
  nearestIndex,
  streetName,
  streetWidth,
  streetZ,
  type P,
} from "@/app/mario-kart/circuit"
import { rng } from "./textures"

export type Rect = { x0: number; x1: number; z0: number; z1: number }
export type Lot = Rect & { h: number; variant: number; zone: Zone; dist: number; water: boolean; seed: number }
export type Zone = "tsq" | "midtown42" | "row57" | "first" | "tudor" | "theater" | "midtown"

export const SIDEWALK = 2.4
export const PARK_EDGE = Z59 - ROAD_W / 2 - 3.2 // Central Park wall (a parking lane for the carriages in between)
export const PARK_EAST = FIFTH_X - 5

const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0
export const rect = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) })

const park = avenue("Park Av").x
const lex = avenue("Lexington Av").x
const madison = avenue("Madison Av").x
const sixth = avenue("6 Av").x

/** Footprints reserved for landmarks and open spaces (no generic building there). */
export const RESERVED = {
  bryantPark: rect(sixth + 5, FIFTH_X - 5, streetZ(42) + 7, streetZ(40) - 3),
  grandCentral: rect(madison + 4.5, lex - 4.5, -7, streetZ(45) + 3),
  chrysler: rect(lex + 4.5, lex + 20, -7, streetZ(43) + 3),
  oneTimesSquare: rect(-21, -9.4, -9.4, streetZ(43) + 3),
  tsqPlaza: rect(-24, -7, streetZ(43) + 3, streetZ(47) - 3),
  tsqWest: rect(-37, -24, streetZ(43) + 3, streetZ(47) - 3),
  bankOfAmerica: rect(sixth + 5, sixth + 22, -7, streetZ(43) + 3),
  un: rect(X1 + ROAD_W / 2, RIVER_X, -7, streetZ(48) + 3),
  rock: rect(sixth + 14, sixth + 40, streetZ(49) - 3, streetZ(50) + 3),
  carnegie: rect(7, 26, streetZ(56) - 3, streetZ(57) + 4.5),
  cpt: rect(-26, -9.4, streetZ(57) - 4.5, streetZ(58) + 3),
  w57: rect(30, 40, streetZ(56) - 3, streetZ(57) + 4.5),
  one57: rect(44, 60, streetZ(57) - 4.5, streetZ(58) + 3),
  park432: rect(park + 6, park + 16, streetZ(56) - 3, streetZ(57) + 4.5),
  plaza: rect(FIFTH_X - 32, FIFTH_X - 5, streetZ(58) - 3, Z59 + 7),
  gm: rect(FIFTH_X + 5, FIFTH_X + 34, streetZ(58) - 3, Z59 + 7),
  tudorBridge: rect(320, 332, -8, 8),
  queensboro: rect(250, RIVER_X, streetZ(60) + 3, Z59 - ROAD_W / 2),
}


export function distToRoute(x: number, z: number) {
  const dx = Math.max(X7 - x, 0, x - X1)
  const dz = Math.max(Z59 - z, 0, z - Z42)
  if (dx > 0 || dz > 0) return Math.hypot(dx, dz)
  return Math.min(x - X7, X1 - x, z - Z59, Z42 - z)
}
const rectDist = (r: Rect) => Math.min(...[[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1], [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2]].map(([x, z]) => distToRoute(x, z)))

function zoneOf(x: number, z: number): Zone {
  if (x > 285 && z > -32 && z < 40) return "tudor"
  if (x > -64 && x < 50 && z > streetZ(47.5) && z < 22) return "tsq"
  if (z < streetZ(55.5)) return "row57"
  if (x > 280) return "first"
  if (z > -60 && z < 44) return "midtown42"
  if (x < 50) return "theater"
  return "midtown"
}

const ZONE_STYLE: Record<Zone, { h: [number, number]; tall: number; tallH: [number, number]; variants: number[] }> = {
  tsq: { h: [44, 80], tall: 0.15, tallH: [90, 120], variants: [3, 6, 4, 2, 6] },
  midtown42: { h: [26, 56], tall: 0.08, tallH: [70, 92], variants: [5, 3, 2, 6, 4] },
  row57: { h: [34, 80], tall: 0.1, tallH: [95, 125], variants: [3, 4, 5, 2, 7] },
  first: { h: [18, 40], tall: 0.14, tallH: [52, 72], variants: [0, 7, 1, 2, 0] },
  tudor: { h: [34, 50], tall: 0, tallH: [0, 0], variants: [0, 0, 1, 7] },
  theater: { h: [22, 52], tall: 0.1, tallH: [64, 90], variants: [0, 1, 2, 7, 5] },
  midtown: { h: [26, 64], tall: 0.12, tallH: [76, 110], variants: [2, 3, 5, 6, 0, 4] },
}

/* ------------------------------------------------------------------ */
/* Blocks and lots                                                     */
/* ------------------------------------------------------------------ */

export function buildCity() {
  const blocks: Rect[] = []
  const lots: Lot[] = []
  const avs = [...AVENUES, { name: "river", x: RIVER_X, w: 0 }].sort((a, b) => a.x - b.x)
  const reserved = Object.values(RESERVED)
  const r = rng(42)
  for (let a = 0; a < avs.length - 1; a++) {
    for (let n = 33; n <= 64; n++) {
      const blk = rect(avs[a].x + avs[a].w / 2, avs[a + 1].x - avs[a + 1].w / 2, streetZ(n + 1) + streetWidth(n + 1) / 2, streetZ(n) - streetWidth(n) / 2)
      if (n === 59 && blk.x1 <= PARK_EAST + 6) continue // Central Park
      if (n >= 59 && blk.x1 <= PARK_EAST + 6) continue
      if (rectDist(blk) > 100) continue
      if (overlaps(blk, RESERVED.un)) {
        blocks.push(blk)
        continue
      }
      blocks.push(blk)
      let x = blk.x0 + SIDEWALK
      const end = blk.x1 - SIDEWALK
      while (end - x > 3) {
        let w = 7 + r() * 8
        if (end - x - w < 6) w = end - x
        const lot = rect(x, x + w - 0.3, blk.z0 + SIDEWALK, blk.z1 - SIDEWALK)
        x += w
        if (lot.z1 - lot.z0 < 3) continue
        if (reserved.some((res) => overlaps(lot, res))) continue
        const cx = (lot.x0 + lot.x1) / 2
        const cz = (lot.z0 + lot.z1) / 2
        const zone = zoneOf(cx, cz)
        const st = ZONE_STYLE[zone]
        const dist = rectDist(lot)
        let h = st.h[0] + r() * (st.h[1] - st.h[0])
        if (r() < st.tall) h = st.tallH[0] + r() * (st.tallH[1] - st.tallH[0])
        if (dist > 40) h *= 1.18
        if (cx > 185 && cx < 300 && cz > -70 && cz < 40) h = Math.min(h, 50) // keep the Chrysler crown in sight
        const variant = st.variants[Math.floor(r() * st.variants.length)]
        lots.push({ ...lot, h, variant, zone, dist, water: [0, 1, 2, 5, 7].includes(variant) && h < 50 && dist < 60 && r() < 0.4, seed: Math.floor(r() * 1e6) })
      }
    }
  }
  return { blocks, lots }
}

/* ------------------------------------------------------------------ */
/* Intersections along the route                                       */
/* ------------------------------------------------------------------ */

export type Crossing = {
  at: P
  index: number
  dir: P // direction of travel
  right: P
  width: number // width of the crossing street
  name: string
  closed: { left: boolean; right: boolean }
}

export function buildCrossings(): Crossing[] {
  const list: Crossing[] = []
  const add = (at: P, width: number, name: string, closed = { left: true, right: true }) => {
    const index = nearestIndex(at)
    const dir = TRACK_DIRS[index]
    list.push({ at: TRACK_POINTS[index], index, dir, right: { x: -dir.z, z: dir.x }, width, name, closed })
  }
  // 42nd St, westbound (Park Av runs over 42nd on the viaduct)
  ;["2 Av", "3 Av", "Lexington Av", "Madison Av", "5 Av", "6 Av"].forEach((n) => add({ x: avenue(n).x, z: Z42 }, avenue(n).w, n))
  // 7th Av, northbound
  for (let n = 43; n <= 58; n++) add({ x: X7, z: streetZ(n) }, streetWidth(n), streetName(n, -1))
  // Central Park South, eastbound: the park closes the north side until 5th Av
  ;["6 Av", "5 Av", "Madison Av", "Park Av", "Lexington Av", "3 Av", "2 Av"].forEach((n) =>
    add({ x: avenue(n).x, z: Z59 }, avenue(n).w, n, { left: avenue(n).x > PARK_EAST, right: true }),
  )
  // 1st Av, southbound (UN on the east side from 48th St)
  for (let n = 58; n >= 43; n--) add({ x: X1, z: streetZ(n) }, streetWidth(n), streetName(n, X1), { left: n > 48, right: true })
  return list
}

/** Police barricades closing every side street (segments on the ground). */
export function buildBarricades(crossings: Crossing[]) {
  const segs: { a: P; b: P }[] = []
  const off = ROAD_W / 2 + 0.5
  crossings.forEach((c) => {
    ;[-1, 1].forEach((side) => {
      if (side === 1 && !c.closed.right) return
      if (side === -1 && !c.closed.left) return
      const base = { x: c.at.x + c.right.x * off * side, z: c.at.z + c.right.z * off * side }
      const h = c.width / 2 + 0.6
      segs.push({ a: { x: base.x - c.dir.x * h, z: base.z - c.dir.z * h }, b: { x: base.x + c.dir.x * h, z: base.z + c.dir.z * h } })
    })
  })
  const H = ROAD_W / 2
  const line = (x0: number, z0: number, x1: number, z1: number) => segs.push({ a: { x: x0, z: z0 }, b: { x: x1, z: z1 } })
  // the streets that carry on past each corner
  line(-H - 0.5, -H, -H - 0.5, H) // 42nd west of 7th
  line(-H, H + 0.5, H, H + 0.5) // 7th south of 42nd
  line(-H - 0.5, Z59 - H, -H - 0.5, Z59 + H) // 59th west of 7th
  line(X1 + H + 0.5, Z59 - H, X1 + H + 0.5, Z59 + H) // 59th east of 1st
  line(X1 - H, Z59 - H - 0.5, X1 + H, Z59 - H - 0.5) // 1st north of 59th
  line(X1 - H, H + 0.5, X1 + H, H + 0.5) // 1st south of 42nd
  line(X1 + H + 0.5, -H, X1 + H + 0.5, H) // 42nd east of 1st
  return segs
}

export const STREET_SPACING = STREET_GAP
