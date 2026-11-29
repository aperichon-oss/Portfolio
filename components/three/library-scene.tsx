"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { Html } from "@react-three/drei"
import * as THREE from "three"
import { drawPageEdges, drawSynapseCover } from "@/lib/synapse-cover"

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function seeded(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext("2d")!, width, height)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(repeat[0], repeat[1])
  }
  return texture
}

const WOOD_DARK = "#5a3620"
const WOOD = "#7a4a2a"
const WOOD_LIGHT = "#9a6640"
const BOOK_COLORS = ["#7b1e22", "#1f4d3a", "#1d3557", "#6b4226", "#a0522d", "#4a2c40", "#2f4f4f", "#8a6d1d", "#5c1a1a", "#334e68", "#3d5a40", "#704214"]

/* ------------------------------------------------------------------ */
/* Room                                                                */
/* ------------------------------------------------------------------ */

function Floor() {
  const texture = useMemo(
    () =>
      canvasTexture(
        512,
        512,
        (ctx, w, h) => {
          const plank = h / 8
          for (let i = 0; i < 8; i++) {
            const tone = 0.85 + seeded(i) * 0.3
            ctx.fillStyle = `rgb(${Math.round(150 * tone)}, ${Math.round(98 * tone)}, ${Math.round(58 * tone)})`
            ctx.fillRect(0, i * plank, w, plank)
            for (let k = 0; k < 40; k++) {
              ctx.strokeStyle = `rgba(70,40,20,${0.08 + seeded(i * 40 + k) * 0.1})`
              ctx.beginPath()
              const y = i * plank + seeded(i * 77 + k) * plank
              ctx.moveTo(0, y)
              ctx.bezierCurveTo(w * 0.3, y + 3, w * 0.6, y - 3, w, y + 1)
              ctx.stroke()
            }
            ctx.fillStyle = "rgba(40,20,10,0.55)"
            ctx.fillRect(0, i * plank, w, 2)
            ctx.fillRect(((i * 0.37) % 1) * w, i * plank, 2, plank)
          }
        },
        [4, 4],
      ),
    [],
  )
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[16, 14]} />
      <meshStandardMaterial map={texture} roughness={0.75} />
    </mesh>
  )
}

function Rug() {
  const texture = useMemo(
    () =>
      canvasTexture(512, 384, (ctx, w, h) => {
        ctx.fillStyle = "#7d2a2a"
        ctx.fillRect(0, 0, w, h)
        ctx.strokeStyle = "#d9b26a"
        ctx.lineWidth = 10
        ctx.strokeRect(18, 18, w - 36, h - 36)
        ctx.lineWidth = 3
        ctx.strokeRect(38, 38, w - 76, h - 76)
        ctx.fillStyle = "#1f3b4d"
        ctx.fillRect(48, 48, w - 96, h - 96)
        ctx.strokeStyle = "#d9b26a"
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.ellipse(w / 2, h / 2, w * 0.28, h * 0.25, 0, 0, Math.PI * 2)
        ctx.stroke()
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2
          ctx.fillStyle = i % 2 ? "#c2703d" : "#d9b26a"
          ctx.beginPath()
          ctx.arc(w / 2 + Math.cos(a) * w * 0.2, h / 2 + Math.sin(a) * h * 0.17, 7, 0, Math.PI * 2)
          ctx.fill()
        }
      }),
    [],
  )
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0.3]} receiveShadow>
      <planeGeometry args={[7, 5.2]} />
      <meshStandardMaterial map={texture} roughness={1} />
    </mesh>
  )
}

function Walls() {
  return (
    <group>
      {/* plaster */}
      <mesh position={[0, 4, -6]} receiveShadow>
        <planeGeometry args={[16, 8]} />
        <meshStandardMaterial color="#efe3cc" roughness={0.95} />
      </mesh>
      {[-8, 8].map((x) => (
        <mesh key={x} position={[x, 4, 0]} rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]} receiveShadow>
          <planeGeometry args={[14, 8]} />
          <meshStandardMaterial color="#e8dac0" roughness={0.95} />
        </mesh>
      ))}
      {/* wainscoting */}
      <mesh position={[0, 0.6, -5.98]}>
        <planeGeometry args={[16, 1.2]} />
        <meshStandardMaterial color={WOOD} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.22, -5.95]}>
        <boxGeometry args={[16, 0.08, 0.08]} />
        <meshStandardMaterial color={WOOD_DARK} />
      </mesh>
    </group>
  )
}

