// ------------------------------------------------------------
// WORLD: everything around the crops.
//   land with gentle hills · flooded paddy plots · raised earth borders (bunds)
//   water channel · farmhouse · landing pad · coconut palms · trees
// ------------------------------------------------------------
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { FARM, plotCenter, PAD } from '../story.js'

// ---------- tiny noise function for natural-looking variation ----------
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w
}
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15

const insideFarm = (x, z, pad = 0) => Math.abs(x) < 56 + pad && Math.abs(z) < 38 + pad

/* ---------------- land ---------------- */
function grassTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 9000; i++) {
    const l = 90 + Math.random() * 90
    g.fillStyle = `rgba(${l},${l + 10},${l - 20},.5)`
    g.fillRect(Math.random() * 256, Math.random() * 256, 1, 2 + Math.random() * 3)
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(260, 260); t.colorSpace = THREE.SRGBColorSpace
  return t
}

function Land() {
  const grassMap = useMemo(grassTexture, [])
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1400, 1400, 220, 220)
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.position, colors = []
    const grass = new THREE.Color('#6f8f3a'), dryGrass = new THREE.Color('#9a9a52'), dark = new THREE.Color('#4b6b2a'), c = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i)
      const r = Math.hypot(x / 1.3, z)
      // flat around the farm, rolling hills far away
      const hills = THREE.MathUtils.smoothstep(r, 160, 520) * fbm(x * 0.004, z * 0.004) * 70
      p.setY(i, hills - 0.05 + fbm(x * 0.05, z * 0.05) * 0.25)
      const n = fbm(x * 0.02 + 7, z * 0.02)
      c.copy(dark).lerp(grass, n).lerp(dryGrass, Math.max(0, fbm(x * 0.008, z * 0.008) - 0.45))
      colors.push(c.r, c.g, c.b)
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial vertexColors map={grassMap} roughness={0.95} />
    </mesh>
  )
}

/* ---------------- paddy plots, bunds, channel ---------------- */
function mudTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#5a4630'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `rgba(${40 + Math.random() * 50},${30 + Math.random() * 40},${20 + Math.random() * 20},${Math.random() * 0.25})`
    g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 6, 1 + Math.random() * 3)
  }
  // faint planting rows
  g.fillStyle = 'rgba(30,22,12,.25)'
  for (let y = 0; y < 256; y += 9) g.fillRect(0, y, 256, 2)
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.SRGBColorSpace
  return t
}

function Paddies() {
  const mud = useMemo(mudTexture, [])
  const plots = []
  for (let c = 0; c < FARM.cols; c++) for (let r = 0; r < FARM.rows; r++) plots.push(plotCenter(c, r))
  // bund lines between plots
  const bunds = []
  for (let c = 0; c <= FARM.cols; c++) bunds.push({ x: -54 + c * FARM.pitch, z: 0, w: 1.6, d: 74 })
  for (let r = 0; r <= FARM.rows; r++) bunds.push({ x: 0, z: -36 + r * FARM.pitch, w: 110, d: 1.6 })
  return (
    <group>
      {/* wet mud with a thin layer of water: shiny, reflects the sky */}
      {plots.map((p, i) => (
        <mesh key={i} position={[p.x, 0.03, p.z]} rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[FARM.plot + 0.4, FARM.plot + 0.4]} />
          <meshStandardMaterial map={mud} color="#6f6350" roughness={0.75} metalness={0} envMapIntensity={0.5} />
        </mesh>
      ))}
      {bunds.map((b, i) => (
        <mesh key={i} position={[b.x, 0.16, b.z]} receiveShadow castShadow>
          <boxGeometry args={[b.w, 0.34, b.d]} />
          <meshStandardMaterial color="#7d7a45" roughness={1} />
        </mesh>
      ))}
      {/* irrigation channel along the farm */}
      <mesh position={[0, 0.06, 43]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[220, 3.2]} />
        <meshStandardMaterial color="#3f6f7c" roughness={0.05} metalness={0.4} envMapIntensity={1.5} />
      </mesh>
      {/* dirt road */}
      <mesh position={[-62, 0.02, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[5, 300]} />
        <meshStandardMaterial color="#a48c64" roughness={1} />
      </mesh>
    </group>
  )
}

