// ------------------------------------------------------------
// HERO PLANT: one detailed rice plant in the critical plot.
// The camera dives down to it. Some leaves have disease marks
// (drawn on a canvas texture), and AI detection boxes appear on them.
// ------------------------------------------------------------
import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { story, HERO } from '../story.js'

// leaf colour texture; "sick" leaves get yellow-brown streak lesions
function leafTexture(sick) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 512
  const g = c.getContext('2d')
  const grad = g.createLinearGradient(0, 512, 0, 0)
  grad.addColorStop(0, '#3e6f1f'); grad.addColorStop(0.5, '#5f9a2d'); grad.addColorStop(1, sick ? '#b6a54a' : '#78ad38')
  g.fillStyle = grad; g.fillRect(0, 0, 64, 512)
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(30, 0, 4, 512)   // midrib
  if (sick) {
    // lesions: yellow halo with a brown centre, stretched along the leaf
    ;[[200, 70], [300, 50], [150, 30]].forEach(([y, h]) => {
      g.fillStyle = 'rgba(214,190,70,.95)'; g.beginPath(); g.ellipse(32, y, 26, h, 0, 0, 7); g.fill()
      g.fillStyle = 'rgba(120,78,30,.95)'; g.beginPath(); g.ellipse(30, y, 14, h * 0.7, 0, 0, 7); g.fill()
      g.fillStyle = 'rgba(70,40,15,.8)'; g.beginPath(); g.ellipse(30, y, 6, h * 0.45, 0, 0, 7); g.fill()
    })
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

// a long, thin leaf that arches outwards: shape at height fraction t
const LEN = 1.05
function bend(t, lean) { return { y: LEN * t * (1 - lean * 0.25 * t), out: lean * t * t * 0.55 } }

function makeLeaf(lean) {
  const g = new THREE.PlaneGeometry(0.05, 1, 1, 16)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5
    const { y, out } = bend(t, lean)
    p.setXYZ(i, p.getX(i) * (1 - t * 0.85) * 1.0, y, out)
  }
  g.computeVertexNormals()
  return g
}

const LEAVES = Array.from({ length: 16 }, (_, i) => ({
  rot: (i / 16) * Math.PI * 2 + (i % 3) * 0.3,
  lean: 0.5 + (i % 4) * 0.22,
  sick: [1, 6, 11].includes(i),
}))

export default function HeroPlant() {
  const tex = useMemo(() => ({ ok: leafTexture(false), sick: leafTexture(true) }), [])
  const geos = useMemo(() => LEAVES.map((l) => makeLeaf(l.lean)), [])
  const [show, setShow] = useState(false)
  const group = useRef()

  // where the lesion centres are in 3D (to place the AI boxes)
  const marks = useMemo(() => LEAVES.filter((l) => l.sick).map((l, k) => {
    const t = [0.6, 0.42, 0.7][k]
    const { y, out } = bend(t, l.lean)
    return { pos: [Math.sin(l.rot) * out, y, Math.cos(l.rot) * out], conf: [94, 89, 91][k] }
  }), [])

  useFrame((state) => {
    const p = story.p
    const on = p > 0.69 && p < 0.765
    if (on !== show) setShow(on)
    // tiny sway so the close-up feels alive
    group.current.rotation.z = Math.sin(state.clock.elapsedTime * 1.3) * 0.015
  })

  return (
    <group ref={group} position={[HERO.x, 0.04, HERO.z]}>
      {LEAVES.map((l, i) => (
        <mesh key={i} geometry={geos[i]} rotation-y={l.rot} castShadow>
          <meshStandardMaterial map={l.sick ? tex.sick : tex.ok} side={THREE.DoubleSide} roughness={0.6} />
        </mesh>
      ))}
      {/* stems at the base */}
      <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.03, 0.05, 0.24, 10]} /><meshStandardMaterial color="#557d2a" /></mesh>
      {show && marks.map((m, i) => (
        <Html key={i} position={m.pos} center zIndexRange={[20, 0]}>
          <div className="ai-box" style={{ animationDelay: `${i * 0.25}s` }}>
            <span>Blight · {m.conf}%</span>
          </div>
        </Html>
      ))}
    </group>
  )
}
