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

/** Foliage atlas on a transparent background. kind: 'leaf' | 'conifer' | 'blossom' (hue = flower hue in degrees). */
export function leafTexture(kind = 'leaf', hue = 340) {
  const S = 256
  const c = document.createElement('canvas'); c.width = c.height = S
  const g = c.getContext('2d'); const r = mulberry(kind === 'leaf' ? 404 : kind === 'conifer' ? 505 : 606 + Math.round(hue))
  g.clearRect(0, 0, S, S)
  const nLeaf = kind === 'conifer' ? 190 : 150
  for (let i = 0; i < nLeaf; i++) {
    const x = 16 + r() * (S - 32), y = 16 + r() * (S - 32), a = r() * Math.PI * 2
    const L = kind === 'conifer' ? 16 + r() * 14 : 15 + r() * 15, W = kind === 'conifer' ? 2.2 + r() * 2 : 6 + r() * 6
    const h = kind === 'conifer' ? 140 + r() * 25 : 86 + r() * 30, l = kind === 'conifer' ? 14 + r() * 18 : 16 + r() * 28
    g.save(); g.translate(x, y); g.rotate(a)
    g.fillStyle = `hsl(${h},${kind === 'conifer' ? 34 + r() * 14 : 42 + r() * 20}%,${l}%)`
    g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(0, -W, L / 2, 0); g.quadraticCurveTo(0, W, -L / 2, 0); g.fill()
    if (kind !== 'conifer') { g.strokeStyle = `hsla(${h},40%,${l + 14}%,0.55)`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.stroke() }
    g.restore()
  }
  if (kind === 'blossom') {
    for (let i = 0; i < 95; i++) {
      const x = 12 + r() * (S - 24), y = 12 + r() * (S - 24), rad = 3 + r() * 3.2
      const white = r() < 0.2
      g.fillStyle = white ? `hsl(${hue},30%,${90 + r() * 8}%)` : `hsl(${hue + (r() - 0.5) * 18},${62 + r() * 26}%,${58 + r() * 24}%)`
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + r(); g.beginPath(); g.arc(x + Math.cos(a) * rad * 0.6, y + Math.sin(a) * rad * 0.6, rad * 0.62, 0, Math.PI * 2); g.fill() }
      g.fillStyle = 'hsl(48,90%,60%)'; g.beginPath(); g.arc(x, y, rad * 0.3, 0, Math.PI * 2); g.fill()
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return t
}

/** Per-pane normal map aligned with the 8x8 facade atlas: each pane tilts/bulges a little AND its frame is bevelled (glass sits recessed). */
export function paneNormalTexture(resid = false) {
  const S = 1024, N = 8, CS = S / N, r = mulberry(resid ? 91 : 88)
  // glass rectangles inside a cell (fractions, canvas y down) - must match scripts/make_textures.py
  const panes = resid ? [[0.0625, 0.52, 0.047, 0.672], [0.58, 0.9375, 0.047, 0.672]] : [[0.0625, 0.9375, 0.047, 0.711]]
  const c = canvasFrom(S, (d) => {
    const tilt = []; for (let i = 0; i < N * N * 2; i++) tilt.push([(r() - 0.5) * 0.24, (r() - 0.5) * 0.24, r() * 0.3])
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const cx = Math.floor(x / CS), cy = Math.floor(y / CS)
      const fx = (x % CS) / CS, fy = (y % CS) / CS
      let nx = 0, ny = 0
      panes.forEach((p, pi) => {
        if (fx < p[0] - 0.012 || fx > p[1] + 0.012 || fy < p[2] - 0.012 || fy > p[3] + 0.012) return
        const t = tilt[(cy * N + cx) * 2 + pi]
        const pu = (fx - p[0]) / (p[1] - p[0]) - 0.5, pv = (fy - p[2]) / (p[3] - p[2]) - 0.5
        const eL = pu + 0.5, eR = 0.5 - pu, eT = pv + 0.5, eB = 0.5 - pv, W = 0.09
        const fl = Math.min(1, Math.min(eL, eR, eT, eB) * 12)
        nx += (t[0] + pu * t[2]) * fl; ny += (t[1] + pv * t[2]) * fl
        // bevel: frame edges slope into the recessed glass
        if (eL < W) nx += (1 - eL / W) * 0.8; if (eR < W) nx -= (1 - eR / W) * 0.8
        if (eT < W) ny -= (1 - eT / W) * 0.8; if (eB < W) ny += (1 - eB / W) * 0.8
      })
      const l = Math.hypot(nx, ny, 1); nx /= l; ny /= l
      const i = (y * S + x) * 4
      d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255
    }
  })
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t
}
