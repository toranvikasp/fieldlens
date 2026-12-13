// ------------------------------------------------------------
// STORY: the whole scroll experience is driven by ONE number, p (0 → 1).
//   0.00 farm at sunrise      0.12 drone takes off     0.29 scan starts
//   0.55 scan done            0.60 dive to sick plant  0.76 scanned map
//   0.87 digital farm passport
// Every frame we read p and work out where the drone and camera should be.
// ------------------------------------------------------------
import * as THREE from 'three'

// shared, mutable state (changed every frame, so it is NOT React state)
export const story = { target: 0, p: 0 }

// ---------- farm layout: 6 × 4 paddy plots ----------
export const FARM = { cols: 6, rows: 4, plot: 16, pitch: 18 }
export const plotCenter = (c, r) => new THREE.Vector3(-45 + c * FARM.pitch, 0, -27 + r * FARM.pitch)
export const plotName = (c, r) => `${'ABCD'[r]}${c + 1}`

// health of each plot (1 = healthy). One critical plot, a few stressed ones.
export const TARGET = { c: 3, r: 1 }
const STRESSED = ['1,2', '4,3', '5,0', '0,1', '2,3']
export function plotHealth(c, r) {
  if (c === TARGET.c && r === TARGET.r) return 0.12
  if (STRESSED.includes(`${c},${r}`)) return 0.5
  return 0.86 + ((c * 7 + r * 3) % 5) * 0.025
}
export const T = plotCenter(TARGET.c, TARGET.r)          // the critical plot
export const HERO = T.clone().add(new THREE.Vector3(1.5, 0, 2))  // the plant we zoom into
export const PAD = new THREE.Vector3(-66, 0.32, 30)       // drone landing pad

// ---------- helpers ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const range = (p, a, b) => clamp((p - a) / (b - a))
export const smooth = (t) => t * t * (3 - 2 * t)
const v = (x, y, z) => new THREE.Vector3(x, y, z)

// ---------- drone path ----------
const DRONE_KEYS = [
  [0.0, PAD],
  [0.12, PAD],
  [0.2, PAD.clone().add(v(0, 9, 0))],
  [0.29, v(-62, 20, 0)],
  [0.55, v(62, 20, 0)],
  [0.6, v(44, 22, -6)],
  [0.78, v(44, 22, -6)],
  [0.86, v(30, 30, 18)],
  [1.0, v(30, 30, 18)],
]
function keyed(keys, p, out) {
  let i = 0
  while (i < keys.length - 2 && p > keys[i + 1][0]) i++
  const [p0, a] = keys[i], [p1, b] = keys[i + 1]
  const t = p1 === p0 ? 1 : clamp((p - p0) / (p1 - p0))
  // the long scan pass moves at constant speed, the rest eases in and out
  const e = p0 === 0.29 ? t : smooth(t)
  return out.copy(a).lerp(b, e)
}
export const dronePos = (p, out = new THREE.Vector3()) => keyed(DRONE_KEYS, p, out)

// ---------- camera path ----------
// an entry is either fixed numbers, or "chase" = follow the drone
// camera flies ahead of the drone and looks back, so you see the coloured scanned trail behind it
const CHASE = (d) => [v(d.x + 9, d.y + 4, d.z + 11), v(d.x - 9, d.y - 9, d.z - 4)]
const CAM_KEYS = [
  [0.0, v(-118, 46, 98), v(0, 0, 0)],
  [0.1, v(-98, 26, 74), v(-40, 0, 20)],
  [0.14, v(-70.5, 1.7, 34.6), v(-66, 0.9, 30)],
  [0.2, v(-71.5, 10, 35.8), v(-66, 8.8, 30)],
  [0.28, 'chase'],
  [0.55, 'chase'],
  [0.595, v(T.x + 12, 18, T.z + 18), v(T.x, 0, T.z)],
  [0.655, v(HERO.x + 1.9, 1.5, HERO.z + 2.6), v(HERO.x, 0.55, HERO.z)],
  [0.71, v(HERO.x + 0.55, 0.78, HERO.z + 0.85), v(HERO.x, 0.6, HERO.z)],
  [0.75, v(HERO.x + 0.5, 0.8, HERO.z + 0.8), v(HERO.x, 0.6, HERO.z)],
  [0.8, v(T.x + 14, 42, T.z + 44), v(T.x, 0, T.z)],
  [0.865, v(0, 128, 34), v(0, 0, 2)],
  [0.93, v(24, 128, 34), v(24, 0, 2)],
  [1.0, v(24, 128, 34), v(24, 0, 2)],
]
const tmpD = new THREE.Vector3()
function resolve(entry, p) {
  if (entry[1] !== 'chase') return [entry[1], entry[2]]
  return CHASE(dronePos(p, tmpD))
}
export function cameraAt(p, pos, look) {
  let i = 0
  while (i < CAM_KEYS.length - 2 && p > CAM_KEYS[i + 1][0]) i++
  const a = CAM_KEYS[i], b = CAM_KEYS[i + 1]
  const t = smooth(clamp((p - a[0]) / (b[0] - a[0])))
  const [pa, la] = resolve(a, p)
  const [pb, lb] = resolve(b, p)
  pos.copy(pa).lerp(pb, t)
  look.copy(la).lerp(lb, t)
}

// ---------- effects strength at p ----------
export function fx(p) {
  const scanning = p > 0.29 && p < 0.55
  const scanX = p < 0.29 ? -999 : p > 0.55 ? 999 : dronePos(p, tmpD).x
  let ndvi = 0
  if (p >= 0.29 && p < 0.55) ndvi = 0.9
  else if (p >= 0.55 && p < 0.6) ndvi = 0.9 * (1 - range(p, 0.55, 0.6))
  else if (p >= 0.76) ndvi = 0.9 * range(p, 0.76, 0.82)
  return {
    scanX,
    ndvi,
    beam: scanning ? Math.min(range(p, 0.29, 0.31), 1 - range(p, 0.53, 0.55)) : 0,
    grid: scanning ? 0.7 : p > 0.77 ? 0.55 * range(p, 0.77, 0.83) : 0,
    alert: (scanX > T.x && p < 0.585) || p > 0.79 ? 1 : 0,
    boundary: range(p, 0.86, 0.9),
    stage: p < 0.12 ? 0 : p < 0.28 ? 1 : p < 0.56 ? 2 : p < 0.765 ? 3 : p < 0.87 ? 4 : 5,
  }
}
