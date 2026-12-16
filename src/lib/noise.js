import * as THREE from 'three'

// ---- tileable procedural surface textures (no image downloads) -------------------------------------------
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

function fbm(size, octaves, baseFreq, seed, pers = 0.5) {
  const out = new Float32Array(size * size)
  const r = mulberry(seed)
  let amp = 1, total = 0
  for (let o = 0; o < octaves; o++) {
    const g = Math.round(baseFreq * Math.pow(2, o))
    const lat = new Float32Array(g * g); for (let i = 0; i < lat.length; i++) lat[i] = r()
    for (let y = 0; y < size; y++) {
      const v = (y / size) * g, y0 = Math.floor(v), fy = v - y0, sy = fy * fy * (3 - 2 * fy)
      for (let x = 0; x < size; x++) {
        const u = (x / size) * g, x0 = Math.floor(u), fx = u - x0, sx = fx * fx * (3 - 2 * fx)
        const a = lat[(y0 % g) * g + (x0 % g)], b = lat[(y0 % g) * g + ((x0 + 1) % g)]
        const c = lat[((y0 + 1) % g) * g + (x0 % g)], d = lat[((y0 + 1) % g) * g + ((x0 + 1) % g)]
        out[y * size + x] += amp * ((a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy)
      }
    }
    total += amp; amp *= pers
  }
  for (let i = 0; i < out.length; i++) out[i] /= total
  return out
}

function canvasFrom(size, fn) {
  const c = document.createElement('canvas'); c.width = c.height = size
  const ctx = c.getContext('2d'); const img = ctx.createImageData(size, size)
  fn(img.data); ctx.putImageData(img, 0, 0); return c
}
function normalCanvas(h, size, strength) {
  return canvasFrom(size, (d) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const l = h[y * size + ((x - 1 + size) % size)], r = h[y * size + ((x + 1) % size)]
      const u = h[((y - 1 + size) % size) * size + x], dn = h[((y + 1) % size) * size + x]
      let nx = (l - r) * strength, ny = (u - dn) * strength, nz = 1
      const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len
      const i = (y * size + x) * 4
      d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255
    }
  })
}
function mapCanvas(h, size, lo, hi, tint = [1, 1, 1]) {
  return canvasFrom(size, (d) => {
    for (let i = 0; i < size * size; i++) {
      const g = (lo + (hi - lo) * h[i]) * 255
      d[i * 4] = g * tint[0]; d[i * 4 + 1] = g * tint[1]; d[i * 4 + 2] = g * tint[2]; d[i * 4 + 3] = 255
    }
  })
}
function tex(canvas, srgb, repeat = 1) {
  const t = new THREE.CanvasTexture(canvas)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.anisotropy = 8; t.repeat.set(repeat, repeat); t.needsUpdate = true
  return t
}

let cache = null
/** Returns { asphalt, paving, grass, water } each { map, normal, meanLum } */
export function surfaceTextures() {
  if (cache) return cache
  const S = 512
  // asphalt: fine aggregate grain + soft wear patches
  const ha = fbm(S, 5, 32, 1, 0.62), wear = fbm(S, 3, 4, 2)
  const hAsph = ha.map((v, i) => v * 0.8 + wear[i] * 0.35)
  const asphalt = { map: tex(mapCanvas(hAsph.map((v, i) => 0.6 * ha[i] + 0.4 * wear[i]), S, 0.62, 1.0), true), normal: tex(normalCanvas(ha, S, 2.2), false), meanLum: 0.8 }
  // paving: 64 px slabs with joints and per-slab brightness
  const hp = fbm(S, 4, 24, 3, 0.55), slab = new Float32Array(S * S), r = mulberry(9)
  const shade = new Float32Array(64); for (let i = 0; i < 64; i++) shade[i] = 0.82 + r() * 0.18
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const joint = (x % 64) < 2 || (y % 64) < 2
    const cell = shade[(Math.floor(y / 64) * 8 + Math.floor(x / 64)) % 64]
    slab[y * S + x] = joint ? 0.0 : cell * (0.85 + 0.15 * hp[y * S + x])
  }
  const hSlab = slab.map((v, i) => (v === 0 ? 0 : 0.6 + 0.4 * hp[i]))
  const paving = { map: tex(mapCanvas(slab, S, 0.3, 1.02), true), normal: tex(normalCanvas(hSlab, S, 2.6), false), meanLum: 0.82 }
  // grass / ground cover
  const hg = fbm(S, 6, 40, 4, 0.6), patch = fbm(S, 3, 3, 5)
  const grass = { map: tex(mapCanvas(hg.map((v, i) => 0.65 * v + 0.35 * patch[i]), S, 0.5, 1.0, [0.95, 1.0, 0.82]), true), normal: tex(normalCanvas(hg, S, 2.0), false), meanLum: 0.72 }
  // water ripples
  const hw = fbm(S, 4, 8, 6, 0.55)
  const water = { normal: tex(normalCanvas(hw, S, 4.0), false, 6) }
  return (cache = { asphalt, paving, grass, water })
}

/** Soft radial light pool used under street lamps. */
export function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64)
  gr.addColorStop(0, 'rgba(255,214,150,0.95)'); gr.addColorStop(0.35, 'rgba(255,190,110,0.35)'); gr.addColorStop(1, 'rgba(255,170,90,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
export function windowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d'); g.fillStyle = '#10161f'; g.fillRect(0, 0, 256, 256)
  const r = mulberry(21)
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `rgb(${24 + r() * 26},${40 + r() * 30},${60 + r() * 34})`; g.fillRect(x * 32 + 4, y * 16 + 3, 24, 10) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
export function windowEmissive() {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256)
  const r = mulberry(33)
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) if (r() < 0.2) { g.fillStyle = `rgb(${200 + r() * 55},${150 + r() * 50},${90 + r() * 40})`; g.fillRect(x * 32 + 4, y * 16 + 3, 24, 10) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
