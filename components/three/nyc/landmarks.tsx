"use client"

/* Midtown landmarks along the route, in a simplified illustrated style:
   Chrysler Building, Grand Central + Pershing Square viaduct, One Vanderbilt,
   Bryant Park in winter, One Times Square + TKTS steps, Carnegie Hall and
   Billionaires' Row, Central Park South with its carriages, The Plaza, the
   glass cube on 5th Av, Queensboro Bridge, the United Nations, Tudor City and,
   far away, the Empire State Building. */

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { FIFTH_X, FINISH_Z, RIVER_X, ROAD_W, X1, Z59, avenue, streetZ } from "@/app/mario-kart/circuit"
import { Instances, type Inst } from "./city"
import { PARK_EAST, PARK_EDGE, RESERVED } from "./layout"
import { canvasTexture, facadeMaterial, neonSign, rng, scaleBoxUVs, softDot } from "./textures"

type Tier = [w: number, d: number, y0: number, y1: number]

/**
 * A bridge crossing 42nd St along z, built as ONE solid: its side elevation
 * (z, y) with an arched opening over the road, extruded across its width.
 * No more boxes stacked on top of each other.
 */
function archBridge(width: number, outline: [number, number][], arch: { half: number; spring: number; rise: number }) {
  const shape = new THREE.Shape()
  outline.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)))
  shape.lineTo(arch.half, 0)
  shape.lineTo(arch.half, arch.spring)
  shape.absellipse(0, arch.spring, arch.half, arch.rise, 0, Math.PI, false, 0)
  shape.lineTo(-arch.half, 0)
  shape.closePath()
  const g = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 24 })
  g.rotateY(-Math.PI / 2) // shape x -> world z, extrusion -> world -x
  g.translate(width / 2, 0, 0)
  return g
}

function tierGeometry(tiers: Tier[], offset = 0) {
  return mergeGeometries(
    tiers.map(([w, d, y0, y1]) => {
      const g = new THREE.BoxGeometry(w, y1 - y0, d)
      scaleBoxUVs(g, w, y1 - y0, d, offset, y0 / 16)
      return g.translate(0, (y0 + y1) / 2, 0)
    }),
  )!
}

function tierEdges(tiers: Tier[]) {
  const pos: number[] = []
  tiers.forEach(([w, d, y0, y1]) => {
    const c = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]
    for (let i = 0; i < 4; i++) {
      const [ax, az] = c[i]
      const [bx, bz] = c[(i + 1) % 4]
      pos.push(ax, y1, az, bx, y1, bz, ax, y0, az, ax, y1, az)
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  return g
}

function Tower({ x, z, tiers, material, rotation = 0, edges = true }: { x: number; z: number; tiers: Tier[]; material: THREE.Material; rotation?: number; edges?: boolean }) {
  const geo = useMemo(() => tierGeometry(tiers), [tiers])
  const lines = useMemo(() => tierEdges(tiers), [tiers])
  return (
    <group position={[x, 0, z]} rotation={[0, rotation, 0]}>
      <mesh geometry={geo} material={material} />
      {edges && (
        <lineSegments geometry={lines}>
          <lineBasicMaterial color="#c8b9ff" transparent opacity={0.3} />
        </lineSegments>
      )}
    </group>
  )
}

const center = (r: { x0: number; x1: number; z0: number; z1: number }) => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 })

/* ------------------------------------------------------------------ */
/* Chrysler Building                                                   */
/* ------------------------------------------------------------------ */

