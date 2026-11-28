"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber"
import { Html, OrbitControls, Stars } from "@react-three/drei"
import * as THREE from "three"
import { assetPath } from "@/lib/asset-path"

type OrbitControlsImpl = React.ComponentRef<typeof OrbitControls>

export type GlobeStep = {
  id: number
  city: string
  coordinates: [number, number] // [lon, lat]
}

type SupplyGlobeProps = {
  steps: GlobeStep[]
  selected: number | null
  onSelect: (id: number) => void
  onAntarctica?: () => void
}

const RADIUS = 1
const CAMERA_DISTANCE = 3.1
const GLOBE_ROTATION = new THREE.Euler(0.35, -1.2, 0)

function latLonToVector(lat: number, lon: number, radius = RADIUS) {
  const phi = (90 - lat) * (Math.PI / 180)
  const theta = (lon + 180) * (Math.PI / 180)
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  )
}

/* ---------- Atmosphere glow (fresnel rim) ---------- */
const atmosphereMaterial = new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
    varying vec3 vNormal;
    void main() {
      vNormal = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vNormal;
    void main() {
      float intensity = pow(0.72 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0);
      gl_FragColor = vec4(0.13, 0.83, 0.93, 1.0) * intensity;
    }
  `,
  blending: THREE.AdditiveBlending,
  side: THREE.BackSide,
  transparent: true,
  depthWrite: false,
})

function Atmosphere() {
  return (
    <mesh scale={1.18}>
      <sphereGeometry args={[RADIUS, 64, 64]} />
      <primitive object={atmosphereMaterial} attach="material" />
    </mesh>
  )
}

/* ---------- Land made of glowing dots ---------- */
function LandDots() {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const [dots, setDots] = useState<[number, number][]>([])

  useEffect(() => {
    let cancelled = false
    fetch(assetPath("/data/globe-land-dots.json"))
      .then((response) => response.json())
      .then((data: [number, number][]) => {
        if (!cancelled) setDots(data)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh || dots.length === 0) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    dots.forEach(([lat, lon], i) => {
      const position = latLonToVector(lat, lon, RADIUS + 0.002)
      dummy.position.copy(position)
      dummy.lookAt(position.clone().multiplyScalar(2))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      // teal -> blue gradient by latitude
      color.setHSL(0.5 + (lat / 90) * 0.06, 0.85, 0.55 + Math.abs(lat) / 400)
      mesh.setColorAt(i, color)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [dots])

  if (dots.length === 0) return null

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, dots.length]}>
      <circleGeometry args={[0.0085, 6]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

/* ---------- Great-circle route with travelling parcels ---------- */
function greatCircle(from: THREE.Vector3, to: THREE.Vector3, segments = 96) {
  const a = from.clone().normalize()
  const b = to.clone().normalize()
  const angle = a.angleTo(b)
  const altitude = 0.06 + 0.28 * (angle / Math.PI) // longer routes fly higher
  const axis = new THREE.Vector3().crossVectors(a, b).normalize()
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const p = a.clone().applyAxisAngle(axis, angle * t) // slerp along the sphere
    p.multiplyScalar(RADIUS + 0.008 + altitude * Math.sin(Math.PI * t)) // always above the surface
    pts.push(p)
  }
  return new THREE.CatmullRomCurve3(pts)
}

const PARCELS_PER_ROUTE = 3

function Route({ from, to, delay }: { from: THREE.Vector3; to: THREE.Vector3; delay: number }) {
  const parcels = useRef<(THREE.Mesh | null)[]>([])

  const { curve, geometry } = useMemo(() => {
    const c = greatCircle(from, to)
    return { curve: c, geometry: new THREE.TubeGeometry(c, 96, 0.0042, 6, false) }
  }, [from, to])

  useFrame(({ clock }) => {
    const time = clock.getElapsedTime() * 0.12 + delay
    parcels.current.forEach((mesh, i) => {
      if (!mesh) return
      const t = (time + i / PARCELS_PER_ROUTE) % 1
      const p = curve.getPointAt(t)
      mesh.position.copy(p)
      mesh.lookAt(curve.getPointAt(Math.min(1, t + 0.01)))
      // fade in/out near the warehouses
      const material = mesh.material as THREE.MeshStandardMaterial
      material.opacity = Math.min(1, Math.min(t, 1 - t) * 8)
    })
  })

  return (
    <group>
      <mesh geometry={geometry}>
        <meshBasicMaterial color="#5eead4" transparent opacity={0.45} toneMapped={false} />
      </mesh>
      {Array.from({ length: PARCELS_PER_ROUTE }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            parcels.current[i] = el
          }}
        >
          <boxGeometry args={[0.026, 0.02, 0.034]} />
          <meshStandardMaterial color="#f59e0b" emissive="#b45309" emissiveIntensity={0.9} transparent toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------- Warehouse hub: stock column + label, all clickable ---------- */
function StepMarker({
  step,
  active,
  onSelect,
}: {
  step: GlobeStep
  active: boolean
  onSelect: (id: number) => void
}) {
  const ringRef = useRef<THREE.Mesh>(null)
  const columnRef = useRef<THREE.Mesh>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const [hovered, setHovered] = useState(false)
  const position = useMemo(() => latLonToVector(step.coordinates[1], step.coordinates[0], RADIUS + 0.004), [step])
  const normal = useMemo(() => position.clone().normalize(), [position])
  const orientation = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal), [normal])
  const worldNormal = useMemo(() => new THREE.Vector3(), [])
  const toCamera = useMemo(() => new THREE.Vector3(), [])
  const height = 0.1 + ((step.id * 37) % 5) * 0.025 // stock level, varies per hub

  useFrame(({ clock, camera }) => {
    const ring = ringRef.current
    if (ring) {
      const s = 1 + ((clock.getElapsedTime() * 0.8 + step.id * 0.17) % 1) * 1.8
      ring.scale.setScalar(s)
      ;(ring.material as THREE.MeshBasicMaterial).opacity = 1 - (s - 1) / 1.8
    }
    if (columnRef.current) {
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 2 + step.id) * 0.06
      columnRef.current.scale.set(1, (active || hovered ? 1.25 : 1) * pulse, 1)
    }
    // Hide the label when the hub is on the far side of the globe
    const globe = ring?.parent?.parent
    if (labelRef.current && globe) {
      worldNormal.copy(normal).transformDirection(globe.matrixWorld)
      toCamera.copy(camera.position).normalize()
      labelRef.current.style.visibility = worldNormal.dot(toCamera) > 0.12 ? "visible" : "hidden"
    }
  })

  const color = active ? "#10b981" : hovered ? "#67e8f9" : "#22d3ee"
  const select = (event?: { stopPropagation: () => void }) => {
    event?.stopPropagation()
    onSelect(step.id)
  }
  const hover = (on: boolean) => {
    setHovered(on)
    document.body.style.cursor = on ? "pointer" : ""
  }

  return (
    <group position={position} quaternion={orientation}>
      {/* invisible, generous hit area */}
      <mesh onClick={select} onPointerOver={(e) => { e.stopPropagation(); hover(true) }} onPointerOut={() => hover(false)}>
        <sphereGeometry args={[0.075, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh>
        <circleGeometry args={[0.04, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} toneMapped={false} />
      </mesh>
      <mesh ref={ringRef} position={[0, 0, 0.001]}>
        <ringGeometry args={[0.042, 0.052, 32]} />
        <meshBasicMaterial color={color} transparent toneMapped={false} />
      </mesh>
      {/* stock column */}
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <mesh ref={columnRef} position={[0, height / 2, 0]}>
          <cylinderGeometry args={[0.012, 0.016, height, 12]} />
          <meshBasicMaterial color={color} transparent opacity={0.85} toneMapped={false} />
        </mesh>
      </group>
      <Html position={[0, 0, height + 0.03]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
        <div ref={labelRef}>
          <button
            type="button"
            onClick={() => select()}
            onMouseEnter={() => hover(true)}
            onMouseLeave={() => hover(false)}
            style={{ pointerEvents: "auto" }}
            className={`-translate-y-4 flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md transition hover:scale-105 ${
              active
                ? "border-emerald-300/80 bg-emerald-500/30 text-emerald-50"
                : "border-cyan-300/50 bg-slate-950/75 text-cyan-50 hover:border-cyan-200 hover:bg-cyan-500/20"
            }`}
          >
            <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${active ? "bg-emerald-400 text-slate-950" : "bg-cyan-400 text-slate-950"}`}>
              {step.id}
            </span>
            {step.city}
          </button>
        </div>
      </Html>
    </group>
  )
}

