import * as THREE from 'three'

// Keyframes over 24 h. zen/hor = sky colours, sunI = sun intensity, amb = ambient, night = 0..1 darkness factor
const KEYS = [
  { h: 0,    zen: '#02040f', hor: '#0b1331', sun: '#8aa4ff', sunI: 0,   amb: 0.29, env: 0.26, night: 1 },
  { h: 5,    zen: '#050f2b', hor: '#1d2752', sun: '#8aa4ff', sunI: 0,   amb: 0.32, env: 0.28, night: 0.97 },
  { h: 6.2,  zen: '#2b4a8c', hor: '#ff8a4a', sun: '#ff9a50', sunI: 1.1, amb: 0.49, env: 0.62, night: 0.55 },
  { h: 8,    zen: '#3f7fd0', hor: '#cfe0f0', sun: '#fff0d8', sunI: 3.0, amb: 0.80, env: 1.0, night: 0.08 },
  { h: 12,   zen: '#2f78d6', hor: '#bcd8f4', sun: '#fff8ee', sunI: 4.0, amb: 1.01, env: 1.25, night: 0 },
  { h: 16.5, zen: '#3a76c8', hor: '#d8e0ec', sun: '#fff0d0', sunI: 3.2, amb: 0.87, env: 1.1, night: 0.03 },
  { h: 18.2, zen: '#17327a', hor: '#ff8a42', sun: '#ff8f4a', sunI: 2.4, amb: 0.52, env: 0.95, night: 0.35 },
  { h: 19.4, zen: '#0d1c4c', hor: '#b05a78', sun: '#ff7a50', sunI: 0.6, amb: 0.35, env: 0.55, night: 0.82 },
  { h: 21,   zen: '#050c26', hor: '#16234f', sun: '#6a86d0', sunI: 0,   amb: 0.29, env: 0.28, night: 1 },
  { h: 24,   zen: '#02040f', hor: '#0b1331', sun: '#8aa4ff', sunI: 0,   amb: 0.29, env: 0.26, night: 1 },
]

const _a = new THREE.Color()
const _b = new THREE.Color()

/** Smoothly interpolated sky state for hour t (0..24). Returns fresh colour objects. */
export function skyAt(t) {
  t = ((t % 24) + 24) % 24
  let i = 0
  while (i < KEYS.length - 2 && t >= KEYS[i + 1].h) i++
  const A = KEYS[i], B = KEYS[i + 1]
  const f = THREE.MathUtils.smoothstep((t - A.h) / (B.h - A.h), 0, 1)
  const col = (a, b) => new THREE.Color(a).lerp(_b.set(b), f)
  const num = (k) => A[k] + (B[k] - A[k]) * f
  return {
    zenith: col(A.zen, B.zen), horizon: col(A.hor, B.hor), sunColor: col(A.sun, B.sun),
    sunI: num('sunI'), amb: num('amb'), env: num('env'), night: num('night'),
  }
}

/** Sun direction (towards the sun). Three.js: +X east, +Z south, -Z north. Sun rises east, peaks south. */
export function sunDirection(t, out = new THREE.Vector3()) {
  const phi = ((t - 6) / 12) * Math.PI
  const el = THREE.MathUtils.degToRad(64) * Math.sin(phi)
  return out.set(Math.cos(phi) * Math.cos(el), Math.sin(el), Math.sin(phi) * Math.cos(el) * 0.6 + 0.0001).normalize()
}

export function dayPhase(t) {
  t = ((t % 24) + 24) % 24
  if (t < 5) return 'Night'
  if (t < 7) return 'Dawn'
  if (t < 11) return 'Morning'
  if (t < 15) return 'Midday'
  if (t < 17.5) return 'Afternoon'
  if (t < 19.5) return 'Sunset'
  if (t < 21) return 'Dusk'
  return 'Night'
}

export const fmtTime = (t) => {
  t = ((t % 24) + 24) % 24
  const h = Math.floor(t), m = Math.floor((t - h) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