/** Tall window with mullions and bright daylight. */
function Window({ x }: { x: number }) {
  const w = 1.9
  const h = 4.2
  const y = 3.7
  return (
    <group position={[x, y, -5.97]}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color="#eaf6ff" toneMapped={false} />
      </mesh>
      {/* arch top */}
      <mesh position={[0, h / 2, 0]}>
        <circleGeometry args={[w / 2, 32, 0, Math.PI]} />
        <meshBasicMaterial color="#d8eeff" toneMapped={false} />
      </mesh>
      {/* frame + mullions */}
      {[-w / 2, -w / 6, w / 6, w / 2].map((mx) => (
        <mesh key={`v${mx}`} position={[mx, 0, 0.03]}>
          <boxGeometry args={[0.07, h, 0.06]} />
          <meshStandardMaterial color="#f5f0e6" />
        </mesh>
      ))}
      {[-h / 2, -h / 4, 0, h / 4, h / 2].map((my) => (
        <mesh key={`h${my}`} position={[0, my, 0.03]}>
          <boxGeometry args={[w, 0.07, 0.06]} />
          <meshStandardMaterial color="#f5f0e6" />
        </mesh>
      ))}
      {/* sill */}
      <mesh position={[0, -h / 2 - 0.08, 0.15]}>
        <boxGeometry args={[w + 0.4, 0.12, 0.35]} />
        <meshStandardMaterial color="#f2ece0" />
      </mesh>
    </group>
  )
}