/* ---------- Camera fly-to when a step is selected ---------- */
function CameraRig({ target, controls }: { target: THREE.Vector3 | null; controls: React.RefObject<OrbitControlsImpl | null> }) {
  const { camera } = useThree()
  const desired = useMemo(() => new THREE.Vector3(), [])
  const flying = useRef(false)

  useEffect(() => {
    flying.current = Boolean(target)
  }, [target])

  useFrame(() => {
    if (!target || !flying.current) return
    desired.copy(target).normalize().multiplyScalar(CAMERA_DISTANCE * 0.82)
    camera.position.lerp(desired, 0.06)
    camera.lookAt(0, 0, 0)
    controls.current?.update()
    if (camera.position.distanceTo(desired) < 0.01) flying.current = false
  })

  return null
}

function Globe({ steps, selected, onSelect, onAntarctica }: SupplyGlobeProps) {
  const controls = useRef<OrbitControlsImpl | null>(null)
  const points = useMemo(
    () => steps.map((step) => latLonToVector(step.coordinates[1], step.coordinates[0], RADIUS + 0.005)),
    [steps],
  )
  const target = useMemo(() => {
    if (!selected) return null
    const point = points[steps.findIndex((s) => s.id === selected)]
    return point ? point.clone().applyEuler(GLOBE_ROTATION) : null
  }, [points, selected, steps])

  const handleGlobeClick = (event: ThreeEvent<MouseEvent>) => {
    const lat = Math.asin(THREE.MathUtils.clamp(event.point.y / RADIUS, -1, 1)) * (180 / Math.PI)
    if (lat < -62) onAntarctica?.()
  }

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 3, 5]} intensity={1.4} color="#bae6fd" />
      <Stars radius={60} depth={40} count={2500} factor={3} saturation={0} fade speed={0.6} />

      <group rotation={GLOBE_ROTATION}>
        <mesh onClick={handleGlobeClick}>
          <sphereGeometry args={[RADIUS, 96, 96]} />
          <meshStandardMaterial color="#06142e" emissive="#0b2a4a" emissiveIntensity={0.55} roughness={0.85} metalness={0.1} />
        </mesh>
        <LandDots />
        {points.slice(0, -1).map((point, i) => (
          <Route key={i} from={point} to={points[i + 1]} delay={i * 0.21} />
        ))}
        {steps.map((step) => (
          <StepMarker key={step.id} step={step} active={selected === step.id} onSelect={onSelect} />
        ))}
      </group>
      <Atmosphere />

      <OrbitControls
        ref={controls}
        enablePan={false}
        enableZoom
        minDistance={1.9}
        maxDistance={4.2}
        rotateSpeed={0.55}
        zoomSpeed={0.6}
        autoRotate={!selected}
        autoRotateSpeed={0.45}
        enableDamping
        dampingFactor={0.08}
      />
      <CameraRig target={target} controls={controls} />
    </>
  )
}

export default function SupplyGlobe(props: SupplyGlobeProps) {
  return (
    <Canvas
      camera={{ position: [0, 0, CAMERA_DISTANCE], fov: 45 }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
      onPointerMissed={() => (document.body.style.cursor = "")}
    >
      <Globe {...props} />
    </Canvas>
  )
}
