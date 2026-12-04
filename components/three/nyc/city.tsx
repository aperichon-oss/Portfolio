"use client"

/* The generic city: ground, sidewalks, hundreds of buildings merged into a
   handful of draw calls, road markings and street furniture (instanced). */

import { useLayoutEffect, useMemo, useRef } from "react"
import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { CHECKPOINTS, ROAD_W, SAMPLES, TRACK_DIRS, TRACK_POINTS, Z59, type P } from "@/app/mario-kart/circuit"
import { FACADES, canvasTexture, scaleBoxUVs, softDot, streetSign, rng } from "./textures"
import { PARK_EAST, buildBarricades, buildCity, buildCrossings, type Crossing, type Lot, type Rect } from "./layout"

/* ------------------------------------------------------------------ */
/* Instancing helper                                                   */
/* ------------------------------------------------------------------ */

export type Inst = { p: [number, number, number]; r?: [number, number, number]; s?: [number, number, number]; c?: string }

export function Instances({ geometry, material, items }: { geometry: THREE.BufferGeometry; material: THREE.Material; items: Inst[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const o = new THREE.Object3D()
    const color = new THREE.Color()
    items.forEach((it, i) => {
      o.position.set(...it.p)
      o.rotation.set(...(it.r ?? [0, 0, 0]))
      o.scale.set(...(it.s ?? [1, 1, 1]))
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
      if (it.c) mesh.setColorAt(i, color.set(it.c))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items])
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} frustumCulled={false} />
}

const yawOf = (d: P) => Math.atan2(d.x, d.z)

/* ------------------------------------------------------------------ */
/* Buildings                                                           */
/* ------------------------------------------------------------------ */

function pushBoxEdges(out: number[], cx: number, cz: number, w: number, d: number, y0: number, y1: number) {
  const xs = [cx - w / 2, cx + w / 2]
  const zs = [cz - d / 2, cz + d / 2]
  const corners = [
    [xs[0], zs[0]],
    [xs[1], zs[0]],
    [xs[1], zs[1]],
    [xs[0], zs[1]],
  ]
  for (let i = 0; i < 4; i++) {
    const [ax, az] = corners[i]
    const [bx, bz] = corners[(i + 1) % 4]
    out.push(ax, y1, az, bx, y1, bz) // roof outline
    out.push(ax, y0, az, ax, y1, az) // vertical edge
  }
}

export function tiersOf(h: number): [number, number][] {
  if (h > 85) return [[1, 0.5], [0.8, 0.8], [0.58, 1]]
  if (h > 52) return [[1, 0.66], [0.76, 1]]
  return [[1, 1]]
}

function useCityMeshes(lots: Lot[], blocks: Rect[], materials: THREE.Material[]) {
  return useMemo(() => {
    const byVariant: THREE.BufferGeometry[][] = FACADES.map(() => [])
    const roofs: THREE.BufferGeometry[] = []
    const edges: number[] = []
    const tanks: Inst[] = []
    lots.forEach((l) => {
      const w = l.x1 - l.x0
      const d = l.z1 - l.z0
      const cx = (l.x0 + l.x1) / 2
      const cz = (l.z0 + l.z1) / 2
      let y0 = 0
      tiersOf(l.h).forEach(([s, top]) => {
        const tw = w * s
        const td = d * s
        const y1 = l.h * top
        const g = new THREE.BoxGeometry(tw, y1 - y0, td)
        scaleBoxUVs(g, tw, y1 - y0, td, (l.seed % 8) / 8, y0 / 16)
        g.translate(cx, (y0 + y1) / 2, cz)
        byVariant[l.variant].push(g)
        const rg = new THREE.BoxGeometry(tw + 0.5, 0.7, td + 0.5)
        rg.translate(cx, y1 + 0.35, cz)
        roofs.push(rg)
        pushBoxEdges(edges, cx, cz, tw, td, y0, y1)
        y0 = y1
      })
      if (l.water) {
        const r = rng(l.seed)
        tanks.push({ p: [cx + (r() - 0.5) * w * 0.4, l.h + 2.6, cz + (r() - 0.5) * d * 0.3] })
      }
    })
    const slabs = blocks.map((b) => {
      const g = new THREE.BoxGeometry(b.x1 - b.x0, 0.24, b.z1 - b.z0)
      g.translate((b.x0 + b.x1) / 2, 0.12, (b.z0 + b.z1) / 2)
      return g
    })
    const curbs: number[] = []
    blocks.forEach((b) => {
      const c = [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]]
      for (let i = 0; i < 4; i++) curbs.push(c[i][0], 0.25, c[i][1], c[(i + 1) % 4][0], 0.25, c[(i + 1) % 4][1])
    })
    const lines = (arr: number[]) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3))
      return g
    }
    return {
      walls: byVariant.map((list, v) => (list.length ? { geometry: mergeGeometries(list)!, material: materials[v] } : null)),
      roofs: mergeGeometries(roofs)!,
      edges: lines(edges),
      slabs: mergeGeometries(slabs)!,
      curbs: lines(curbs),
      tanks,
    }
  }, [lots, blocks, materials])
}