function Chrysler({ mats, ramp }: { mats: THREE.Material[]; ramp: THREE.Texture }) {
  const c = center(RESERVED.chrysler)
  const crown = useMemo(() => {
    const draw = (emissive: boolean) => (ctx: CanvasRenderingContext2D) => {
      ctx.fillStyle = emissive ? "#000" : "#a3a8bd"
      ctx.fillRect(0, 0, 256, 128)
      // sunburst of triangular windows
      for (let k = 0; k < 7; k++) {
        const x = 18 + k * 37
        ctx.fillStyle = emissive ? "#fff3d1" : "#fff8e6"
        ctx.beginPath()
        ctx.moveTo(x, 118)
        ctx.lineTo(x + 12, 30)
        ctx.lineTo(x + 24, 118)
        ctx.closePath()
        ctx.fill()
      }
    }
    const map = canvasTexture(256, 128, draw(false))
    const emissiveMap = canvasTexture(256, 128, draw(true))
    return new THREE.MeshToonMaterial({ map, emissiveMap, emissive: "#ffffff", emissiveIntensity: 1.3, gradientMap: ramp })
  }, [ramp])
  const steel = useMemo(() => new THREE.MeshToonMaterial({ color: "#d9ddf0", emissive: "#bfc6ff", emissiveIntensity: 0.45, gradientMap: ramp }), [ramp])
  const tiers = useMemo<Tier[]>(() => [[14, 10.5, 0, 22], [11, 10.5, 22, 64]], [])
  const crownTiers = [10.2, 8.4, 6.6, 4.8, 3.2]
  return (
    <group>
      <Tower x={c.x} z={c.z} tiers={tiers} material={mats[5]} />
      <group position={[c.x, 64, c.z]}>
        {crownTiers.map((s, i) => (
          <group key={i} position={[0, i * 3.3, 0]}>
            <mesh position={[0, 1.65, 0]} material={crown}>
              <boxGeometry args={[s, 3.3, s]} />
            </mesh>
            {[0, 1, 2, 3].map((f) => (
              <mesh key={f} rotation={[0, (f * Math.PI) / 2, 0]} position={[Math.sin((f * Math.PI) / 2) * (s / 2 + 0.06), 0.2, Math.cos((f * Math.PI) / 2) * (s / 2 + 0.06)]} material={steel}>
                <torusGeometry args={[s / 2 - 0.25, 0.22, 6, 18, Math.PI]} />
              </mesh>
            ))}
          </group>
        ))}
        <mesh position={[0, 16.5 + 8, 0]} material={steel}>
          <coneGeometry args={[1, 16, 8]} />
        </mesh>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Grand Central, the viaduct over 42nd, MetLife and One Vanderbilt    */
/* ------------------------------------------------------------------ */

function GrandCentral({ mats, ramp }: { mats: THREE.Material[]; ramp: THREE.Texture }) {
  const park = avenue("Park Av").x
  const facade = useMemo(() => {
    const W = 512
    const H = 384
    const draw = (emissive: boolean) => (ctx: CanvasRenderingContext2D) => {
      ctx.fillStyle = emissive ? "#000" : "#9c8f86"
      ctx.fillRect(0, 0, W, H)
      if (!emissive) {
        ctx.fillStyle = "#b5a89c"
        for (const x of [60, 84, 196, 220, 292, 316, 428, 452]) ctx.fillRect(x - 8, 120, 16, 230) // paired columns
        ctx.fillRect(0, 100, W, 18) // cornice
        ctx.fillRect(0, 350, W, 10)
      }
      // three great arched windows
      for (const cx of [140, 256, 372]) {
        ctx.fillStyle = emissive ? "#ffcf7a" : "#ffd98f"
        ctx.beginPath()
        ctx.moveTo(cx - 44, 345)
        ctx.lineTo(cx - 44, 175)
        ctx.arc(cx, 175, 44, Math.PI, 0)
        ctx.lineTo(cx + 44, 345)
        ctx.closePath()
        ctx.fill()
        ctx.strokeStyle = emissive ? "#000" : "#6c5a48"
        ctx.lineWidth = 3
        for (let k = 1; k < 4; k++) {
          ctx.beginPath()
          ctx.moveTo(cx - 44 + k * 22, 140)
          ctx.lineTo(cx - 44 + k * 22, 345)
          ctx.stroke()
        }
        for (let y = 190; y < 345; y += 30) {
          ctx.beginPath()
          ctx.moveTo(cx - 44, y)
          ctx.lineTo(cx + 44, y)
          ctx.stroke()
        }
      }
      // the clock and the statues above it
      ctx.fillStyle = emissive ? "#ffe9a8" : "#fff0c2"
      ctx.beginPath()
      ctx.arc(256, 62, 26, 0, Math.PI * 2)
      ctx.fill()
      if (!emissive) {
        ctx.strokeStyle = "#5a4630"
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(256, 62)
        ctx.lineTo(256, 44)
        ctx.moveTo(256, 62)
        ctx.lineTo(270, 66)
        ctx.stroke()
        ctx.fillStyle = "#6f6a5e"
        ctx.beginPath()
        ctx.ellipse(205, 60, 26, 40, -0.3, 0, Math.PI * 2)
        ctx.ellipse(307, 60, 26, 40, 0.3, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    return new THREE.MeshToonMaterial({
      map: canvasTexture(W, H, draw(false)),
      emissiveMap: canvasTexture(W, H, draw(true)),
      emissive: "#ffffff",
      emissiveIntensity: 1,
      gradientMap: ramp,
    })
  }, [ramp])
  const stone = useMemo(() => new THREE.MeshToonMaterial({ color: "#8a7f7a", gradientMap: ramp }), [ramp])
  const deck = useMemo(() => new THREE.MeshToonMaterial({ color: "#6f6680", gradientMap: ramp }), [ramp])
  const gctMaterials = useMemo(() => [stone, stone, stone, stone, facade, stone], [stone, facade])
  const metlife = useMemo<Tier[]>(() => [[34, 12, 0, 98]], [])
  const vanderbilt = useMemo<Tier[]>(() => [[10, 15, 0, 64], [8.8, 13, 64, 100], [7.4, 10.5, 100, 132], [5.6, 7.5, 132, 156]], [])
  const lamp = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), [])
  const viaduct = useMemo(
    () =>
      archBridge(
        13,
        [
          [-9.5, 0],
          [-9.5, 8.6],
          [17.5, 8.6],
          [58, 0.3],
          [58, 0],
        ],
        { half: 8.5, spring: 4.4, rise: 3 },
      ),
    [],
  )
  return (
    <group>
      {/* terminal, facade on 42nd St */}
      <mesh position={[park, 12, -9.6 - 15]} material={gctMaterials}>
        <boxGeometry args={[30, 24, 30]} />
      </mesh>
      <mesh position={[park, 25.5, -26]} material={stone}>
        <boxGeometry args={[22, 3, 24]} />
      </mesh>
      {/* Pershing Square viaduct: Park Av flies over 42nd St, then ramps down Park Av South */}
      <group position={[park, 0, 0]}>
        <mesh geometry={viaduct} material={deck} />
        {[-6.3, 6.3].map((x) => (
          <mesh key={x} position={[x, 9.1, 4]} material={stone}>
            <boxGeometry args={[0.5, 1, 27]} />
          </mesh>
        ))}
        {[-6.3, 6.3].map((x) => (
          <group key={x} position={[x, 10.6, -2 + (x > 0 ? 6 : 0)]}>
            <mesh material={stone}>
              <cylinderGeometry args={[0.1, 0.1, 2.2, 6]} />
            </mesh>
            <mesh position={[0, 1.3, 0]} material={lamp}>
              <sphereGeometry args={[0.35, 10, 10]} />
            </mesh>
          </group>
        ))}
      </group>
      <Tower x={park} z={-60} tiers={metlife} material={mats[6]} />
      <mesh position={[park, 99, -60]}>
        <boxGeometry args={[34.4, 1.2, 12.4]} />
        <meshBasicMaterial color="#fff2cf" />
      </mesh>
      <Tower x={avenue("Madison Av").x + 10} z={-20} tiers={vanderbilt} material={mats[4]} />
      <mesh position={[avenue("Madison Av").x + 10, 166, -20]}>
        <cylinderGeometry args={[0.3, 0.6, 20, 6]} />
        <meshBasicMaterial color="#e8ecff" />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Bryant Park winter village + the library + a glass tower            */
/* ------------------------------------------------------------------ */

function ChristmasTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const lights = useMemo(() => {
    const r = rng(9)
    const pos: number[] = []
    const col: number[] = []
    const palette = [new THREE.Color("#ff4d6d"), new THREE.Color("#ffd166"), new THREE.Color("#7bdff2"), new THREE.Color("#ffffff")]
    for (let i = 0; i < 160; i++) {
      const y = r() * 14
      const rad = (1 - y / 15) * 5.2 + 0.2
      const a = r() * Math.PI * 2
      pos.push(Math.cos(a) * rad, y + 1, Math.sin(a) * rad)
      const c = palette[i % palette.length]
      col.push(c.r, c.g, c.b)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3))
    return g
  }, [])
  const dot = useMemo(() => softDot(), [])
  return (
    <group position={position} scale={scale}>
      {[0, 1, 2].map((k) => (
        <mesh key={k} position={[0, 4 + k * 4.2, 0]}>
          <coneGeometry args={[6 - k * 1.6, 7, 10]} />
          <meshToonMaterial color={k % 2 ? "#1f5a3a" : "#1a4d33"} />
        </mesh>
      ))}
      <points geometry={lights}>
        <pointsMaterial map={dot} vertexColors size={0.9} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
      <mesh position={[0, 16.6, 0]}>
        <octahedronGeometry args={[0.9]} />
        <meshBasicMaterial color="#ffe27a" />
      </mesh>
    </group>
  )
}

function BryantPark({ mats, ramp }: { mats: THREE.Material[]; ramp: THREE.Texture }) {
  const p = RESERVED.bryantPark
  const lib = { x0: FIFTH_X - 22, x1: p.x1 }
  const trees = useMemo(() => {
    const r = rng(12)
    const list: Inst[] = []
    for (let i = 0; i < 26; i++) {
      const x = p.x0 + 3 + r() * (lib.x0 - p.x0 - 6)
      const z = p.z0 + 3 + r() * (p.z1 - p.z0 - 6)
      if (Math.hypot(x - (p.x0 + 18), z - (p.z0 + 20)) < 9) continue
      list.push({ p: [x, 0, z], s: [1, 0.9 + r() * 0.5, 1] })
    }
    return list
  }, [p, lib.x0])
  const trunk = useMemo(() => new THREE.CylinderGeometry(0.2, 0.3, 4, 6).translate(0, 2, 0), [])
  const crown = useMemo(() => new THREE.IcosahedronGeometry(2.4, 0).translate(0, 5, 0), [])
  const bark = useMemo(() => new THREE.MeshToonMaterial({ color: "#3a2a2a", gradientMap: ramp }), [ramp])
  const leaves = useMemo(() => new THREE.MeshToonMaterial({ color: "#2c4a3c", gradientMap: ramp, emissive: "#ffcf86", emissiveIntensity: 0.06 }), [ramp])
  const libTiers = useMemo<Tier[]>(() => [[lib.x1 - lib.x0, p.z1 - p.z0 - 6, 0, 15]], [lib.x0, lib.x1, p.z0, p.z1])
  const booths = [0, 1, 2, 3, 4, 5]
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(p.x0 + lib.x0) / 2, 0.27, (p.z0 + p.z1) / 2]}>
        <planeGeometry args={[lib.x0 - p.x0, p.z1 - p.z0]} />
        <meshToonMaterial color="#2a3a3a" gradientMap={ramp} />
      </mesh>
      {/* skating rink */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[p.x0 + 18, 0.3, p.z0 + 20]}>
        <planeGeometry args={[16, 10]} />
        <meshBasicMaterial color="#9fd8ff" transparent opacity={0.55} />
      </mesh>
      <ChristmasTree position={[p.x0 + 18, 0.3, p.z0 + 12]} scale={0.8} />
      {booths.map((k) => (
        <group key={k} position={[p.x0 + 4 + k * 5, 0.3, p.z1 - 4]}>
          <mesh position={[0, 1.2, 0]}>
            <boxGeometry args={[3.6, 2.4, 2.6]} />
            <meshToonMaterial color="#3a5a8a" gradientMap={ramp} emissive="#ffcf86" emissiveIntensity={0.18} />
          </mesh>
          <mesh position={[0, 2.9, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[2.7, 1.4, 4]} />
            <meshToonMaterial color={k % 2 ? "#b3283d" : "#e8e4f2"} gradientMap={ramp} />
          </mesh>
        </group>
      ))}
      <Instances geometry={trunk} material={bark} items={trees} />
      <Instances geometry={crown} material={leaves} items={trees} />
      <Tower x={(lib.x0 + lib.x1) / 2} z={(p.z0 + p.z1) / 2 + 3} tiers={libTiers} material={mats[5]} />
      {/* glass tower with a spire at 6th Av */}
      <Tower x={center(RESERVED.bankOfAmerica).x} z={center(RESERVED.bankOfAmerica).z} tiers={[[15, 10, 0, 98], [11, 8, 98, 136]]} material={mats[3]} />
      <mesh position={[center(RESERVED.bankOfAmerica).x, 150, center(RESERVED.bankOfAmerica).z]}>
        <cylinderGeometry args={[0.25, 0.7, 28, 6]} />
        <meshBasicMaterial color="#dfe6ff" />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Times Square: One Times Square, the ball, the red steps             */
/* ------------------------------------------------------------------ */

function TimesSquare({ mats, ramp }: { mats: THREE.Material[]; ramp: THREE.Texture }) {
  const ots = RESERVED.oneTimesSquare
  const c = center(ots)
  const plaza = RESERVED.tsqPlaza
  const ball = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const m = ball.current?.material as THREE.MeshBasicMaterial | undefined
    if (m) m.color.setHSL((clock.getElapsedTime() * 0.08) % 1, 0.8, 0.65)
    if (ball.current) ball.current.rotation.y = clock.getElapsedTime() * 0.4
  })
  const stepsZ0 = streetZ(46) - 3.5
  return (
    <group>
      <Tower x={c.x} z={c.z} tiers={[[ots.x1 - ots.x0, ots.z1 - ots.z0, 0, 52]]} material={mats[6]} />
      <mesh position={[c.x, 56, c.z]}>
        <cylinderGeometry args={[0.25, 0.25, 8, 6]} />
        <meshToonMaterial color="#9aa0b8" gradientMap={ramp} />
      </mesh>
      <mesh ref={ball} position={[c.x, 60.5, c.z]}>
        <icosahedronGeometry args={[1.9, 1]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      {/* pedestrian plaza with the red TKTS steps */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(plaza.x0 + plaza.x1) / 2, 0.27, (plaza.z0 + plaza.z1) / 2]}>
        <planeGeometry args={[plaza.x1 - plaza.x0, plaza.z1 - plaza.z0]} />
        <meshToonMaterial color="#3a3050" gradientMap={ramp} />
      </mesh>
      {Array.from({ length: 9 }, (_, k) => (
        <mesh key={k} position={[-15.5, 0.27 + (0.42 * (k + 1)) / 2, stepsZ0 - k * 1.4]}>
          <boxGeometry args={[11, 0.42 * (k + 1), 1.4]} />
          <meshBasicMaterial color={k % 2 ? "#ff2d55" : "#e0193f"} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Carnegie Hall and Billionaires' Row                                 */
/* ------------------------------------------------------------------ */

function FiftySeventh({ mats }: { mats: THREE.Material[] }) {
  const ch = RESERVED.carnegie
  const marquee = useMemo(() => neonSign("CARNEGIE HALL", "#ffcf7a", 1024, 160), [])
  const cpt = center(RESERVED.cpt)
  const w57 = center(RESERVED.w57)
  const o57 = center(RESERVED.one57)
  const p432 = center(RESERVED.park432)
  return (
    <group>
      <Tower x={(ch.x0 + 2.4 + ch.x1) / 2} z={(ch.z0 + ch.z1) / 2} tiers={[[ch.x1 - ch.x0 - 2.4, ch.z1 - ch.z0 - 3, 0, 26]]} material={mats[7]} />
      <mesh position={[ch.x0 + 2.25, 8, (ch.z0 + ch.z1) / 2]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[11, 1.7]} />
        <meshBasicMaterial map={marquee} transparent toneMapped={false} />
      </mesh>
      {/* Central Park Tower, 111 W 57th (the slender one), One57, 432 Park */}
      <Tower x={cpt.x} z={cpt.z} tiers={[[13, 12, 0, 40], [9, 9, 40, 178]]} material={mats[3]} />
      <Tower x={w57.x} z={w57.z} tiers={[[6.5, 11, 0, 122], [5.4, 9, 122, 140], [4.2, 7, 140, 154], [2.8, 4.4, 154, 166], [1.4, 2.2, 166, 174]]} material={mats[7]} />
      <Tower x={o57.x} z={o57.z} tiers={[[12, 12, 0, 62], [10, 10, 62, 98], [8, 8, 98, 122]]} material={mats[3]} />
      <Tower x={p432.x} z={p432.z} tiers={[[8.5, 8.5, 0, 170]]} material={mats[8]} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Central Park South                                                  */
/* ------------------------------------------------------------------ */

function Carriage({ x, z, horse }: { x: number; z: number; horse: string }) {
  return (
    <group position={[x, 0, z]} rotation={[0, Math.PI / 2, 0]}>
      {/* carriage */}
      <mesh position={[0, 1.35, -1.2]}>
        <boxGeometry args={[1.4, 0.9, 2.2]} />
        <meshToonMaterial color="#17151f" />
      </mesh>
      <mesh position={[0, 1.95, -1.9]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.75, 0.75, 1.42, 12, 1, false, 0, Math.PI]} />
        <meshToonMaterial color="#26232f" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 1.85, -0.8]}>
        <boxGeometry args={[1.2, 0.35, 0.8]} />
        <meshToonMaterial color="#b3283d" />
      </mesh>
      {[
        [-0.78, -2, 0.7],
        [0.78, -2, 0.7],
        [-0.72, -0.3, 0.5],
        [0.72, -0.3, 0.5],
      ].map(([wx, wz, r], k) => (
        <mesh key={k} position={[wx, r, wz]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[r - 0.06, 0.06, 6, 16]} />
          <meshToonMaterial color="#c9283f" />
        </mesh>
      ))}
      <mesh position={[0, 0.95, 0.8]}>
        <boxGeometry args={[0.9, 0.06, 2]} />
        <meshToonMaterial color="#17151f" />
      </mesh>
      {/* horse */}
      <group position={[0, 0, 2.3]}>
        <mesh position={[0, 1.65, 0]}>
          <boxGeometry args={[0.75, 0.85, 2]} />
          <meshToonMaterial color={horse} />
        </mesh>
        <mesh position={[0, 2.3, 1.05]} rotation={[0.6, 0, 0]}>
          <boxGeometry args={[0.45, 1, 0.45]} />
          <meshToonMaterial color={horse} />
        </mesh>
        <mesh position={[0, 2.65, 1.5]} rotation={[1.3, 0, 0]}>
          <boxGeometry args={[0.38, 0.85, 0.42]} />
          <meshToonMaterial color={horse} />
        </mesh>
        <mesh position={[0, 3.05, 1.3]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshBasicMaterial color="#ff3b5c" />
        </mesh>
        {[
          [-0.25, -0.75],
          [0.25, -0.75],
          [-0.25, 0.75],
          [0.25, 0.75],
        ].map(([lx, lz], k) => (
          <mesh key={k} position={[lx, 0.62, lz]}>
            <boxGeometry args={[0.18, 1.25, 0.18]} />
            <meshToonMaterial color={horse} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function CentralParkSouth({ mats, ramp }: { mats: THREE.Material[]; ramp: THREE.Texture }) {
  const trees = useMemo(() => {
    const r = rng(59)
    const list: Inst[] = []
    for (let x = -110; x < PARK_EAST - 3; x += 7) {
      for (let z = PARK_EDGE - 4; z > PARK_EDGE - 150; z -= 7) {
        if (r() < 0.25) continue
        const s = 0.8 + r() * 0.7
        list.push({ p: [x + (r() - 0.5) * 5, 0, z + (r() - 0.5) * 5], s: [s, s * (0.9 + r() * 0.4), s], c: ["#244a3a", "#2d5a45", "#3a4a3c", "#25423f"][Math.floor(r() * 4)] })
      }
    }
    return list
  }, [])
  const fairy = useMemo(() => {
    const r = rng(60)
    const pos: number[] = []
    trees.forEach((t) => {
      if (t.p[2] < PARK_EDGE - 40) return
      for (let k = 0; k < 6; k++) {
        const a = r() * Math.PI * 2
        const rad = 2.2 * (t.s?.[0] ?? 1)
        pos.push(t.p[0] + Math.cos(a) * rad, 4.6 * (t.s?.[1] ?? 1) + (r() - 0.5) * 3, t.p[2] + Math.sin(a) * rad)
      }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    return g
  }, [trees])
  const trunk = useMemo(() => new THREE.CylinderGeometry(0.22, 0.32, 4, 6).translate(0, 2, 0), [])
  const crown = useMemo(() => new THREE.IcosahedronGeometry(2.6, 0).translate(0, 5.2, 0), [])
  const bark = useMemo(() => new THREE.MeshToonMaterial({ color: "#3a2a2a", gradientMap: ramp }), [ramp])
  const leaves = useMemo(() => new THREE.MeshToonMaterial({ gradientMap: ramp }), [ramp])
  const dot = useMemo(() => softDot("#ffe2a0"), [])
  const plaza = RESERVED.plaza
  const gm = RESERVED.gm
  const hotel = { x0: plaza.x0 + 1.5, x1: plaza.x1 - 8, z0: plaza.z0 + 1, z1: plaza.z1 - 1.5 }
  const hc = center(hotel)
  const fountain = { x: plaza.x1 - 3.8, z: (plaza.z0 + plaza.z1) / 2 }
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(-400 + PARK_EAST) / 2, 0.22, PARK_EDGE - 400]}>
        <planeGeometry args={[PARK_EAST + 400, 800]} />
        <meshToonMaterial color="#1e3329" gradientMap={ramp} />
      </mesh>
      {/* the low stone wall along the park */}
      <mesh position={[(-140 + PARK_EAST) / 2, 0.6, PARK_EDGE - 0.3]}>
        <boxGeometry args={[PARK_EAST + 140, 1.2, 0.6]} />
        <meshToonMaterial color="#7b7690" gradientMap={ramp} />
      </mesh>
      <Instances geometry={trunk} material={bark} items={trees} />
      <Instances geometry={crown} material={leaves} items={trees} />
      <points geometry={fairy}>
        <pointsMaterial map={dot} size={0.7} transparent depthWrite={false} blending={THREE.AdditiveBlending} color="#ffe2a0" />
      </points>
      {[14, 30, 46, 104, 118].map((x, k) => (
        <Carriage key={x} x={x} z={Z59 - ROAD_W / 2 - 1.6} horse={k % 2 ? "#efe9e1" : "#7a4f35"} />
      ))}
      {/* The Plaza: limestone chateau with a green copper roof */}
      <Tower x={hc.x} z={hc.z} tiers={[[hotel.x1 - hotel.x0, hotel.z1 - hotel.z0, 0, 30]]} material={mats[5]} />
      <group position={[hc.x, 33.2, hc.z]} scale={[(hotel.x1 - hotel.x0) / 1.414, 1, (hotel.z1 - hotel.z0) / 1.414]}>
        <mesh rotation={[0, Math.PI / 4, 0]}>
          <cylinderGeometry args={[0.72, 1, 6.4, 4]} />
          <meshToonMaterial color="#4c8a77" gradientMap={ramp} />
        </mesh>
      </group>
      {[-5, 0, 5].map((dx) => (
        <group key={dx} position={[hc.x + dx, 36.4, hc.z]}>
          <mesh position={[0, 2, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 4, 5]} />
            <meshToonMaterial color="#ddd" />
          </mesh>
          <mesh position={[0.65, 3.4, 0]}>
            <planeGeometry args={[1.3, 0.8]} />
            <meshBasicMaterial color={dx === 0 ? "#d9e3ff" : "#c9283f"} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      {/* Pulitzer fountain on Grand Army Plaza */}
      <group position={[fountain.x, 0.25, fountain.z]}>
        {[3, 2, 1.1].map((r, k) => (
          <mesh key={k} position={[0, 0.4 + k * 0.9, 0]}>
            <cylinderGeometry args={[r, r * 1.05, 0.5, 20]} />
            <meshToonMaterial color="#9a96ad" gradientMap={ramp} emissive="#7bdff2" emissiveIntensity={0.12} />
          </mesh>
        ))}
        <mesh position={[0, 3.6, 0]}>
          <capsuleGeometry args={[0.25, 0.9, 3, 8]} />
          <meshToonMaterial color="#c2a14d" gradientMap={ramp} />
        </mesh>
      </group>
      {/* the glass cube on 5th Av and the white tower behind it */}
      <GlassCube x={gm.x0 + 6} z={(gm.z0 + gm.z1) / 2} />
      <Tower x={gm.x0 + 20} z={(gm.z0 + gm.z1) / 2} tiers={[[14, gm.z1 - gm.z0 - 2, 0, 86]]} material={mats[8]} />
    </group>
  )
}

function GlassCube({ x, z }: { x: number; z: number }) {
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(7, 7, 7)), [])
  return (
    <group position={[x, 3.75, z]}>
      <mesh>
        <boxGeometry args={[7, 7, 7]} />
        <meshBasicMaterial color="#cfe6ff" transparent opacity={0.16} depthWrite={false} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color="#ffffff" />
      </lineSegments>
      <mesh position={[0, -3.2, 0]}>
        <cylinderGeometry args={[1.2, 1.2, 0.6, 16]} />
        <meshBasicMaterial color="#e8f2ff" />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Queensboro Bridge and the East River                                */
/* ------------------------------------------------------------------ */

function Queensboro({ ramp }: { ramp: THREE.Texture }) {
  const z = Z59 - ROAD_W / 2 - 9.5
  const truss = useMemo(() => {
    const piers = [RIVER_X + 10, RIVER_X + 130, RIVER_X + 250]
    const top = (x: number) => 15 + Math.max(...piers.map((p) => Math.max(0, 1 - Math.abs(x - p) / 60))) * 26
    const pos: number[] = []
    const lights: number[] = []
    for (const side of [-5, 5]) {
      for (let x = 300; x < RIVER_X + 330; x += 10) {
        const y0 = top(x)
        const y1 = top(x + 10)
        pos.push(x, y0, z + side, x + 10, y1, z + side) // top chord
        pos.push(x, 14, z + side, x, y0, z + side) // vertical
        pos.push(x, 14, z + side, x + 10, y1, z + side) // diagonal
        pos.push(x, 14, z + side, x + 10, 14, z + side)
        lights.push(x, y0 + 0.3, z + side)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    const l = new THREE.BufferGeometry()
    l.setAttribute("position", new THREE.Float32BufferAttribute(lights, 3))
    return { g, l, piers }
  }, [z])
  const dot = useMemo(() => softDot("#fff3cf"), [])
  const stone = useMemo(() => new THREE.MeshToonMaterial({ color: "#5d5874", gradientMap: ramp }), [ramp])
  const deckGeo = useMemo(() => {
    // the approach ramp from 2nd Av and the deck are one continuous profile
    const shape = new THREE.Shape()
    shape.moveTo(239, 0)
    shape.lineTo(311, 14)
    shape.lineTo(680, 14)
    shape.lineTo(680, 12.8)
    shape.lineTo(311, 12.8)
    shape.lineTo(245, 0)
    shape.closePath()
    return new THREE.ExtrudeGeometry(shape, { depth: 10, bevelEnabled: false })
  }, [])
  const water = useMemo(() => {
    const t = canvasTexture(
      256,
      256,
      (ctx) => {
        ctx.fillStyle = "#141838"
        ctx.fillRect(0, 0, 256, 256)
        const r = rng(3)
        for (let i = 0; i < 160; i++) {
          ctx.fillStyle = ["rgba(255,210,140,0.35)", "rgba(160,200,255,0.25)", "rgba(255,120,180,0.2)"][i % 3]
          ctx.fillRect(r() * 256, r() * 256, 6 + r() * 22, 1.5)
        }
      },
      true,
    )
    t.repeat.set(20, 60)
    return t
  }, [])
  const waterMat = useRef<THREE.MeshBasicMaterial>(null)
  useFrame((_, dt) => {
    const map = waterMat.current?.map
    if (map) map.offset.x += dt * 0.01
  })
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[RIVER_X + 400, -0.4, -300]}>
        <planeGeometry args={[800, 2400]} />
        <meshBasicMaterial ref={waterMat} map={water} />
      </mesh>
      {/* deck, ramp from 2nd Av, piers */}
      <mesh position={[0, 0, z - 5]} geometry={deckGeo} material={stone} />
      {truss.piers.map((x) => (
        <group key={x} position={[x, 0, z]}>
          <mesh position={[0, 22, 0]} material={stone}>
            <boxGeometry args={[5, 44, 13]} />
          </mesh>
          {[-4.5, 4.5].map((dz) => (
            <mesh key={dz} position={[0, 47, dz]} material={stone}>
              <coneGeometry args={[1.4, 6, 4]} />
            </mesh>
          ))}
        </group>
      ))}
      <lineSegments geometry={truss.g}>
        <lineBasicMaterial color="#aab6e0" />
      </lineSegments>
      <points geometry={truss.l}>
        <pointsMaterial map={dot} size={1.6} transparent depthWrite={false} blending={THREE.AdditiveBlending} color="#fff3cf" />
      </points>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* United Nations                                                      */
/* ------------------------------------------------------------------ */

function UnitedNations({ mats, ramp }: { mats: THREE.Material[]; ramp: THREE.Texture }) {
  const un = RESERVED.un
  const marble = useMemo(() => new THREE.MeshToonMaterial({ color: "#d4d2e4", gradientMap: ramp }), [ramp])
  const secretariat = useMemo(() => [mats[4], mats[4], marble, marble, marble, marble], [mats, marble])
  const slab = useMemo(() => scaleBoxUVs(new THREE.BoxGeometry(7, 62, 30), 7, 62, 30), [])
  const flags = useMemo(() => {
    const r = rng(193)
    const poles: Inst[] = []
    const cloth: Inst[] = []
    const colors = ["#d62839", "#f2c14e", "#2b6cb0", "#2bb59a", "#ffffff", "#ff7a3d", "#7b2cbf", "#1d3557", "#e9c46a", "#2a9d8f"]
    for (let z = un.z1 - 2; z > un.z0 + 2; z -= 4.2) {
      if (Math.abs(z - FINISH_Z) < 4) continue // the finish arch stands here
      poles.push({ p: [X1 + ROAD_W / 2 + 1.6, 3.5, z] })
      cloth.push({ p: [X1 + ROAD_W / 2 + 2.45, 6.2, z], c: colors[Math.floor(r() * colors.length)] })
    }
    return { poles, cloth }
  }, [un])
  const poleGeo = useMemo(() => new THREE.CylinderGeometry(0.05, 0.06, 7, 5), [])
  const clothGeo = useMemo(() => new THREE.PlaneGeometry(1.7, 1.1), [])
  const poleMat = useMemo(() => new THREE.MeshToonMaterial({ color: "#d9d9e6", gradientMap: ramp }), [ramp])
  const clothMat = useMemo(() => new THREE.MeshToonMaterial({ gradientMap: ramp, side: THREE.DoubleSide, emissive: "#ffffff", emissiveIntensity: 0.15 }), [ramp])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(un.x0 + un.x1) / 2, 0.27, (un.z0 + un.z1) / 2]}>
        <planeGeometry args={[un.x1 - un.x0, un.z1 - un.z0]} />
        <meshToonMaterial color="#2f3a3f" gradientMap={ramp} />
      </mesh>
      <mesh position={[X1 + ROAD_W / 2 + 20, 31, streetZ(43.6)]} material={secretariat} geometry={slab} />
      <mesh position={[X1 + ROAD_W / 2 + 22, 6, streetZ(46)]}>
        <boxGeometry args={[16, 12, 22]} />
        <meshToonMaterial color="#c9c6da" gradientMap={ramp} />
      </mesh>
      <mesh position={[X1 + ROAD_W / 2 + 22, 12, streetZ(46)]}>
        <sphereGeometry args={[3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshToonMaterial color="#e0deec" gradientMap={ramp} />
      </mesh>
      <Instances geometry={poleGeo} material={poleMat} items={flags.poles} />
      <Instances geometry={clothGeo} material={clothMat} items={flags.cloth} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Tudor City (bridge over 42nd + rooftop sign)                        */
/* ------------------------------------------------------------------ */

function TudorCity({ ramp }: { ramp: THREE.Texture }) {
  const b = RESERVED.tudorBridge
  const x = (b.x0 + b.x1) / 2
  const sign = useMemo(() => neonSign("TUDOR CITY", "#ff3b3b", 1024, 200), [])
  const stone = useMemo(() => new THREE.MeshToonMaterial({ color: "#6d5a66", gradientMap: ramp }), [ramp])
  const lamp = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), [])
  const bridge = useMemo(
    () =>
      archBridge(
        b.x1 - b.x0,
        [
          [-12, 0],
          [-12, 8.7],
          [12, 8.7],
          [12, 0],
        ],
        { half: 9.4, spring: 4.6, rise: 3 },
      ),
    [b.x0, b.x1],
  )
  return (
    <group>
      <mesh position={[x, 0, 0]} geometry={bridge} material={stone} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[x + s * ((b.x1 - b.x0) / 2 - 0.3), 9.3, 0]} material={stone}>
            <boxGeometry args={[0.6, 1.2, 24]} />
          </mesh>
          <mesh position={[x + s * 4, 10.8, s * 5]} material={lamp}>
            <sphereGeometry args={[0.4, 10, 10]} />
          </mesh>
        </group>
      ))}
      {/* the red rooftop sign faces the river and the UN */}
      <group position={[X1 - ROAD_W / 2 - 4, 54, -16]} rotation={[0, Math.PI / 2, 0]}>
        <mesh>
          <planeGeometry args={[16, 3.2]} />
          <meshBasicMaterial map={sign} transparent toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
        {[-6, 0, 6].map((dx) => (
          <mesh key={dx} position={[dx, -8, -0.3]}>
            <boxGeometry args={[0.2, 14, 0.2]} />
            <meshToonMaterial color="#3a3348" />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Far away: Empire State Building, Rockefeller Center                 */
/* ------------------------------------------------------------------ */

function EmpireState({ ramp }: { ramp: THREE.Texture }) {
  const mat = useMemo(() => facadeMaterial(5, ramp, false), [ramp])
  const tiers = useMemo<Tier[]>(() => [[30, 18, 0, 12], [24, 14, 12, 84], [19, 11, 84, 104], [14, 9, 104, 122], [9, 6.5, 122, 134]], [])
  const geo = useMemo(() => tierGeometry(tiers), [tiers])
  const crown = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    // December colours, slowly alternating
    const t = Math.floor(clock.getElapsedTime() / 4) % 2
    crown.current?.children.forEach((m, i) => ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set((i + t) % 2 ? "#ff3b4e" : "#3dff8c"))
  })
  return (
    <group position={[FIFTH_X, 0, streetZ(34)]}>
      <mesh geometry={geo} material={mat} />
      <group ref={crown}>
        {[0, 1, 2].map((k) => (
          <mesh key={k} position={[0, 136 + k * 3, 0]}>
            <cylinderGeometry args={[3.4 - k * 0.7, 3.6 - k * 0.7, 3, 8]} />
            <meshBasicMaterial color="#ff3b4e" fog={false} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 152, 0]}>
        <cylinderGeometry args={[0.9, 1.4, 14, 8]} />
        <meshBasicMaterial color="#e8ecff" fog={false} />
      </mesh>
      <mesh position={[0, 168, 0]}>
        <cylinderGeometry args={[0.15, 0.3, 20, 5]} />
        <meshBasicMaterial color="#ff6b6b" fog={false} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */

export function Landmarks({ mats, ramp }: { mats: THREE.Material[]; ramp: THREE.Texture }) {
  const rock = center(RESERVED.rock)
  return (
    <group>
      <Chrysler mats={mats} ramp={ramp} />
      <GrandCentral mats={mats} ramp={ramp} />
      <BryantPark mats={mats} ramp={ramp} />
      <TimesSquare mats={mats} ramp={ramp} />
      <FiftySeventh mats={mats} />
      <CentralParkSouth mats={mats} ramp={ramp} />
      <Queensboro ramp={ramp} />
      <UnitedNations mats={mats} ramp={ramp} />
      <TudorCity ramp={ramp} />
      <EmpireState ramp={ramp} />
      <Tower x={rock.x} z={rock.z} tiers={[[24, 15, 0, 40], [19, 10, 40, 92], [13, 8, 92, 104]]} material={mats[5]} />
    </group>
  )
}
