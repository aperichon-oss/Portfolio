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

/* ---------- Animated route between two steps ---------- */
function Route({ from, to, delay }: { from: THREE.Vector3; to: THREE.Vector3; delay: number }) {
  const pulseRef = useRef<THREE.Mesh>(null)

  const { curve, geometry } = useMemo(() => {
    const mid = from.clone().add(to).multiplyScalar(0.5)
    const lift = 1 + from.distanceTo(to) * 0.45
    mid.normalize().multiplyScalar(RADIUS * lift)
    const c = new THREE.QuadraticBezierCurve3(from, mid, to)
    return { curve: c, geometry: new THREE.TubeGeometry(c, 64, 0.0045, 6, false) }
  }, [from, to])

  useFrame(({ clock }) => {
    if (!pulseRef.current) return
    const t = ((clock.getElapsedTime() * 0.35 + delay) % 1 + 1) % 1
    pulseRef.current.position.copy(curve.getPoint(t))
  })

  return (
    <group>
      <mesh geometry={geometry}>
        <meshBasicMaterial color="#34d399" transparent opacity={0.55} toneMapped={false} />
      </mesh>
      <mesh ref={pulseRef}>
        <sphereGeometry args={[0.016, 12, 12]} />
        <meshBasicMaterial color="#a7f3d0" toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------- Clickable step marker with label ---------- */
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
  const labelRef = useRef<HTMLDivElement>(null)
  const [hovered, setHovered] = useState(false)
  const position = useMemo(() => latLonToVector(step.coordinates[1], step.coordinates[0], RADIUS + 0.01), [step])
  const normal = useMemo(() => position.clone().normalize(), [position])
  const orientation = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal), [normal])
  const worldNormal = useMemo(() => new THREE.Vector3(), [])
  const toCamera = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ clock, camera }) => {
    const ring = ringRef.current
    if (ring) {
      const s = 1 + ((clock.getElapsedTime() * 0.8 + step.id * 0.17) % 1) * 1.8
      ring.scale.setScalar(s)
      const material = ring.material as THREE.MeshBasicMaterial
      material.opacity = 1 - (s - 1) / 1.8
    }
    // Hide the HTML label when the marker is on the far side of the globe
    const globe = ring?.parent?.parent // marker group -> globe group
    if (labelRef.current && globe) {
      worldNormal.copy(normal).transformDirection(globe.matrixWorld)
      toCamera.copy(camera.position).normalize()
      const facing = worldNormal.dot(toCamera)
      labelRef.current.style.opacity = facing > 0.15 ? "1" : "0"
      labelRef.current.style.pointerEvents = facing > 0.15 ? "auto" : "none"
    }
  })

  const color = active ? "#10b981" : hovered ? "#67e8f9" : "#0ea5e9"

  return (
    <group position={position} quaternion={orientation}>
      <mesh
        onClick={(event) => {
          event.stopPropagation()
          onSelect(step.id)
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
        <circleGeometry args={[active ? 0.045 : 0.035, 32]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh ref={ringRef} position={[0, 0, 0.001]}>
        <ringGeometry args={[0.04, 0.05, 32]} />
        <meshBasicMaterial color={color} transparent toneMapped={false} />
      </mesh>
      <Html position={[0, 0, 0.02]} center zIndexRange={[20, 0]}>
        <div ref={labelRef} className="transition-opacity duration-200">
          <button
            type="button"
            onClick={() => onSelect(step.id)}
            className={`-translate-y-7 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md transition ${
              active
                ? "border-emerald-300/70 bg-emerald-500/25 text-emerald-100"
                : "border-cyan-300/40 bg-slate-950/70 text-cyan-100 hover:border-cyan-200"
            }`}
          >
            <span className="mr-1 text-cyan-300">{step.id}</span>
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
          <Route key={i} from={point} to={points[i + 1]} delay={i * 0.18} />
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