export function useCityLayout() {
  return useMemo(() => {
    const { blocks, lots } = buildCity()
    const crossings = buildCrossings()
    return { blocks, lots, crossings, barricades: buildBarricades(crossings) }
  }, [])
}

export function CityBlocks({ lots, blocks, ramp, materials }: { lots: Lot[]; blocks: Rect[]; ramp: THREE.Texture; materials: THREE.Material[] }) {
  const m = useCityMeshes(lots, blocks, materials)
  const tankGeo = useMemo(() => new THREE.CylinderGeometry(1.5, 1.5, 2.8, 12), [])
  const tankRoof = useMemo(() => new THREE.ConeGeometry(1.65, 1.2, 12).translate(0, 2, 0), [])
  const tankMat = useMemo(() => new THREE.MeshToonMaterial({ color: "#6b4a3a", gradientMap: ramp }), [ramp])
  const roofMat = useMemo(() => new THREE.MeshToonMaterial({ color: "#2b2840", gradientMap: ramp }), [ramp])
  return (
    <group>
      {m.walls.map((w, i) => (w ? <mesh key={i} geometry={w.geometry} material={w.material} /> : null))}
      <mesh geometry={m.roofs} material={roofMat} />
      <lineSegments geometry={m.edges}>
        <lineBasicMaterial color="#b9a8ff" transparent opacity={0.28} />
      </lineSegments>
      <mesh geometry={m.slabs}>
        <meshToonMaterial color="#47445f" gradientMap={ramp} />
      </mesh>
      <lineSegments geometry={m.curbs}>
        <lineBasicMaterial color="#8e89b3" />
      </lineSegments>
      <Instances geometry={tankGeo} material={tankMat} items={m.tanks} />
      <Instances geometry={tankRoof} material={tankMat} items={m.tanks} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Road surface and markings                                           */
/* ------------------------------------------------------------------ */

function strip(from: number, to: number, y: number, dash?: [number, number]) {
  const pos: number[] = []
  const idx: number[] = []
  for (let i = 0; i < SAMPLES; i++) {
    if (dash && i % dash[0] >= dash[1]) continue
    const k = pos.length / 3
    for (const j of [i, (i + 1) % SAMPLES]) {
      const p = TRACK_POINTS[j]
      const d = TRACK_DIRS[j]
      const r = { x: -d.z, z: d.x }
      pos.push(p.x + r.x * from, y, p.z + r.z * from, p.x + r.x * to, y, p.z + r.z * to)
    }
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function Road({ crossings }: { crossings: Crossing[] }) {
  const g = useMemo(() => {
    const H = ROAD_W / 2
    const crosswalks: THREE.BufferGeometry[] = []
    crossings.forEach((c) => {
      ;[-1, 1].forEach((s) => {
        const along = (c.width / 2 + 1.7) * s
        for (let k = 0; k < 9; k++) {
          const lat = -H + 1 + k * 1.5
          const p = new THREE.PlaneGeometry(0.85, 2.4).rotateX(-Math.PI / 2).rotateY(yawOf(c.dir))
          p.translate(c.at.x + c.dir.x * along + c.right.x * lat, 0.035, c.at.z + c.dir.z * along + c.right.z * lat)
          crosswalks.push(p)
        }
      })
    })
    return {
      road: strip(-H, H, 0.015),
      yellowA: strip(-0.32, -0.16, 0.03),
      yellowB: strip(0.16, 0.32, 0.03),
      laneA: strip(-H / 2 - 0.08, -H / 2 + 0.08, 0.03, [6, 3]),
      laneB: strip(H / 2 - 0.08, H / 2 + 0.08, 0.03, [6, 3]),
      crosswalks: mergeGeometries(crosswalks)!,
    }
  }, [crossings])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[170, -0.02, -200]}>
        <planeGeometry args={[2400, 2400]} />
        <meshLambertMaterial color="#1d1c2e" />
      </mesh>
      <mesh geometry={g.road}>
        <meshLambertMaterial color="#252439" />
      </mesh>
      <mesh geometry={g.yellowA}>
        <meshBasicMaterial color="#e8b93a" />
      </mesh>
      <mesh geometry={g.yellowB}>
        <meshBasicMaterial color="#e8b93a" />
      </mesh>
      <mesh geometry={g.laneA}>
        <meshBasicMaterial color="#c9c7d8" />
      </mesh>
      <mesh geometry={g.laneB}>
        <meshBasicMaterial color="#c9c7d8" />
      </mesh>
      <mesh geometry={g.crosswalks}>
        <meshBasicMaterial color="#d8d6e6" />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Street furniture                                                    */
/* ------------------------------------------------------------------ */

const near = (i: number, crossings: Crossing[], gap: number) =>
  crossings.some((c) => {
    const d = Math.abs(c.index - i)
    return Math.min(d, SAMPLES - d) < gap
  })

export function StreetFurniture({ crossings, barricades, ramp }: { crossings: Crossing[]; barricades: { a: P; b: P }[]; ramp: THREE.Texture }) {
  const data = useMemo(() => {
    const H = ROAD_W / 2
    const r = rng(7)
    // lamps every ~20 units on both sides
    const poles: Inst[] = []
    const heads: Inst[] = []
    const pools: THREE.BufferGeometry[] = []
    for (let i = 0; i < SAMPLES; i += 15) {
      if (near(i, crossings, 7)) continue
      const p = TRACK_POINTS[i]
      const d = TRACK_DIRS[i]
      const right = { x: -d.z, z: d.x }
      const parkSide = Math.abs(p.z - Z59) < 1 && p.x < PARK_EAST - 2
      for (const s of [1, -1]) {
        const off = s === -1 && parkSide ? H + 3.9 : H + 0.8
        const x = p.x + right.x * off * s
        const z = p.z + right.z * off * s
        const yaw = Math.atan2(-right.x * s, -right.z * s)
        poles.push({ p: [x, 3.4, z] })
        heads.push({ p: [x - right.x * s * 1.6, 6.55, z - right.z * s * 1.6], r: [0, yaw, 0] })
        const pool = new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2)
        pool.translate(x - right.x * s * 2.4, 0.04, z - right.z * s * 2.4)
        pools.push(pool)
      }
    }
    // street trees in their little pits, between the lamps (like on 42nd St)
    const trunks: Inst[] = []
    const crowns: Inst[] = []
    const pits: Inst[] = []
    const leaves = ["#2f6b45", "#3a7d4f", "#285c3f", "#4a8a52", "#356f4a"]
    const blocked = (i: number, p: P) => {
      const d = Math.min(i, SAMPLES - i)
      if (d < 10) return true // start / finish arch
      if (CHECKPOINTS.some((c) => Math.abs(c.index - i) < 6)) return true // gates
      if (p.x < 60 && p.z > -128 && p.z < 12) return true // Times Square: screens, plaza
      if (Math.abs(p.z) < 1 && ((p.x > 182 && p.x < 200) || (p.x > 318 && p.x < 334))) return true // bridges
      return false
    }
    for (let i = 7; i < SAMPLES; i += 15) {
      const p = TRACK_POINTS[i]
      if (near(i, crossings, 5) || blocked(i, p)) continue
      const d = TRACK_DIRS[i]
      const right = { x: -d.z, z: d.x }
      const parkSide = Math.abs(p.z - Z59) < 1 && p.x < PARK_EAST - 2
      for (const s of [1, -1]) {
        if (s === -1 && parkSide) continue
        const off = H + 1.55
        const x = p.x + right.x * off * s
        const z = p.z + right.z * off * s
        const sc = 0.85 + r() * 0.35
        trunks.push({ p: [x, 0.25, z], s: [1, sc, 1] })
        crowns.push({ p: [x, 0.25 + 3.4 * sc, z], s: [sc, sc * (0.95 + r() * 0.25), sc], r: [0, r() * 6, 0], c: leaves[Math.floor(r() * leaves.length)] })
        pits.push({ p: [x, 0.255, z] })
      }
    }
    // police barricades
    const boards: Inst[] = []
    const legs: Inst[] = []
    barricades.forEach(({ a, b }) => {
      const len = Math.hypot(b.x - a.x, b.z - a.z)
      const n = Math.max(1, Math.round(len / 2.5))
      const yaw = Math.atan2(b.x - a.x, b.z - a.z)
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n
        const x = a.x + (b.x - a.x) * t
        const z = a.z + (b.z - a.z) * t
        boards.push({ p: [x, 1.05, z], r: [0, yaw + Math.PI / 2, 0] })
        for (const e of [-1, 1]) legs.push({ p: [x + Math.sin(yaw) * e * 1, 0.55, z + Math.cos(yaw) * e * 1], r: [0, yaw + Math.PI / 2, 0] })
      }
    })
    // traffic signals with the street-name blade on the mast arm
    const signalPoles: Inst[] = []
    const arms: Inst[] = []
    const signalHeads: Inst[] = []
    const greens: Inst[] = []
    const signs: { name: string; p: [number, number, number]; yaw: number }[] = []
    crossings.forEach((c) => {
      const base = { x: c.at.x - c.dir.x * (c.width / 2 + 1.6) + c.right.x * (H + 1.3), z: c.at.z - c.dir.z * (c.width / 2 + 1.6) + c.right.z * (H + 1.3) }
      const yaw = yawOf(c.dir)
      signalPoles.push({ p: [base.x, 3.6, base.z] })
      arms.push({ p: [base.x - c.right.x * 3.7, 7, base.z - c.right.z * 3.7], r: [0, yaw, 0] })
      for (const lat of [4.4, 7.1]) {
        const hx = base.x - c.right.x * lat
        const hz = base.z - c.right.z * lat
        signalHeads.push({ p: [hx, 6.2, hz], r: [0, yaw, 0] })
        greens.push({ p: [hx - c.dir.x * 0.26, 5.78, hz - c.dir.z * 0.26] })
      }
      signs.push({ name: c.name, p: [base.x - c.right.x * 2.1, 7.6, base.z - c.right.z * 2.1], yaw: yaw + Math.PI })
    })
    // pedestrians on the sidewalks, a crowd in Times Square
    const bodies: Inst[] = []
    const headsP: Inst[] = []
    const coats = ["#e2574c", "#3d7de0", "#f2c14e", "#8a5cf6", "#2bb59a", "#ececf2", "#ff7aa8", "#34343f", "#c46a2a"]
    const skins = ["#f1c7a5", "#d9a27e", "#a8714e", "#6e4630", "#f6d8bf"]
    for (let i = 0; i < SAMPLES; i += 3) {
      const p = TRACK_POINTS[i]
      const tsq = p.x < 70 && p.z > -125 && p.z < 10
      if (r() > (tsq ? 0.85 : 0.22) || near(i, crossings, 4)) continue
      const d = TRACK_DIRS[i]
      const right = { x: -d.z, z: d.x }
      const s = r() > 0.5 ? 1 : -1
      if (s === -1 && Math.abs(p.z - Z59) < 1 && p.x < PARK_EAST) continue
      const off = H + 1.1 + r() * 1.1
      const x = p.x + right.x * off * s
      const z = p.z + right.z * off * s
      const scale = 0.9 + r() * 0.25
      bodies.push({ p: [x, 0.95 * scale, z], s: [scale, scale, scale], c: coats[Math.floor(r() * coats.length)] })
      headsP.push({ p: [x, 1.75 * scale, z], s: [scale, scale, scale], c: skins[Math.floor(r() * skins.length)] })
    }
    // taxis waiting behind the barricades
    const taxis: Inst[] = []
    crossings.forEach((c, k) => {
      if (k % 2) return
      const s = k % 4 === 0 ? 1 : -1
      if ((s === 1 && !c.closed.right) || (s === -1 && !c.closed.left)) return
      const off = H + 5 + (k % 3) * 2
      const x = c.at.x + c.right.x * off * s + c.dir.x * (c.width > 8 ? 1.8 : 0)
      const z = c.at.z + c.right.z * off * s + c.dir.z * (c.width > 8 ? 1.8 : 0)
      taxis.push({ p: [x, 0, z], r: [0, Math.atan2(-c.right.x * s, -c.right.z * s), 0] })
    })
    return { trunks, crowns, pits, poles, heads, pools: mergeGeometries(pools)!, boards, legs, signalPoles, arms, signalHeads, greens, signs, bodies, headsP, taxis }
  }, [crossings, barricades])

  const geo = useMemo(
    () => ({
      pole: new THREE.CylinderGeometry(0.09, 0.14, 6.8, 6),
      treeTrunk: new THREE.CylinderGeometry(0.1, 0.15, 2.6, 6).translate(0, 1.3, 0),
      treeCrown: new THREE.IcosahedronGeometry(1.25, 1),
      treePit: new THREE.PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2),
      lampHead: new THREE.CylinderGeometry(0.55, 0.25, 0.35, 10),
      board: new THREE.BoxGeometry(2.2, 0.34, 0.07),
      leg: new THREE.BoxGeometry(0.07, 1.1, 0.55),
      signalPole: new THREE.CylinderGeometry(0.13, 0.17, 7.4, 8),
      arm: new THREE.BoxGeometry(0.12, 0.12, 7.6).rotateY(Math.PI / 2),
      signalHead: new THREE.BoxGeometry(0.42, 1.25, 0.36),
      green: new THREE.SphereGeometry(0.13, 8, 8),
      body: new THREE.CapsuleGeometry(0.26, 0.75, 3, 8),
      head: new THREE.SphereGeometry(0.2, 8, 8),
      taxiBody: new THREE.BoxGeometry(1.9, 0.8, 4.4).translate(0, 0.72, 0),
      taxiTop: new THREE.BoxGeometry(1.65, 0.58, 2.2).translate(0, 1.4, -0.2),
      taxiSign: new THREE.BoxGeometry(0.7, 0.24, 0.2).translate(0, 1.82, -0.2),
    }),
    [],
  )
  const mat = useMemo(() => {
    const boardTex = canvasTexture(256, 40, (ctx) => {
      ctx.fillStyle = "#1f4fb5"
      ctx.fillRect(0, 0, 256, 40)
      ctx.fillStyle = "#f2f4ff"
      ctx.font = '800 19px "Arial Narrow", Arial, sans-serif'
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.fillText("POLICE LINE · DO NOT CROSS", 128, 21)
    })
    return {
      metal: new THREE.MeshToonMaterial({ color: "#3b3f52", gradientMap: ramp }),
      bark: new THREE.MeshToonMaterial({ color: "#4a3428", gradientMap: ramp }),
      leaves: new THREE.MeshToonMaterial({ gradientMap: ramp, emissive: "#ffcf86", emissiveIntensity: 0.05 }),
      pit: new THREE.MeshBasicMaterial({ color: "#241c22" }),
      lampHead: new THREE.MeshBasicMaterial({ color: "#ffe2a8" }),
      pool: new THREE.MeshBasicMaterial({ map: softDot("#ffcf8a"), transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }),
      board: new THREE.MeshToonMaterial({ map: boardTex, gradientMap: ramp, emissive: "#1d3a80", emissiveIntensity: 0.35 }),
      wood: new THREE.MeshToonMaterial({ color: "#1f4fb5", gradientMap: ramp }),
      signal: new THREE.MeshToonMaterial({ color: "#c9a227", gradientMap: ramp }),
      green: new THREE.MeshBasicMaterial({ color: "#3dff9a" }),
      person: new THREE.MeshToonMaterial({ gradientMap: ramp }),
      taxi: new THREE.MeshToonMaterial({ color: "#f7c21a", gradientMap: ramp }),
      glass: new THREE.MeshToonMaterial({ color: "#1b2236", gradientMap: ramp }),
      taxiSign: new THREE.MeshBasicMaterial({ color: "#fff3c4" }),
    }
  }, [ramp])
  const signTextures = useMemo(() => {
    const map = new Map<string, THREE.Texture>()
    data.signs.forEach((s) => {
      if (!map.has(s.name)) map.set(s.name, streetSign(s.name))
    })
    return map
  }, [data.signs])

  return (
    <group>
      <Instances geometry={geo.treeTrunk} material={mat.bark} items={data.trunks} />
      <Instances geometry={geo.treeCrown} material={mat.leaves} items={data.crowns} />
      <Instances geometry={geo.treePit} material={mat.pit} items={data.pits} />
      <Instances geometry={geo.pole} material={mat.metal} items={data.poles} />
      <Instances geometry={geo.lampHead} material={mat.lampHead} items={data.heads} />
      <mesh geometry={data.pools} material={mat.pool} />
      <Instances geometry={geo.board} material={mat.board} items={data.boards} />
      <Instances geometry={geo.leg} material={mat.wood} items={data.legs} />
      <Instances geometry={geo.signalPole} material={mat.metal} items={data.signalPoles} />
      <Instances geometry={geo.arm} material={mat.metal} items={data.arms} />
      <Instances geometry={geo.signalHead} material={mat.signal} items={data.signalHeads} />
      <Instances geometry={geo.green} material={mat.green} items={data.greens} />
      <Instances geometry={geo.body} material={mat.person} items={data.bodies} />
      <Instances geometry={geo.head} material={mat.person} items={data.headsP} />
      <Instances geometry={geo.taxiBody} material={mat.taxi} items={data.taxis} />
      <Instances geometry={geo.taxiTop} material={mat.glass} items={data.taxis} />
      <Instances geometry={geo.taxiSign} material={mat.taxiSign} items={data.taxis} />
      {data.signs.map((s, i) => (
        <mesh key={i} position={s.p} rotation={[0, s.yaw, 0]}>
          <planeGeometry args={[3.6, 0.79]} />
          <meshBasicMaterial map={signTextures.get(s.name)} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}
