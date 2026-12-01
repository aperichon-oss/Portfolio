"use client"

/* Night over Manhattan: gradient sky, stars, a big moon at the end of 42nd St,
   a distant skyline ring, light snow and steam stacks. */

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { ROAD_W, TRACK_DIRS, TRACK_POINTS } from "@/app/mario-kart/circuit"
import { canvasTexture, facadeTextures, rng, scaleBoxUVs, softDot } from "./textures"

export const MOON_POSITION = new THREE.Vector3(-1150, 430, -30)
const SKY_CENTER = new THREE.Vector3(170, 0, -200)

function Sky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color("#04061a") },
          mid: { value: new THREE.Color("#141340") },
          horizon: { value: new THREE.Color("#4b2a66") },
          glow: { value: new THREE.Color("#ff8a9a") },
          moonDir: { value: MOON_POSITION.clone().sub(SKY_CENTER).normalize() },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 glow; uniform vec3 moonDir;
          varying vec3 vDir;
          void main() {
            float h = vDir.y;
            vec3 c = mix(horizon, mid, smoothstep(-0.02, 0.22, h));
            c = mix(c, top, smoothstep(0.22, 0.75, h));
            float m = max(dot(normalize(vDir), moonDir), 0.0);
            c += glow * (pow(m, 14.0) * 0.35 + pow(m, 120.0) * 0.4) * (1.0 - smoothstep(0.1, 0.6, h));
            c += vec3(0.25, 0.12, 0.3) * (1.0 - smoothstep(0.0, 0.12, h)) * 0.35; // city glow
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    [],
  )
  const stars = useMemo(() => {
    const r = rng(77)
    const pos: number[] = []
    for (let i = 0; i < 1400; i++) {
      const y = 0.12 + r() * 0.88
      const a = r() * Math.PI * 2
      const rad = Math.sqrt(1 - y * y)
      pos.push(Math.cos(a) * rad * 1400, y * 1400, Math.sin(a) * rad * 1400)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    return g
  }, [])
  const halo = useMemo(() => softDot("#ffd7c4"), [])
  const moonTex = useMemo(
    () =>
      canvasTexture(256, 256, (ctx) => {
        const g = ctx.createRadialGradient(110, 110, 10, 128, 128, 128)
        g.addColorStop(0, "#fffaf0")
        g.addColorStop(0.85, "#fde9c8")
        g.addColorStop(1, "rgba(253,233,200,0)")
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(128, 128, 126, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = "rgba(200,180,160,0.35)"
        for (const [x, y, r] of [[90, 100, 22], [150, 150, 30], [160, 80, 14], [100, 170, 12]]) {
          ctx.beginPath()
          ctx.arc(x, y, r, 0, Math.PI * 2)
          ctx.fill()
        }
      }),
    [],
  )
  return (
    <group>
      <mesh position={SKY_CENTER} material={material}>
        <sphereGeometry args={[1500, 32, 16]} />
      </mesh>
      <points geometry={stars} position={SKY_CENTER}>
        <pointsMaterial color="#dfe6ff" size={1.6} sizeAttenuation={false} fog={false} transparent opacity={0.85} />
      </points>
      <sprite position={MOON_POSITION} scale={[420, 420, 1]}>
        <spriteMaterial map={halo} transparent opacity={0.35} fog={false} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <sprite position={MOON_POSITION} scale={[120, 120, 1]}>
        <spriteMaterial map={moonTex} transparent fog={false} depthWrite={false} />
      </sprite>
    </group>
  )
}

/** A ring of far-away towers (Upper Manhattan, Queens, New Jersey) seen down the avenues. */
function FarSkyline() {
  const { geometry, material } = useMemo(() => {
    const r = rng(1234)
    const boxes: THREE.BufferGeometry[] = []
    for (let i = 0; i < 260; i++) {
      const a = r() * Math.PI * 2
      const rad = 700 + r() * 260
      const w = 14 + r() * 26
      const d = 14 + r() * 26
      const h = 30 + r() * r() * 110
      const g = scaleBoxUVs(new THREE.BoxGeometry(w, h, d), w, h, d, r())
      g.rotateY(-a)
      g.translate(SKY_CENTER.x + Math.cos(a) * rad, h / 2, SKY_CENTER.z + Math.sin(a) * rad)
      boxes.push(g)
    }
    const { emissiveMap } = facadeTextures(6)
    return {
      geometry: mergeGeometries(boxes)!,
      material: new THREE.MeshBasicMaterial({ map: emissiveMap, color: "#8a86c0", fog: false }),
    }
  }, [])
  return <mesh geometry={geometry} material={material} />
}

function Snow() {
  const COUNT = 1600
  const base = useMemo(() => {
    const r = rng(5)
    return Float32Array.from({ length: COUNT * 4 }, () => r())
  }, [])
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(COUNT * 3), 3))
    return g
  }, [])
  const points = useRef<THREE.Points>(null)
  const dot = useMemo(() => softDot(), [])
  useFrame(({ camera, clock }) => {
    const attr = points.current?.geometry.attributes.position as THREE.BufferAttribute | undefined
    if (!attr) return
    const t = clock.getElapsedTime()
    const arr = attr.array as Float32Array
    const size = 90
    for (let i = 0; i < COUNT; i++) {
      const bx = base[i * 4] * size
      const bz = base[i * 4 + 1] * size
      const speed = 1.6 + base[i * 4 + 2] * 1.6
      const y = 40 - (((base[i * 4 + 3] * 40 + t * speed) % 40) + 40) % 40
      const sway = Math.sin(t * 0.8 + i) * 0.6
      arr[i * 3] = camera.position.x + ((((bx - camera.position.x) % size) + size * 1.5) % size) - size / 2 + sway
      arr[i * 3 + 1] = y
      arr[i * 3 + 2] = camera.position.z + ((((bz - camera.position.z) % size) + size * 1.5) % size) - size / 2
    }
    attr.needsUpdate = true
  })
  return (
    <points ref={points} geometry={geometry} frustumCulled={false}>
      <pointsMaterial map={dot} size={0.32} transparent opacity={0.9} depthWrite={false} color="#f4f6ff" />
    </points>
  )
}

