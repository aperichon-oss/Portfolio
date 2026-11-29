"use client"

/* The kart and its driver: an original design built from 3D primitives,
   inspired by the portfolio illustration (raspberry body, cream stripes,
   gold star, long brown hair, grey blazer). */

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

function starShape() {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.32 : 0.14
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  return shape
}

export function Kart({ steer, wheelSpin, lean }: { steer: React.RefObject<number>; wheelSpin: React.RefObject<number>; lean: React.RefObject<number> }) {
  const body = useRef<THREE.Group>(null)
  const frontWheels = useRef<(THREE.Group | null)[]>([])
  const wheels = useRef<(THREE.Mesh | null)[]>([])
  const hair = useRef<THREE.Mesh>(null)
  const star = useMemo(() => new THREE.ExtrudeGeometry(starShape(), { depth: 0.05, bevelEnabled: false }), [])

  useFrame(({ clock }) => {
    frontWheels.current.forEach((g) => g && (g.rotation.y = (steer.current ?? 0) * 0.45))
    wheels.current.forEach((w) => w && (w.rotation.x = wheelSpin.current ?? 0))
    if (body.current) {
      body.current.rotation.z = THREE.MathUtils.lerp(body.current.rotation.z, -(lean.current ?? 0) * 0.08, 0.15)
      body.current.position.y = 0.05 + Math.sin(clock.getElapsedTime() * 30) * 0.012 * Math.min(1, Math.abs(wheelSpin.current ?? 0))
    }
    if (hair.current) hair.current.rotation.x = 0.25 + Math.sin(clock.getElapsedTime() * 8) * 0.06
  })

  const wheel = (x: number, z: number, front: boolean, k: number) => (
    <group key={k} position={[x, 0.4, z]} ref={front ? (el) => {
      frontWheels.current[k] = el
    } : undefined}>
      <mesh rotation={[0, 0, Math.PI / 2]} ref={(el) => {
        wheels.current[k] = el
      }} castShadow>
        <cylinderGeometry args={[0.4, 0.4, 0.38, 18]} />
        <meshStandardMaterial color="#1f1f24" roughness={0.9} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[x > 0 ? 0.2 : -0.2, 0, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.02, 12]} />
        <meshStandardMaterial color="#d4a017" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  )

  return (
    <group>
      {/* shadow blob */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[1.5, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.22} />
      </mesh>
      {wheel(0.9, 0.95, true, 0)}
      {wheel(-0.9, 0.95, true, 1)}
      {wheel(0.95, -0.95, false, 2)}
      {wheel(-0.95, -0.95, false, 3)}
      <group ref={body}>
        {/* chassis */}
        <mesh position={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[1.5, 0.38, 2.5]} />
          <meshStandardMaterial color="#d9506b" roughness={0.45} />
        </mesh>
        {/* nose */}
        <mesh position={[0, 0.62, 1.35]} rotation={[0.35, 0, 0]} castShadow>
          <boxGeometry args={[1.3, 0.3, 0.7]} />
          <meshStandardMaterial color="#d9506b" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.8, 1.32]} rotation={[0.35 - Math.PI / 2, 0, 0]}>
          <primitive object={star} attach="geometry" />
          <meshStandardMaterial color="#e8b931" metalness={0.5} roughness={0.35} />
        </mesh>
        {/* cream side stripes */}
        {[0.76, -0.76].map((x) => (
          <mesh key={x} position={[x, 0.6, 0]}>
            <boxGeometry args={[0.03, 0.16, 2.2]} />
            <meshStandardMaterial color="#f3e0bf" />
          </mesh>
        ))}
        {/* gold bumper */}
        <mesh position={[0, 0.45, 1.75]}>
          <boxGeometry args={[1.5, 0.12, 0.12]} />
          <meshStandardMaterial color="#d4a017" metalness={0.6} roughness={0.3} />
        </mesh>
        {/* headlights */}
        {[0.5, -0.5].map((x) => (
          <mesh key={x} position={[x, 0.62, 1.68]}>
            <sphereGeometry args={[0.12, 12, 12]} />
            <meshStandardMaterial color="#fff7d6" emissive="#ffe9a0" emissiveIntensity={0.8} />
          </mesh>
        ))}
        {/* seat */}
        <mesh position={[0, 1.05, -0.65]} castShadow>
          <boxGeometry args={[0.9, 0.9, 0.25]} />
          <meshStandardMaterial color="#26262b" />
        </mesh>
        {/* steering wheel */}
        <mesh position={[0, 1.05, 0.45]} rotation={[-0.9, 0, 0]}>
          <torusGeometry args={[0.24, 0.05, 8, 20]} />
          <meshStandardMaterial color="#1a1a1e" />
        </mesh>

        {/* driver: grey blazer, long brown hair */}
        <group position={[0, 0.75, -0.25]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <boxGeometry args={[0.72, 0.75, 0.42]} />
            <meshStandardMaterial color="#5f5f68" roughness={0.8} />
          </mesh>
          {/* black top under blazer */}
          <mesh position={[0, 0.62, 0.215]}>
            <boxGeometry args={[0.26, 0.5, 0.02]} />
            <meshStandardMaterial color="#141416" />
          </mesh>
          {/* arms to the wheel */}
          {[0.33, -0.33].map((x) => (
            <mesh key={x} position={[x * 0.9, 0.55, 0.38]} rotation={[1.15, 0, x > 0 ? -0.25 : 0.25]} castShadow>
              <boxGeometry args={[0.17, 0.62, 0.17]} />
              <meshStandardMaterial color="#5f5f68" />
            </mesh>
          ))}
          {/* head */}
          <mesh position={[0, 1.18, 0.02]} castShadow>
            <sphereGeometry args={[0.3, 20, 20]} />
            <meshStandardMaterial color="#f0c8a4" roughness={0.7} />
          </mesh>
          {/* hair cap */}
          <mesh position={[0, 1.24, -0.04]} castShadow>
            <sphereGeometry args={[0.33, 20, 20, 0, Math.PI * 2, 0, Math.PI / 1.7]} />
            <meshStandardMaterial color="#6b3a1f" roughness={0.9} />
          </mesh>
          {/* long hair flowing back */}
          <mesh ref={hair} position={[0, 0.95, -0.28]} castShadow>
            <boxGeometry args={[0.6, 0.75, 0.16]} />
            <meshStandardMaterial color="#6b3a1f" roughness={0.9} />
          </mesh>
        </group>

        {/* rear exhaust */}
        {[0.4, -0.4].map((x) => (
          <mesh key={x} position={[x, 0.55, -1.32]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.09, 0.11, 0.3, 10]} />
            <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.25} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