/** A full wooden bookcase, books drawn as one instanced mesh. */
function Bookcase({ position, rotation = 0, width = 3, height = 5.2, seed = 0 }: { position: [number, number, number]; rotation?: number; width?: number; height?: number; seed?: number }) {
  const depth = 0.55
  const levels = 6
  const shelfH = (height - 0.3) / levels
  const booksRef = useRef<THREE.InstancedMesh>(null)

  const books = useMemo(() => {
    const list: { x: number; y: number; w: number; h: number; d: number; tilt: number; color: string }[] = []
    for (let level = 0; level < levels; level++) {
      let x = -width / 2 + 0.1
      let k = 0
      while (x < width / 2 - 0.12) {
        const r = seeded(seed * 1000 + level * 100 + k)
        const bw = 0.06 + r * 0.07
        const bh = shelfH * (0.62 + seeded(seed * 1000 + level * 100 + k + 50) * 0.3)
        const gap = seeded(seed + level + k * 3) > 0.93 ? 0.12 : 0.004
        const tilt = gap > 0.05 && seeded(k + level) > 0.5 ? 0.25 : 0
        list.push({
          x: x + bw / 2,
          y: 0.15 + level * shelfH + 0.04 + bh / 2,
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
  }, [seed, width, shelfH])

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
  }, [books])

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* back panel */}
      <mesh position={[0, height / 2, -depth / 2]} receiveShadow>
        <boxGeometry args={[width, height, 0.05]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.8} />
      </mesh>
      {/* sides */}
      {[-width / 2, width / 2].map((x) => (
        <mesh key={x} position={[x, height / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.12, height, depth + 0.05]} />
          <meshStandardMaterial color={WOOD} roughness={0.6} />
        </mesh>
      ))}
      {/* shelves */}
      {Array.from({ length: levels + 1 }, (_, i) => (
        <mesh key={i} position={[0, 0.15 + i * shelfH, 0]} receiveShadow castShadow>
          <boxGeometry args={[width, 0.07, depth]} />
          <meshStandardMaterial color={WOOD_LIGHT} roughness={0.6} />
        </mesh>
      ))}
      {/* cornice */}
      <mesh position={[0, height + 0.05, 0.03]} castShadow>
        <boxGeometry args={[width + 0.25, 0.18, depth + 0.15]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.6} />
      </mesh>
      <instancedMesh ref={booksRef} args={[undefined, undefined, books.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.7} />
      </instancedMesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Desk and props                                                      */
/* ------------------------------------------------------------------ */

const DESK_TOP = 1.55

function Desk() {
  return (
    <group>
      <mesh position={[0, DESK_TOP - 0.06, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.6, 0.12, 2]} />
        <meshStandardMaterial color={WOOD} roughness={0.45} metalness={0.05} />
      </mesh>
      {/* green leather inlay */}
      <mesh position={[0, DESK_TOP + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.1, 1.55]} />
        <meshStandardMaterial color="#2f5a3c" roughness={0.9} />
      </mesh>
      {/* pedestals with drawers */}
      {[-1.3, 1.3].map((x) => (
        <group key={x} position={[x, (DESK_TOP - 0.12) / 2, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.9, DESK_TOP - 0.12, 1.8]} />
            <meshStandardMaterial color={WOOD_DARK} roughness={0.55} />
          </mesh>
          {[0.45, 0, -0.45].map((y) => (
            <group key={y} position={[0, y, 0.91]}>
              <mesh>
                <boxGeometry args={[0.78, 0.38, 0.03]} />
                <meshStandardMaterial color={WOOD} roughness={0.5} />
              </mesh>
              <mesh position={[0, 0, 0.03]}>
                <sphereGeometry args={[0.035, 12, 12]} />
                <meshStandardMaterial color="#c9a24a" metalness={0.8} roughness={0.3} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  )
}

function InkwellAndQuill() {
  const feather = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(0, 0)
    shape.bezierCurveTo(0.12, 0.25, 0.14, 0.7, 0.02, 1.05)
    shape.bezierCurveTo(-0.06, 0.7, -0.1, 0.3, 0, 0)
    return new THREE.ShapeGeometry(shape, 24)
  }, [])
  return (
    <group position={[-1.25, DESK_TOP, -0.45]}>
      <mesh position={[0, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.16, 0.2, 20]} />
        <meshPhysicalMaterial color="#1b2a44" roughness={0.1} transmission={0.2} thickness={0.2} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.07, 0.09, 0.05, 16]} />
        <meshStandardMaterial color="#c9a24a" metalness={0.8} roughness={0.3} />
      </mesh>
      <group position={[0, 0.22, 0]} rotation={[0.15, 0.4, -0.35]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.008, 0.012, 0.55, 8]} />
          <meshStandardMaterial color="#e8dcc4" />
        </mesh>
        <mesh position={[0, 0.25, 0]} castShadow>
          <primitive object={feather} attach="geometry" />
          <meshStandardMaterial color="#fbf7ef" side={THREE.DoubleSide} roughness={0.9} />
        </mesh>
      </group>
    </group>
  )
}

function DeskGlobe() {
  const ref = useRef<THREE.Mesh>(null)
  const texture = useMemo(
    () =>
      canvasTexture(512, 256, (ctx, w, h) => {
        ctx.fillStyle = "#b9a77a"
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = "#6d8a6a"
        for (let i = 0; i < 26; i++) {
          ctx.beginPath()
          ctx.ellipse(seeded(i) * w, h * 0.2 + seeded(i + 40) * h * 0.6, 20 + seeded(i + 80) * 45, 12 + seeded(i + 90) * 30, seeded(i + 5) * 3, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.strokeStyle = "rgba(80,60,30,0.35)"
        for (let x = 0; x < w; x += w / 12) {
          ctx.beginPath()
          ctx.moveTo(x, 0)
          ctx.lineTo(x, h)
          ctx.stroke()
        }
        for (let y = 0; y < h; y += h / 6) {
          ctx.beginPath()
          ctx.moveTo(0, y)
          ctx.lineTo(w, y)
          ctx.stroke()
        }
      }),
    [],
  )
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.15
  })
  return (
    <group position={[1.25, DESK_TOP, -0.4]}>
      <mesh position={[0, 0.03, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.22, 0.06, 24]} />
        <meshStandardMaterial color={WOOD_DARK} />
      </mesh>
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.26, 8]} />
        <meshStandardMaterial color="#c9a24a" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh ref={ref} position={[0, 0.55, 0]} rotation={[0, 0, 0.4]} castShadow>
        <sphereGeometry args={[0.3, 32, 32]} />
        <meshStandardMaterial map={texture} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.55, 0]} rotation={[0, Math.PI / 2, 0.4]}>
        <torusGeometry args={[0.34, 0.012, 8, 48, Math.PI * 1.3]} />
        <meshStandardMaterial color="#c9a24a" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  )
}