function SteamStack({ index }: { index: number }) {
  const p = TRACK_POINTS[index]
  const d = TRACK_DIRS[index]
  const off = ROAD_W / 2 + 0.9
  const x = p.x - d.z * off
  const z = p.z + d.x * off
  const stripes = useMemo(
    () =>
      canvasTexture(64, 128, (ctx) => {
        for (let k = 0; k < 8; k++) {
          ctx.fillStyle = k % 2 ? "#f4f4f4" : "#ff6a1a"
          ctx.fillRect(0, k * 16, 64, 16)
        }
      }),
    [],
  )
  const dot = useMemo(() => softDot("#e9e6f5"), [])
  const puffs = useRef<(THREE.Sprite | null)[]>([])
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    puffs.current.forEach((s, k) => {
      if (!s) return
      const f = (t * 0.35 + k / 6) % 1
      s.position.set(Math.sin(f * 4 + k) * 0.6, 2.6 + f * 9, Math.cos(f * 3 + k) * 0.4)
      s.scale.setScalar(1.2 + f * 6)
      ;(s.material as THREE.SpriteMaterial).opacity = 0.55 * (1 - f) * Math.min(1, f * 6)
    })
  })
  return (
    <group position={[x, 0.25, z]}>
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.38, 0.45, 2.4, 12]} />
        <meshToonMaterial map={stripes} />
      </mesh>
      {Array.from({ length: 6 }, (_, k) => (
        <sprite
          key={k}
          ref={(el) => {
            puffs.current[k] = el
          }}
        >
          <spriteMaterial map={dot} transparent depthWrite={false} />
        </sprite>
      ))}
    </group>
  )
}

export function Atmosphere() {
  return (
    <group>
      <Sky />
      <FarSkyline />
      <Snow />
      {[150, 470, 760].map((i) => (
        <SteamStack key={i} index={i} />
      ))}
    </group>
  )
}
