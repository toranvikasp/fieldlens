// ------------------------------------------------------------
// SCAN EFFECTS
//   - a glowing scan line that sweeps over the crops
//   - a digital grid that appears on the land behind it
//   - a pulsing red ring over the critical plot
//   - a gold boundary line around the farm (for the passport)
// ------------------------------------------------------------
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { story, fx, T } from '../story.js'

const W = 110, D = 74

export default function ScanFX() {
  const line = useRef(), lineMat = useRef(), ring = useRef(), ringMat = useRef(), border = useRef()

  // grid drawn in a shader: thick lines on plot borders, thin lines every 3 m,
  // only where the scan has already passed
  const grid = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uScanX: { value: -999 }, uOpacity: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uScanX; uniform float uOpacity; uniform float uTime; varying vec2 vP;
      float lineAt(float x, float step, float w){ float d = abs(mod(x + step*0.5, step) - step*0.5); return 1.0 - smoothstep(0.0, w, d); }
      void main(){
        vec2 p = vP + vec2(54.0, 36.0);
        float big = max(lineAt(p.x, 18.0, 0.25), lineAt(p.y, 18.0, 0.25));
        float small = max(lineAt(p.x, 3.0, 0.06), lineAt(p.y, 3.0, 0.06)) * 0.35;
        float g = max(big, small);
        float behind = smoothstep(uScanX + 1.0, uScanX - 2.0, vP.x);
        float edge = 1.0 - smoothstep(0.0, 6.0, abs(vP.x - uScanX));   // brighter near the scan line
        vec3 col = vec3(0.35, 1.0, 0.65);
        gl_FragColor = vec4(col * (g * (0.55 + edge * 1.5)), (g * behind + edge * 0.0) * uOpacity);
      }`,
  }), [])

  useFrame((state) => {
    const p = story.p, f = fx(p), t = state.clock.elapsedTime
    // scan line
    line.current.visible = f.beam > 0.01
    line.current.position.x = f.scanX
    lineMat.current.opacity = f.beam
    // grid (after the scan it covers the whole farm)
    grid.uniforms.uScanX.value = p > 0.55 ? 999 : f.scanX
    grid.uniforms.uOpacity.value = f.grid
    // alert ring pulses
    ring.current.visible = f.alert > 0
    const k = (t * 0.8) % 1
    ring.current.scale.setScalar(1 + k * 0.6)
    ringMat.current.opacity = (1 - k) * 0.9
    // gold farm boundary
    border.current.visible = f.boundary > 0
    border.current.children.forEach((m) => (m.material.opacity = f.boundary))
  })

  const edges = [
    [0, -D / 2, W + 1, 0.5], [0, D / 2, W + 1, 0.5],
    [-W / 2, 0, 0.5, D + 1], [W / 2, 0, 0.5, D + 1],
  ]

  return (
    <group>
      <mesh ref={line} position={[0, 1.0, 0]} visible={false}>
        <boxGeometry args={[0.5, 0.12, D]} />
        <meshBasicMaterial ref={lineMat} color="#8dffc4" transparent toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.95, 0]} rotation-x={-Math.PI / 2} material={grid}>
        <planeGeometry args={[W, D]} />
      </mesh>
      <mesh ref={ring} position={[T.x, 1.2, T.z]} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[9.2, 9.9, 64]} />
        <meshBasicMaterial ref={ringMat} color="#ff4b3a" transparent toneMapped={false} depthWrite={false} />
      </mesh>
      <group ref={border} visible={false}>
        {edges.map(([x, z, w, d], i) => (
          <mesh key={i} position={[x, 1.1, z]}>
            <boxGeometry args={[w, 0.25, d]} />
            <meshBasicMaterial color="#ffc84a" transparent toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