function Candle() {
  const flame = useRef<THREE.Mesh>(null)
  const light = useRef<THREE.PointLight>(null)
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const f = 1 + Math.sin(t * 9) * 0.06 + Math.sin(t * 23) * 0.04
    if (flame.current) flame.current.scale.set(1, f, 1)
    if (light.current) light.current.intensity = 2.2 * f
  })
  return (
    <group position={[1.4, DESK_TOP, 0.55]}>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.14, 0.16, 0.04, 20]} />
        <meshStandardMaterial color="#c9a24a" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.32, 16]} />
        <meshStandardMaterial color="#f6efdc" roughness={0.8} />
      </mesh>
      <mesh ref={flame} position={[0, 0.42, 0]}>
        <coneGeometry args={[0.03, 0.1, 12]} />
        <meshBasicMaterial color="#ffd27a" toneMapped={false} />
      </mesh>
      <pointLight ref={light} position={[0, 0.5, 0]} color="#ffb85c" intensity={2.2} distance={3.5} decay={2} />
    </group>
  )
}

function BookStack() {
  return (
    <group position={[-1.2, DESK_TOP, 0.5]} rotation={[0, 0.3, 0]}>
      {[["#1f4d3a", 0.62, 0.42, 0.1], ["#7b1e22", 0.58, 0.4, 0.08], ["#1d3557", 0.55, 0.38, 0.09]].map(([c, w, d, h], i) => (
        <mesh key={i} position={[0, 0.05 + i * 0.095, 0]} rotation={[0, i * 0.15, 0]} castShadow>
          <boxGeometry args={[w as number, h as number, d as number]} />
          <meshStandardMaterial color={c as string} roughness={0.7} />
        </mesh>
      ))}
    </group>
  )
}

function Papers() {
  return (
    <group position={[0.9, DESK_TOP + 0.004, 0.35]}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0.2 + i * 0.25]} position={[i * 0.04, i * 0.002, -i * 0.03]} receiveShadow>
          <planeGeometry args={[0.42, 0.56]} />
          <meshStandardMaterial color={i === 2 ? "#f4ead2" : "#efe3c6"} roughness={0.95} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* The Synapse book on the desk                                        */
/* ------------------------------------------------------------------ */

const BOOK_W = 1.05
const BOOK_D = 1.4
const BOOK_T = 0.24