/* ---------------- farmhouse + landing pad ---------------- */
function padTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#2b2f2c'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill()
  g.strokeStyle = '#f2c230'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 100, 0, 7); g.stroke()
  g.fillStyle = '#f4f1e8'; g.font = 'bold 120px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', 128, 136)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

function Farmhouse() {
  const pad = useMemo(padTexture, [])
  return (
    <group>
      <group position={[-78, 0, 40]} rotation-y={0.3}>
        <mesh position={[0, 1.7, 0]} castShadow receiveShadow>
          <boxGeometry args={[9, 3.4, 6.5]} />
          <meshStandardMaterial color="#e8dfcb" roughness={0.9} />
        </mesh>
        {/* clay tile roof */}
        <mesh position={[0, 4.4, 0]} rotation-y={Math.PI / 4} scale={[1, 1, 0.72]} castShadow>
          <coneGeometry args={[7.2, 2.4, 4]} />
          <meshStandardMaterial color="#a8472c" roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.1, 3.27]}><boxGeometry args={[1.2, 2.2, 0.08]} /><meshStandardMaterial color="#5b3a22" /></mesh>
        {[-2.8, 2.8].map((x) => (
          <mesh key={x} position={[x, 1.9, 3.27]}><boxGeometry args={[1.3, 1, 0.08]} /><meshStandardMaterial color="#2c3e4a" roughness={0.2} metalness={0.4} /></mesh>
        ))}
        {/* water tank */}
        <mesh position={[5.6, 2.2, -1.5]} castShadow><cylinderGeometry args={[0.9, 0.9, 1.6, 20]} /><meshStandardMaterial color="#2a2d2b" /></mesh>
        <mesh position={[5.6, 0.7, -1.5]}><boxGeometry args={[1.2, 1.4, 1.2]} /><meshStandardMaterial color="#9a9488" /></mesh>
        {/* storage shed */}
        <mesh position={[-8, 1.3, -3]} castShadow><boxGeometry args={[5, 2.6, 4]} /><meshStandardMaterial color="#8d8a80" roughness={0.6} metalness={0.3} /></mesh>
      </group>
      <mesh position={[PAD.x, 0.06, PAD.z]} rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[2.4, 48]} />
        <meshStandardMaterial map={pad} roughness={0.7} />
      </mesh>
    </group>
  )
}

/* ---------------- coconut palms + trees (instanced) ---------------- */
function palmGeometries() {
  // trunk: slightly curved, tapering cylinder
  const trunk = new THREE.CylinderGeometry(0.16, 0.3, 10, 7, 10)
  trunk.translate(0, 5, 0)
  const tp = trunk.attributes.position
  for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); tp.setX(i, tp.getX(i) + (y / 10) ** 2 * 1.1) }
  trunk.computeVertexNormals()
  // fronds: long leaves arching down from the top
  const fronds = []
  for (let k = 0; k < 11; k++) {
    const f = new THREE.PlaneGeometry(1.1, 4.6, 1, 8)
    const fp = f.attributes.position
    for (let i = 0; i < fp.count; i++) {
      const t = (fp.getY(i) + 2.3) / 4.6
      fp.setX(i, fp.getX(i) * (1 - t * 0.85) * (1 - Math.abs(t - 0.4)))
      fp.setZ(i, -t * t * 2.0)
    }
    f.rotateX(-Math.PI / 2 + 0.5)
    f.translate(0, 0, 2.2)
    f.rotateY((k / 11) * Math.PI * 2 + (k % 2) * 0.2)
    f.translate(1.1, 10, 0)
    fronds.push(f)
  }
  const crown = mergeGeometries(fronds)
  crown.computeVertexNormals()
  return { trunk, crown }
}

