"use client"

import { useMemo, useRef, useState } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { Html } from "@react-three/drei"
import * as THREE from "three"
import { drawPageEdges, drawSynapseCover } from "@/lib/synapse-cover"
import { ArchedWindow, Bookcase, DeskChair, LadderAndRail, MapWall, PersianRug } from "./library-room"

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

function Walls() {
  // the left wall (with the window opening) is drawn by ArchedWindow
  return (
    <group>
      <mesh position={[0, 4, -6]} receiveShadow>
        <planeGeometry args={[16, 8]} />
        <meshStandardMaterial color="#e8dac0" roughness={0.95} />
      </mesh>
      {[8].map((x) => (
        <mesh key={x} position={[x, 4, 0]} rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]} receiveShadow>
          <planeGeometry args={[14, 8]} />
          <meshStandardMaterial color="#e8dac0" roughness={0.95} />
        </mesh>
      ))}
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
        if (event.delta > 6) return // that was a drag to look around, not a click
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

type View = { yaw: number; pitch: number }

function CameraRig({ focused, view }: { focused: boolean; view: React.RefObject<View> }) {
  const target = useMemo(() => new THREE.Vector3(), [])
  const look = useMemo(() => new THREE.Vector3(0, DESK_TOP, 0), [])
  useFrame(({ camera }, delta) => {
    const pointer = { x: view.current.yaw, y: view.current.pitch }
    if (focused) {
      target.set(0, DESK_TOP + 2.4, 0.9)
      look.lerp(new THREE.Vector3(0, DESK_TOP, 0.1), Math.min(1, delta * 3))
    } else {
      // click-and-drag turns the head: look into the corners, at the window, the shelves
      target.set(pointer.x * 2.2, 4.9 + pointer.y * 0.6, 6.1)
      look.lerp(new THREE.Vector3(pointer.x * 5, DESK_TOP + 0.35 + pointer.y * 1.4, -1.1), Math.min(1, delta * 3))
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
  // drag the room like grabbing it: drag left to look right, drag up to look down
  const view = useRef<View>({ yaw: 0, pitch: 0 })
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null)
  const [grabbing, setGrabbing] = useState(false)
  return (
    <div
      className={`h-full w-full ${opened ? "" : grabbing ? "cursor-grabbing" : "cursor-grab"}`}
      style={{ touchAction: "pan-y" }}
      onPointerDown={(event) => {
        if (opened || event.button !== 0) return
        drag.current = { x: event.clientX, y: event.clientY, yaw: view.current.yaw, pitch: view.current.pitch }
        setGrabbing(true)
      }}
      onPointerMove={(event) => {
        const d = drag.current
        if (!d) return
        const box = event.currentTarget.getBoundingClientRect()
        view.current.yaw = THREE.MathUtils.clamp(d.yaw - ((event.clientX - d.x) / box.width) * 2.4, -1, 1)
        view.current.pitch = THREE.MathUtils.clamp(d.pitch + ((event.clientY - d.y) / box.height) * 2, -1, 1)
      }}
      onPointerUp={() => {
        drag.current = null
        setGrabbing(false)
      }}
      onPointerLeave={() => {
        drag.current = null
        setGrabbing(false)
      }}
      onPointerCancel={() => {
        drag.current = null
        setGrabbing(false)
      }}
    >
    <Canvas shadows camera={{ position: [0, 4.9, 6.1], fov: 46 }} dpr={[1, 1.75]} onPointerMissed={() => (document.body.style.cursor = "")}>
      <color attach="background" args={["#2a1d14"]} />
      <fog attach="fog" args={["#2a1d14", 14, 26]} />

      {/* warm, daylight-lit room (lighter than a gothic library) */}
      <hemisphereLight args={["#fff3dc", "#5a3b22", 0.75]} />
      <ambientLight intensity={0.25} color="#ffe8c8" />
      {/* daylight through the arched window, back left */}
      <directionalLight
        position={[-15, 9, -2.5]}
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
      <PersianRug />
      <Walls />
      {/* left wall: window towards the back, a bookcase towards the front corner */}
      <ArchedWindow position={[-7.99, -2.8]} rotation={Math.PI / 2} wallFrom={-9.8} wallTo={3.2} />
      <Bookcase position={[-7.6, 0, 1.6]} rotation={Math.PI / 2} width={4.6} seed={6} />
      {/* back wall: bookcase with the ladder, the map panel, a last bookcase */}
      <Bookcase position={[-4.4, 0, -5.6]} width={6.8} seed={1} />
      <LadderAndRail x={-3.9} from={-7.7} to={-1.1} />
      <MapWall x0={-1} x1={5} />
      <Bookcase position={[6.3, 0, -5.6]} width={2.6} seed={3} />
      {/* right wall, full of books */}
      <Bookcase position={[7.6, 0, -1.75]} rotation={-Math.PI / 2} width={7.1} seed={5} />
      <Bookcase position={[7.6, 0, 3.8]} rotation={-Math.PI / 2} width={3.6} seed={7} />
      <DeskChair position={[0, 0, -1.55]} />

      <Desk />
      <InkwellAndQuill />
      <DeskGlobe />
      <Candle />
      <BookStack />
      <Papers />
      <SynapseBook3D onOpen={onOpenBook} opened={opened} hintLabel={hintLabel} />

      <CameraRig focused={opened} view={view} />
    </Canvas>
    </div>
  )
}