function SynapseBook3D({ onOpen, opened, hintLabel }: { onOpen: () => void; opened: boolean; hintLabel: string }) {
  const group = useRef<THREE.Group>(null)
  const [hovered, setHovered] = useState(false)
  const coverTexture = useMemo(() => canvasTexture(768, 1024, (ctx, w, h) => drawSynapseCover(ctx, w, h)), [])
  const edgeTexture = useMemo(() => canvasTexture(64, 256, drawPageEdges), [])
  const leather = useMemo(() => new THREE.MeshStandardMaterial({ color: "#4a1a10", roughness: 0.65 }), [])
  const pages = useMemo(() => new THREE.MeshStandardMaterial({ map: edgeTexture, roughness: 0.9 }), [edgeTexture])

  useFrame(({ clock }, delta) => {
    if (!group.current) return
    const lift = hovered && !opened ? 0.08 + Math.sin(clock.getElapsedTime() * 3) * 0.015 : 0
    group.current.position.y = THREE.MathUtils.lerp(group.current.position.y, DESK_TOP + BOOK_T / 2 + lift, Math.min(1, delta * 8))
  })

  const board = 0.03
  return (
    <group
      ref={group}
      visible={!opened}
      position={[0, DESK_TOP + BOOK_T / 2, 0.15]}
      rotation={[0, -0.12, 0]}
      onClick={(event) => {
        event.stopPropagation()
        onOpen()
      }}
      onPointerOver={(event) => {
        event.stopPropagation()
        setHovered(true)
        document.body.style.cursor = "pointer"
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = ""
      }}
    >
      {/* generous invisible hit area */}
      <mesh>
        <boxGeometry args={[BOOK_W + 0.4, BOOK_T + 0.4, BOOK_D + 0.4]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
      {/* page block */}
      <mesh castShadow receiveShadow material={pages}>
        <boxGeometry args={[BOOK_W - 0.04, BOOK_T - board * 2, BOOK_D - 0.06]} />
      </mesh>
      {/* covers (rigid boards) */}
      <mesh position={[0, BOOK_T / 2 - board / 2, 0]} castShadow material={leather}>
        <boxGeometry args={[BOOK_W, board, BOOK_D]} />
      </mesh>
      <mesh position={[0, BOOK_T / 2 + 0.0005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[BOOK_W - 0.01, BOOK_D - 0.01]} />
        <meshStandardMaterial map={coverTexture} roughness={0.55} metalness={0.15} emissive="#ffcf70" emissiveIntensity={hovered && !opened ? 0.12 : 0} emissiveMap={coverTexture} />
      </mesh>
      <mesh position={[0, -BOOK_T / 2 + board / 2, 0]} castShadow receiveShadow material={leather}>
        <boxGeometry args={[BOOK_W, board, BOOK_D]} />
      </mesh>
      {/* rounded spine */}
      <mesh position={[-BOOK_W / 2, 0, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow material={leather}>
        <cylinderGeometry args={[BOOK_T / 2, BOOK_T / 2, BOOK_D, 24, 1, false, Math.PI, Math.PI]} />
      </mesh>
      {/* gold bands on the spine */}
      {[-0.45, -0.15, 0.15, 0.45].map((z) => (
        <mesh key={z} position={[-BOOK_W / 2, 0, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[BOOK_T / 2 + 0.004, BOOK_T / 2 + 0.004, 0.03, 24, 1, false, Math.PI, Math.PI]} />
          <meshStandardMaterial color="#c9a24a" metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
      {hovered && !opened && (
        <Html position={[0, 0.45, 0]} center style={{ pointerEvents: "none" }}>
          <div className="whitespace-nowrap rounded-full border border-amber-300/50 bg-amber-950/80 px-4 py-1.5 text-sm font-semibold text-amber-100 shadow-lg backdrop-blur">
            {hintLabel}
          </div>
        </Html>
      )}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Camera: gentle parallax, then fly over the book                     */
/* ------------------------------------------------------------------ */

function CameraRig({ focused }: { focused: boolean }) {
  const target = useMemo(() => new THREE.Vector3(), [])
  const look = useMemo(() => new THREE.Vector3(0, DESK_TOP, 0), [])
  useFrame(({ camera, pointer }, delta) => {
    if (focused) {
      target.set(0, DESK_TOP + 2.4, 0.9)
      look.lerp(new THREE.Vector3(0, DESK_TOP, 0.1), Math.min(1, delta * 3))
    } else {
      target.set(pointer.x * 1.0, 4.9 + pointer.y * 0.4, 6.1)
      look.lerp(new THREE.Vector3(0, DESK_TOP + 0.35, -1.1), Math.min(1, delta * 3))
    }
    camera.position.lerp(target, Math.min(1, delta * (focused ? 2.2 : 1.5)))
    camera.lookAt(look)
  })
  return null
}

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */

export default function LibraryScene({ opened, onOpenBook, hintLabel }: { opened: boolean; onOpenBook: () => void; hintLabel: string }) {
  return (
    <Canvas shadows camera={{ position: [0, 4.9, 6.1], fov: 46 }} dpr={[1, 1.75]} onPointerMissed={() => (document.body.style.cursor = "")}>
      <color attach="background" args={["#2a1d14"]} />
      <fog attach="fog" args={["#2a1d14", 14, 26]} />

      {/* warm, daylight-lit room (lighter than a gothic library) */}
      <hemisphereLight args={["#fff3dc", "#5a3b22", 0.75]} />
      <ambientLight intensity={0.25} color="#ffe8c8" />
      <directionalLight
        position={[2, 9, -4]}
        intensity={2.1}
        color="#fff1d6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-bias={-0.0004}
      />
      <spotLight position={[0, 6, 2]} angle={0.5} penumbra={0.8} intensity={18} color="#ffe2b0" target-position={[0, DESK_TOP, 0]} />

      <Floor />
      <Rug />
      <Walls />
      <Window x={-2.3} />
      <Window x={2.3} />
      <Bookcase position={[-5.6, 0, -5.6]} width={3.6} seed={1} />
      <Bookcase position={[0, 0, -5.6]} width={1.6} height={2.2} seed={2} />
      <Bookcase position={[5.6, 0, -5.6]} width={3.6} seed={3} />
      <Bookcase position={[-7.6, 0, -1.2]} rotation={Math.PI / 2} width={6} seed={4} />
      <Bookcase position={[7.6, 0, -1.2]} rotation={-Math.PI / 2} width={6} seed={5} />

      <Desk />
      <InkwellAndQuill />
      <DeskGlobe />
      <Candle />
      <BookStack />
      <Papers />
      <SynapseBook3D onOpen={onOpenBook} opened={opened} hintLabel={hintLabel} />

      <CameraRig focused={opened} />
    </Canvas>
  )
}
