// ------------------------------------------------------------
// DRONE: built from simple shapes (body, arms, motors, propellers,
// landing legs, camera gimbal, LED lights). Every frame it moves to
// its place on the story path, turns to face where it is flying,
// tilts forward when moving, and spins its propellers.
// It also carries the green scanning beam.
// ------------------------------------------------------------
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { story, dronePos, fx } from '../story.js'

const ARMS = [45, 135, 225, 315].map((d) => (d * Math.PI) / 180)

export default function Drone() {
  const group = useRef(), body = useRef(), props = useRef([]), beam = useRef(), beamMat = useRef()
  const prev = useMemo(() => new THREE.Vector3(), [])
  const now = useMemo(() => new THREE.Vector3(), [])
  const heading = useRef(0), tilt = useRef(0)

  useFrame((state, delta) => {
    const p = story.p
    dronePos(p, now)
    // gentle hover bob once airborne
    const air = p > 0.125 ? 1 : 0
    now.y += Math.sin(state.clock.elapsedTime * 2.1) * 0.08 * air
    group.current.position.copy(now)

    // face the flying direction and tilt forward with speed
    const vel = now.clone().sub(prev)
    const speed = Math.hypot(vel.x, vel.z)
    if (speed > 0.02) heading.current = THREE.MathUtils.lerp(heading.current, Math.atan2(vel.x, vel.z), 0.08)
    tilt.current = THREE.MathUtils.lerp(tilt.current, Math.min(speed * 0.6, 0.28), 0.1)
    body.current.rotation.set(tilt.current, heading.current, 0, 'YXZ')
    prev.copy(now)

    // propellers: spin fast when flying, slowly on the pad
    const spin = (p > 0.11 ? 60 : 4) * delta
    props.current.forEach((pr, i) => pr && (pr.rotation.y += i % 2 ? spin : -spin))

    // scanning beam: a cone from the drone to the ground
    const f = fx(p)
    beam.current.visible = f.beam > 0.01
    if (beam.current.visible) {
      const h = now.y
      beam.current.scale.set(1, h, 1)
      beam.current.position.y = -h / 2
      beamMat.current.opacity = 0.16 * f.beam
    }
  })

  const dark = <meshStandardMaterial color="#1b1e22" roughness={0.35} metalness={0.6} />

  return (
    <group ref={group}>
      <group ref={body} scale={1.5}>
        {/* body shell */}
        <mesh castShadow position={[0, 0.02, 0]}>
          <boxGeometry args={[0.34, 0.1, 0.5]} />
          <meshStandardMaterial color="#e9ecef" roughness={0.35} metalness={0.2} />
        </mesh>
        <mesh castShadow position={[0, 0.085, -0.02]}>
          <sphereGeometry args={[0.17, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#f4f6f8" roughness={0.3} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.03, 0.26]}><boxGeometry args={[0.2, 0.04, 0.02]} />{dark}</mesh>

        {ARMS.map((a, i) => {
          const x = Math.sin(a) * 0.42, z = Math.cos(a) * 0.42
          return (
            <group key={i}>
              {/* arm */}
              <mesh castShadow position={[x / 2, 0.02, z / 2]} rotation={[0, a, Math.PI / 2]}>
                <cylinderGeometry args={[0.022, 0.026, 0.48, 10]} />{dark}
              </mesh>
              {/* motor */}
              <mesh castShadow position={[x, 0.05, z]}>
                <cylinderGeometry args={[0.045, 0.05, 0.07, 16]} />{dark}
              </mesh>
              {/* propeller: 2 blades + a faint blur disc */}
              <group ref={(el) => (props.current[i] = el)} position={[x, 0.095, z]}>
                <mesh><boxGeometry args={[0.36, 0.006, 0.035]} /><meshStandardMaterial color="#2a2d31" /></mesh>
                <mesh><cylinderGeometry args={[0.18, 0.18, 0.002, 28]} /><meshBasicMaterial color="#cfd6dc" transparent opacity={0.12} depthWrite={false} /></mesh>
              </group>
              {/* LED: green at the front, red at the back */}
              <mesh position={[x, 0.0, z]}>
                <sphereGeometry args={[0.016, 8, 8]} />
                <meshBasicMaterial color={z > 0 ? '#5dff8a' : '#ff4a3a'} toneMapped={false} />
              </mesh>
              {/* landing legs */}
              <mesh position={[x * 0.45, -0.1, z * 0.45]}>
                <cylinderGeometry args={[0.01, 0.01, 0.2, 6]} />{dark}
              </mesh>
            </group>
          )
        })}
        {/* camera gimbal */}
        <mesh position={[0, -0.06, 0.16]} castShadow><sphereGeometry args={[0.06, 16, 12]} />{dark}</mesh>
        <mesh position={[0, -0.06, 0.215]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.025, 0.025, 0.02, 16]} />
          <meshStandardMaterial color="#0a1a2a" roughness={0.05} metalness={0.9} />
        </mesh>
      </group>

      {/* scanning beam (unit height cone, stretched to reach the ground) */}
      <mesh ref={beam} visible={false}>
        <coneGeometry args={[8, 1, 48, 1, true]} />
        <meshBasicMaterial ref={beamMat} color="#6dffb0" transparent opacity={0.15} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  )
}
