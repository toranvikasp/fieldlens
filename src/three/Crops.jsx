// ------------------------------------------------------------
// CROPS: tens of thousands of rice plants in neat rows.
//
// One plant shape (a tuft of curved blades) is copied with an
// InstancedMesh, which is very fast. A small shader add-on makes
// every blade sway in the wind and switch to "health colours"
// (green / yellow / red) once the scan line has passed over it.
// ------------------------------------------------------------
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FARM, plotCenter, plotHealth, HERO, TARGET, story, fx } from '../story.js'

// one rice plant = 5 thin curved blades merged into one shape
function makePlantGeometry() {
  const pos = [], nor = [], idx = []
  const blades = 5, segs = 5
  for (let b = 0; b < blades; b++) {
    const ang = (b / blades) * Math.PI * 2 + b * 0.7
    const len = 0.62 + (b % 3) * 0.09
    const lean = 0.18 + (b % 2) * 0.12
    const dx = Math.cos(ang), dz = Math.sin(ang)
    const base = pos.length / 3
    for (let s = 0; s <= segs; s++) {
      const t = s / segs
      const w = 0.022 * (1 - t * 0.92)          // blade gets thinner to the tip
      const y = len * t
      const out = lean * t * t                   // blade bends outwards
      const cx = dx * out, cz = dz * out
      // two vertices across the blade width (perpendicular to its direction)
      pos.push(cx - dz * w, y, cz + dx * w, cx + dz * w, y, cz - dx * w)
      nor.push(dx * 0.3, 1, dz * 0.3, dx * 0.3, 1, dz * 0.3)
    }
    for (let s = 0; s < segs; s++) {
      const a = base + s * 2
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(idx)
  g.computeBoundingSphere()
  return g
}

export default function Crops({ quality = 1 }) {
  const ref = useRef()
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uScanX: { value: -999 }, uNdvi: { value: 0 } }), [])
  const geometry = useMemo(makePlantGeometry, [])

  // where every plant goes, plus its health and a random wind phase
  const plants = useMemo(() => {
    const rowGap = 0.55 / quality, plantGap = 0.36 / quality
    const list = []
    let seed = 3
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let c = 0; c < FARM.cols; c++) for (let r = 0; r < FARM.rows; r++) {
      const ctr = plotCenter(c, r), h = plotHealth(c, r), half = FARM.plot / 2 - 0.4
      for (let z = -half; z <= half; z += rowGap) for (let x = -half; x <= half; x += plantGap) {
        const px = ctr.x + x + (rnd() - 0.5) * 0.08, pz = ctr.z + z + (rnd() - 0.5) * 0.06
        if (Math.hypot(px - HERO.x, pz - HERO.z) < 1.25) continue // leave room for the hero plant
        // a sick patch inside the critical plot, spreading from one corner
        let health = h
        if (c === TARGET.c && r === TARGET.r) health = Math.min(0.9, 0.08 + Math.hypot(x + 4, z - 3) * 0.06)
        list.push({ x: px, z: pz, s: 0.8 + rnd() * 0.45, rot: rnd() * Math.PI * 2, health: clampH(health + (rnd() - 0.5) * 0.12), phase: rnd() * 6.28 })
      }
    }
    return list
  }, [quality])

  useLayoutEffect(() => {
    const mesh = ref.current
    const m = new THREE.Object3D(), col = new THREE.Color()
    const health = new Float32Array(plants.length), phase = new Float32Array(plants.length)
    const green = new THREE.Color('#5d9a2c'), deep = new THREE.Color('#3f7a22'), dry = new THREE.Color('#b9a23e')
    plants.forEach((p, i) => {
      m.position.set(p.x, 0.04, p.z); m.rotation.set(0, p.rot, 0); m.scale.setScalar(p.s); m.updateMatrix()
      mesh.setMatrixAt(i, m.matrix)
      // natural colour: sick plants look a little yellow even before scanning
      col.copy(deep).lerp(green, (p.phase % 1)).lerp(dry, Math.max(0, 0.6 - p.health) * 1.3)
      mesh.setColorAt(i, col)
      health[i] = p.health; phase[i] = p.phase
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor.needsUpdate = true
    mesh.geometry.setAttribute('aHealth', new THREE.InstancedBufferAttribute(health, 1))
    mesh.geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1))
  }, [plants])

  // shader add-on: wind + health colours
  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.78, side: THREE.DoubleSide })
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float aHealth; attribute float aPhase;
          uniform float uTime; uniform float uScanX;
          varying float vHealth; varying float vScanned; varying float vH;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float h = position.y;
          vec3 wp = instanceMatrix[3].xyz;
          float gust = sin(uTime * 0.7 + wp.x * 0.05) * 0.5 + 0.5;
          float sway = sin(uTime * 1.9 + aPhase + wp.x * 0.35 + wp.z * 0.2) * (0.06 + gust * 0.09);
          transformed.x += sway * h * h * 2.2;
          transformed.z += cos(uTime * 1.4 + aPhase) * 0.04 * h * h * 2.0;
          vHealth = aHealth; vH = h;
          vScanned = smoothstep(wp.x - 1.5, wp.x + 1.5, uScanX);   // 1 once the scan line has passed`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uNdvi; varying float vHealth; varying float vScanned; varying float vH;
          vec3 ndvi(float h) {
            vec3 red = vec3(0.86, 0.14, 0.08), yel = vec3(0.98, 0.78, 0.12), grn = vec3(0.12, 0.78, 0.24);
            return h < 0.5 ? mix(red, yel, h / 0.5) : mix(yel, grn, (h - 0.5) / 0.5);
          }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb *= mix(0.42, 1.08, clamp(vH / 0.7, 0.0, 1.0));   // darker near the ground
          diffuseColor.rgb = mix(diffuseColor.rgb, ndvi(vHealth), uNdvi * vScanned * 0.6);`)
        .replace('#include <opaque_fragment>', `
          // health colours stay bright whatever the lighting (like a real NDVI map)
          outgoingLight = mix(outgoingLight, ndvi(vHealth) * mix(0.7, 1.05, clamp(vH / 0.7, 0.0, 1.0)), uNdvi * vScanned * 0.9);
          #include <opaque_fragment>`)
    }
    return mat
  }, [uniforms])

  useFrame((state) => {
    const f = fx(story.p)
    uniforms.uTime.value = state.clock.elapsedTime
    uniforms.uScanX.value = f.scanX
    uniforms.uNdvi.value = f.ndvi
  })

  return <instancedMesh ref={ref} args={[geometry, material, plants.length]} receiveShadow frustumCulled={false} />
}

function clampH(h) { return Math.min(1, Math.max(0, h)) }