function treeGeometries() {
  const trunk = new THREE.CylinderGeometry(0.25, 0.4, 3, 6); trunk.translate(0, 1.5, 0)
  // crown = several lumpy blobs merged together, so it looks like real foliage
  const blobs = [[0, 4.8, 0, 2.6], [1.6, 4.2, 0.6, 1.9], [-1.4, 4.4, -0.7, 2.0], [0.3, 6.0, -0.4, 1.8], [-0.4, 4.0, 1.5, 1.7]].map(([x, y, z, r], k) => {
    const b = new THREE.IcosahedronGeometry(r, 2)
    const p = b.attributes.position
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i), pz = p.getZ(i)
      const n = 1 + (fbm(px * 1.3 + k * 5, pz * 1.3 + py) - 0.5) * 0.45
      p.setXYZ(i, px * n, py * n * 0.85, pz * n)
    }
    b.translate(x, y, z)
    return b
  })
  const crown = mergeGeometries(blobs); crown.computeVertexNormals()
  return { trunk, crown }
}

function Instanced({ geometry, material, items, tints }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const m = new THREE.Object3D(), c = new THREE.Color()
    items.forEach((it, i) => {
      m.position.set(it.x, it.y || 0, it.z); m.rotation.set(0, it.rot, 0); m.scale.setScalar(it.s); m.updateMatrix()
      ref.current.setMatrixAt(i, m.matrix)
      if (tints) ref.current.setColorAt(i, c.set(tints[i % tints.length]))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (tints) ref.current.instanceColor.needsUpdate = true
  }, [items, tints])
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow receiveShadow />
}

function Vegetation() {
  const palm = useMemo(palmGeometries, [])
  const tree = useMemo(treeGeometries, [])
  const mats = useMemo(() => ({
    trunk: new THREE.MeshStandardMaterial({ color: '#7a6248', roughness: 1 }),
    frond: new THREE.MeshStandardMaterial({ color: '#4f7f2c', roughness: 0.8, side: THREE.DoubleSide }),
    bark: new THREE.MeshStandardMaterial({ color: '#5a4430', roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }),
  }), [])

  const { palms, trees } = useMemo(() => {
    let seed = 11
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const palms = []
    // a line of palms along the channel, and a cluster around the house
    for (let x = -100; x <= 100; x += 7 + rnd() * 5) palms.push({ x, z: 47.5 + rnd() * 2, rot: rnd() * 6.28, s: 0.8 + rnd() * 0.45 })
    for (let i = 0; i < 14; i++) palms.push({ x: -95 + rnd() * 30, z: 30 + rnd() * 30, rot: rnd() * 6.28, s: 0.8 + rnd() * 0.4 })
    for (let z = -40; z <= 30; z += 9 + rnd() * 6) palms.push({ x: 60 + rnd() * 3, z, rot: rnd() * 6.28, s: 0.75 + rnd() * 0.4 })
    const trees = []
    while (trees.length < 170) {
      const a = rnd() * Math.PI * 2, r = 75 + rnd() * 230
      const x = Math.cos(a) * r * 1.3, z = Math.sin(a) * r
      if (insideFarm(x, z, 12) || (x < -55 && x > -100 && z > 25 && z < 60)) continue
      trees.push({ x, z, rot: rnd() * 6.28, s: 0.8 + rnd() * 0.9 })
    }
    return { palms: palms.filter((p) => !(Math.abs(p.x - PAD.x) < 5 && Math.abs(p.z - PAD.z) < 5) && !(p.x > -84 && p.x < -70 && p.z > 34 && p.z < 46)), trees }
  }, [])

  return (
    <group>
      <Instanced geometry={palm.trunk} material={mats.trunk} items={palms} />
      <Instanced geometry={palm.crown} material={mats.frond} items={palms} />
      <Instanced geometry={tree.trunk} material={mats.bark} items={trees} />
      <Instanced geometry={tree.crown} material={mats.leaf} items={trees} tints={TREE_TINTS} />
          </group>
  )
}

const TREE_TINTS = ['#3b5e25', '#4a6b2b', '#2f5220', '#56742f', '#41632a', '#5d6f2c']

export default function World() {
  return (
    <group>
      <Land />
      <Paddies />
      <Farmhouse />
      <Vegetation />
    </group>
  )
}
