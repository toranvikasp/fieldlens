// ------------------------------------------------------------
// SCENE: puts the 3D world together
//   sky + morning sun, soft fog, reflections from the sky,
//   the camera "director" that follows the story path,
//   and a light glow (bloom) for the scan effects.
// ------------------------------------------------------------
import { useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Sky, Environment } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { story, cameraAt, fx } from '../story.js'
import World from './World.jsx'
import Crops from './Crops.jsx'
import Drone from './Drone.jsx'
import ScanFX from './ScanFX.jsx'
import HeroPlant from './HeroPlant.jsx'

const SUN = new THREE.Vector3(120, 26, -70)

function Director({ onStage }) {
  const { camera } = useThree()
  const pos = useMemo(() => new THREE.Vector3(), [])
  const look = useMemo(() => new THREE.Vector3(), [])
  const stage = useRef(-1)
  useFrame((_, delta) => {
    // ease the story position towards the scroll position (smooth, never jumpy)
    story.p += (story.target - story.p) * Math.min(1, delta * 3.2)
    if (Math.abs(story.target - story.p) < 0.0002) story.p = story.target
    cameraAt(story.p, pos, look)
    camera.position.copy(pos)
    camera.lookAt(look)
    // closer shots need a closer "near" plane so leaves are not cut off
    const near = camera.position.y < 3 ? 0.03 : 0.3
    if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix() }
    const s = fx(story.p).stage
    if (s !== stage.current) { stage.current = s; onStage(s) }
  })
  return null
}

function SunLight() {
  // the shadow box follows the camera's target area loosely
  const light = useRef()
  return (
    <directionalLight ref={light} position={SUN.toArray()} intensity={2.6} color="#ffe1b5" castShadow
      shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
      shadow-camera-left={-110} shadow-camera-right={110} shadow-camera-top={90} shadow-camera-bottom={-90}
      shadow-camera-near={10} shadow-camera-far={400} />
  )
}

export default function Scene({ onStage, quality = 1, effects = true, active = true }) {
  return (
    <Canvas
      shadows
      frameloop={active ? 'always' : 'never'}
      dpr={quality < 1 ? 1 : [1, 1.6]}
      camera={{ fov: 42, near: 0.3, far: 1600, position: [-140, 62, 120] }}
      gl={{ antialias: !effects, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
    >
      <fog attach="fog" args={['#dfe4dc', 280, 1300]} />
      <Sky sunPosition={SUN.toArray()} turbidity={3.5} rayleigh={1.1} mieCoefficient={0.004} mieDirectionalG={0.86} distance={4500} />
      {/* reflections & soft light taken from the same sky */}
      <Environment resolution={128} frames={1}>
        <Sky sunPosition={SUN.toArray()} turbidity={3.5} rayleigh={1.1} />
      </Environment>
      <hemisphereLight args={['#cfe0ff', '#5b4b2b', 0.3]} />
      <SunLight />

      <World />
      <Crops quality={quality} />
      <HeroPlant />
      <ScanFX />
      <Drone />
      <Director onStage={onStage} />

      {effects && (
        <EffectComposer multisampling={4}>
          <Bloom intensity={0.7} luminanceThreshold={0.92} luminanceSmoothing={0.2} mipmapBlur />
          <Vignette offset={0.25} darkness={0.55} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
