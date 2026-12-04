"use client"

/* The kart and its driver: "Scrapy", a little scraping robot (it collects the
   world records), driving a yellow cab-styled kart. Original design built
   from 3D primitives. */

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { RoundedBox } from "@react-three/drei"
import * as THREE from "three"
import { canvasTexture, checkerTexture, softDot } from "./nyc/textures"

const YELLOW = "#f7c21a"
const WHITE = "#eef1fb"
const CYAN = "#4df3ff"

/** Drift state shared with the game loop: side (0 = not drifting), charge tier 0-3, boost time left, hop height. */
export type DriftFx = { level: number; boost: number; hop: number; side: number }

const SPARK_COLORS = ["#ffffff", "#4dc3ff", "#ff9a2e", "#d66bff"]

export function Kart({
  steer,
  wheelSpin,
  lean,
  drift,
}: {
  steer: React.RefObject<number>
  wheelSpin: React.RefObject<number>
  lean: React.RefObject<number>
  drift?: React.RefObject<DriftFx>
}) {
  const sparks = useRef<(THREE.Sprite | null)[]>([])
  const flames = useRef<(THREE.Sprite | null)[]>([])
  const glow = useMemo(() => softDot(), [])
  const body = useRef<THREE.Group>(null)
  const frontWheels = useRef<(THREE.Group | null)[]>([])
  const wheels = useRef<(THREE.Mesh | null)[]>([])
  const eyes = useRef<THREE.Group>(null)
  const antenna = useRef<THREE.MeshBasicMaterial>(null)
  const scarf = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)

  const checker = useMemo(() => checkerTexture(18, 2), [])
  const roofSign = useMemo(
    () =>
      canvasTexture(256, 96, (ctx) => {
        ctx.fillStyle = "#fff7d6"
        ctx.fillRect(0, 0, 256, 96)
        ctx.fillStyle = "#1a1a22"
        ctx.font = '900 64px "Arial Black", Impact, sans-serif'
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText("NYC", 128, 52)
      }),
    [],
  )
  const number = useMemo(
    () =>
      canvasTexture(256, 96, (ctx) => {
        ctx.fillStyle = "#16151d"
        ctx.fillRect(0, 0, 256, 96)
        ctx.fillStyle = YELLOW
        ctx.font = '900 70px "Arial Black", Impact, sans-serif'
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText("42", 128, 52)
      }),
    [],
  )

  useFrame(({ clock }, dt) => {
    const t = clock.getElapsedTime()
    const s = steer.current ?? 0
    const fx = drift?.current
    // drift sparks behind the rear wheels, colour = mini-turbo charge
    sparks.current.forEach((sp, i) => {
      if (!sp) return
      const on = !!fx && fx.side !== 0
      sp.visible = on
      if (!on) return
      const wheelX = i % 2 ? 0.95 : -0.95
      sp.position.set(wheelX + (Math.random() - 0.5) * 0.4, 0.15 + Math.random() * 0.35, -1.25 - Math.random() * 0.5)
      sp.scale.setScalar(0.25 + Math.random() * 0.35 + fx.level * 0.06)
      ;(sp.material as THREE.SpriteMaterial).color.set(SPARK_COLORS[Math.min(3, fx.level)])
    })
    flames.current.forEach((f, i) => {
      if (!f) return
      const on = !!fx && fx.boost > 0
      f.visible = on
      if (!on) return
      f.position.set(i % 2 ? 0.4 : -0.4, 0.55, -1.55 - Math.random() * 0.25)
      f.scale.set(0.45 + Math.random() * 0.2, 0.45 + Math.random() * 0.2, 1)
    })
    frontWheels.current.forEach((g) => g && (g.rotation.y = s * 0.45))
    wheels.current.forEach((w) => w && (w.rotation.x = wheelSpin.current ?? 0))
    if (body.current) {
      body.current.rotation.z = THREE.MathUtils.lerp(body.current.rotation.z, -(lean.current ?? 0) * 0.08, 0.15)
      body.current.position.y = 0.05 + (fx?.hop ?? 0) + Math.sin(t * 30) * 0.012 * Math.min(1, Math.abs(wheelSpin.current ?? 0))
    }
    if (eyes.current) {
      const blink = t % 3.2 < 0.12 ? 0.15 : 1
      eyes.current.scale.y = THREE.MathUtils.lerp(eyes.current.scale.y, blink, Math.min(1, dt * 30))
      eyes.current.position.x = THREE.MathUtils.lerp(eyes.current.position.x, s * 0.05, Math.min(1, dt * 8))
    }
    if (head.current) head.current.rotation.y = THREE.MathUtils.lerp(head.current.rotation.y, s * 0.25, Math.min(1, dt * 6))
    if (antenna.current) antenna.current.color.set(Math.sin(t * 5) > 0 ? "#ff3b5c" : "#5a1020")
    if (scarf.current) {
      scarf.current.rotation.x = 0.35 + Math.sin(t * 11) * 0.12
      scarf.current.rotation.y = Math.sin(t * 7) * 0.15
    }
  })

  const wheel = (x: number, z: number, front: boolean, k: number) => (
    <group
      key={k}
      position={[x, 0.4, z]}
      ref={
        front
          ? (el) => {
              frontWheels.current[k] = el
            }
          : undefined
      }
    >
      <mesh
        rotation={[0, 0, Math.PI / 2]}
        ref={(el) => {
          wheels.current[k] = el
        }}
      >
        <cylinderGeometry args={[0.42, 0.42, 0.42, 18]} />
        <meshToonMaterial color="#1c1b22" />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[x > 0 ? 0.215 : -0.215, 0, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.02, 12]} />
        <meshToonMaterial color={YELLOW} />
      </mesh>
    </group>
  )

  return (
    <group>
      {/* shadow blob */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[1.5, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      {wheel(0.9, 0.95, true, 0)}
      {wheel(-0.9, 0.95, true, 1)}
      {wheel(0.95, -0.95, false, 2)}
      {wheel(-0.95, -0.95, false, 3)}

      <group ref={body}>
        {/* yellow-cab chassis */}
        <RoundedBox args={[1.5, 0.4, 2.5]} radius={0.12} position={[0, 0.56, 0]}>
          <meshToonMaterial color={YELLOW} />
        </RoundedBox>
        <RoundedBox args={[1.3, 0.3, 0.8]} radius={0.1} position={[0, 0.64, 1.35]} rotation={[0.32, 0, 0]}>
          <meshToonMaterial color={YELLOW} />
        </RoundedBox>
        {[0.77, -0.77].map((x) => (
          <mesh key={x} position={[x, 0.6, 0]} rotation={[0, x > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
            <planeGeometry args={[2.2, 0.17]} />
            <meshBasicMaterial map={checker} />
          </mesh>
        ))}
        <mesh position={[0, 0.44, 1.78]}>
          <boxGeometry args={[1.5, 0.12, 0.12]} />
          <meshToonMaterial color="#c9ccd8" />
        </mesh>
        {[0.5, -0.5].map((x) => (
          <group key={x}>
            <mesh position={[x, 0.64, 1.7]}>
              <sphereGeometry args={[0.13, 12, 12]} />
              <meshBasicMaterial color="#fff6d0" toneMapped={false} />
            </mesh>
            <mesh position={[x * 1.1, 0.6, -1.27]}>
              <boxGeometry args={[0.3, 0.12, 0.04]} />
              <meshBasicMaterial color="#ff2a3a" toneMapped={false} />
            </mesh>
          </group>
        ))}
        {/* rear wing with the number 42 (as in 42nd Street) */}
        {[0.55, -0.55].map((x) => (
          <mesh key={x} position={[x, 0.95, -1.15]}>
            <boxGeometry args={[0.08, 0.5, 0.12]} />
            <meshToonMaterial color="#16151d" />
          </mesh>
        ))}
        <mesh position={[0, 1.22, -1.18]}>
          <boxGeometry args={[1.5, 0.08, 0.45]} />
          <meshToonMaterial color="#16151d" />
        </mesh>
        <mesh position={[0, 1.27, -1.18]} rotation={[-Math.PI / 2, 0, Math.PI]}>
          <planeGeometry args={[0.9, 0.34]} />
          <meshBasicMaterial map={number} />
        </mesh>
        {/* seat + steering wheel */}
        <mesh position={[0, 1.05, -0.62]}>
          <boxGeometry args={[0.9, 0.9, 0.22]} />
          <meshToonMaterial color="#26252e" />
        </mesh>
        <mesh position={[0, 1.08, 0.45]} rotation={[-0.9, 0, 0]}>
          <torusGeometry args={[0.24, 0.05, 8, 20]} />
          <meshToonMaterial color="#1a1a1e" />
        </mesh>
        {/* taxi roof light on a little mast behind the seat */}
        <mesh position={[0, 1.75, -0.78]}>
          <cylinderGeometry args={[0.03, 0.03, 0.5, 6]} />
          <meshToonMaterial color="#16151d" />
        </mesh>
        <mesh position={[0, 2.08, -0.78]}>
          <boxGeometry args={[0.62, 0.22, 0.2]} />
          <meshBasicMaterial color="#fff7d6" toneMapped={false} />
        </mesh>
        {[0.101, -0.101].map((z) => (
          <mesh key={z} position={[0, 2.08, -0.78 + z]} rotation={[0, z > 0 ? 0 : Math.PI, 0]}>
            <planeGeometry args={[0.6, 0.2]} />
            <meshBasicMaterial map={roofSign} toneMapped={false} />
          </mesh>
        ))}

        {/* Scrapy, the scraping robot */}
        <group position={[0, 0.78, -0.22]}>
          <RoundedBox args={[0.72, 0.72, 0.5]} radius={0.16} position={[0, 0.55, 0]}>
            <meshToonMaterial color={WHITE} />
          </RoundedBox>
          <mesh position={[0, 0.58, 0.255]}>
            <circleGeometry args={[0.11, 16]} />
            <meshBasicMaterial color={CYAN} toneMapped={false} />
          </mesh>
          {/* arms reaching for the wheel */}
          {[0.36, -0.36].map((x) => (
            <group key={x}>
              <mesh position={[x * 0.95, 0.6, 0.32]} rotation={[1.2, 0, x > 0 ? -0.2 : 0.2]}>
                <capsuleGeometry args={[0.08, 0.45, 3, 8]} />
                <meshToonMaterial color="#c9cede" />
              </mesh>
              <mesh position={[x * 0.62, 0.5, 0.62]}>
                <sphereGeometry args={[0.1, 10, 10]} />
                <meshToonMaterial color={YELLOW} />
              </mesh>
            </group>
          ))}
          {/* neck, wrapped in a red scarf flapping in the wind */}
          <mesh position={[0, 0.98, 0]}>
            <cylinderGeometry args={[0.2, 0.24, 0.26, 16]} />
            <meshToonMaterial color="#c9cede" />
          </mesh>
          <mesh position={[0, 0.94, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.25, 0.08, 8, 20]} />
            <meshToonMaterial color="#e0193f" />
          </mesh>
          <group ref={scarf} position={[0.1, 0.94, -0.26]}>
            <mesh position={[0, -0.05, -0.32]}>
              <boxGeometry args={[0.16, 0.04, 0.62]} />
              <meshToonMaterial color="#e0193f" />
            </mesh>
          </group>
          {/* head */}
          <group ref={head} position={[0, 1.33, 0.02]}>
            <RoundedBox args={[0.82, 0.62, 0.62]} radius={0.2}>
              <meshToonMaterial color={WHITE} />
            </RoundedBox>
            <RoundedBox args={[0.64, 0.42, 0.06]} radius={0.08} position={[0, -0.01, 0.29]}>
              <meshToonMaterial color="#10121c" />
            </RoundedBox>
            <group ref={eyes} position={[0, 0.02, 0.33]}>
              {[0.13, -0.13].map((x) => (
                <mesh key={x} position={[x, 0, 0]}>
                  <capsuleGeometry args={[0.05, 0.09, 3, 8]} />
                  <meshBasicMaterial color={CYAN} toneMapped={false} />
                </mesh>
              ))}
            </group>
            <mesh position={[0, -0.12, 0.33]} rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[0.06, 0.015, 6, 12, Math.PI]} />
              <meshBasicMaterial color={CYAN} toneMapped={false} />
            </mesh>
            {/* headphone ears */}
            {[0.43, -0.43].map((x) => (
              <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.16, 0.16, 0.1, 16]} />
                <meshToonMaterial color={YELLOW} />
              </mesh>
            ))}
            <mesh>
              <torusGeometry args={[0.43, 0.035, 6, 20, Math.PI]} />
              <meshToonMaterial color="#26252e" />
            </mesh>
            {/* antenna */}
            <mesh position={[0.18, 0.48, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.32, 6]} />
              <meshToonMaterial color="#26252e" />
            </mesh>
            <mesh position={[0.18, 0.66, 0]}>
              <sphereGeometry args={[0.07, 10, 10]} />
              <meshBasicMaterial ref={antenna} color="#ff3b5c" toneMapped={false} />
            </mesh>
          </group>
        </group>

        {/* drift sparks and mini-turbo flames */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <sprite
            key={`s${i}`}
            visible={false}
            ref={(el) => {
              sparks.current[i] = el
            }}
          >
            <spriteMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
        ))}
        {[0, 1].map((i) => (
          <sprite
            key={`f${i}`}
            visible={false}
            ref={(el) => {
              flames.current[i] = el
            }}
          >
            <spriteMaterial map={glow} color="#7fd8ff" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
        ))}

        {/* exhausts */}
        {[0.4, -0.4].map((x) => (
          <mesh key={x} position={[x, 0.55, -1.32]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.09, 0.11, 0.3, 10]} />
            <meshToonMaterial color="#9ca3af" />
          </mesh>
        ))}
      </group>
    </group>
  )
}
