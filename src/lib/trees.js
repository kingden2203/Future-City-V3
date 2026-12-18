import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

function wood(parts) {
  const g = mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p }), false)
  return g
}
function branch(a, b, r0, r1, col) {
  const dir = new THREE.Vector3().subVectors(b, a), len = dir.length()
  const g = new THREE.CylinderGeometry(r1, r0, len, 5, 1).translate(0, len / 2, 0)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()))
  g.translate(a.x, a.y, a.z)
  const n = g.attributes.position.count, c = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { c[i * 3] = col[0]; c[i * 3 + 1] = col[1]; c[i * 3 + 2] = col[2] }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3))
  return g
}

/**
 * Realistic-style tree: tapered trunk + branches + ~30 clusters of 3 randomly oriented leaf cards. Cards carry crown-centred
 * normals (soft volumetric shading), height/inner darkening in vertex colours.
 * species: 'broad' (round crown) | 'column' (tall narrow crown)
 */
export const SPECIES = {
  broad:   { trunkH: 4.2, cy: 7.0, rx: 4.0, ry: 3.2, rz: 4.0, n: 32, card: 3.5, tex: 'leaf', tint: [1, 1, 1] },
  wide:    { trunkH: 3.4, cy: 5.7, rx: 5.9, ry: 2.7, rz: 5.9, n: 36, card: 3.7, tex: 'leaf', tint: [1.02, 1, 0.9] },
  column:  { trunkH: 3.2, cy: 6.6, rx: 1.7, ry: 5.2, rz: 1.7, n: 26, card: 2.6, tex: 'leaf', tint: [0.95, 1.02, 0.95] },
  conifer: { trunkH: 2.2, cy: 6.4, rx: 3.6, ry: 5.6, rz: 3.6, n: 38, card: 2.5, tex: 'conifer', tint: [0.85, 1.0, 1.0], cone: true },
  blossom: { trunkH: 3.0, cy: 5.0, rx: 3.3, ry: 2.5, rz: 3.3, n: 30, card: 3.0, tex: 'blossom', tint: [1, 1, 1] },
}

/**
 * Tree: tapered trunk + branches + clusters of 3 randomly oriented leaf cards. Cards carry crown-centred normals
 * (soft volumetric shading) and inner/height darkening in vertex colours.
 */
export function treeParts(species = 'broad', seed = 1) {
  const r = rng(seed)
  const S = SPECIES[species]
  const centre = new THREE.Vector3(0, S.cy, 0)
  const bark = [0.2, 0.15, 0.11]
  const woodParts = [branch(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, S.trunkH + (S.cone ? 7 : 1.6), 0), 0.34, S.cone ? 0.07 : 0.13, bark)]
  const pos = [], nor = [], uv = [], col = [], idx = []
  const clusters = []
  for (let i = 0; i < S.n; i++) {
    if (S.cone) {
      const t = r(), y = 2.4 + t * 10.2, rad = (1 - t) * S.rx + 0.25, a = r() * Math.PI * 2
      clusters.push(new THREE.Vector3(Math.cos(a) * rad * 0.82, y, Math.sin(a) * rad * 0.82))
    } else {
      const a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1), k = 0.5 + 0.5 * Math.sqrt(r())
      clusters.push(new THREE.Vector3(Math.sin(b) * Math.cos(a) * S.rx * k, S.cy + Math.cos(b) * S.ry * k, Math.sin(b) * Math.sin(a) * S.rz * k))
    }
  }
  if (!S.cone) clusters.slice(0, 7).forEach((c) => woodParts.push(branch(new THREE.Vector3(0, S.trunkH * (0.7 + 0.3 * r()), 0), c.clone().multiplyScalar(0.55).add(new THREE.Vector3(0, S.cy * 0.45, 0)), 0.1, 0.035, bark)))
  clusters.forEach((c) => {
    const out = S.cone ? new THREE.Vector3(c.x, 0.1 * (c.y - S.cy), c.z) : c.clone().sub(centre)
    const rel = S.cone ? Math.hypot(c.x, c.z) / S.rx : out.length() / Math.max(S.rx, S.ry)
    const nrm = out.clone().normalize().add(new THREE.Vector3(0, S.cone ? 0.25 : 0.35, 0)).normalize()
    const shade = 0.5 + 0.55 * Math.min(1, rel) + 0.25 * ((c.y - S.cy) / S.ry)
    for (let q = 0; q < 3; q++) {
      const u = new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.7, r() - 0.5).normalize()
      const w = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).cross(u).normalize()
      const sz = S.card * (0.8 + 0.5 * r()) / 2
      const base = pos.length / 3
      const tint = shade * (0.85 + 0.3 * r())
      ;[[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].forEach(([sx, sy, tu, tv]) => {
        const p = c.clone().addScaledVector(u, sx * sz).addScaledVector(w, sy * sz)
        pos.push(p.x, p.y, p.z); nor.push(nrm.x, nrm.y, nrm.z); uv.push(tu, tv)
        col.push(tint * 0.95 * S.tint[0], tint * S.tint[1], tint * 0.9 * S.tint[2])
      })
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
  })
  const leaves = new THREE.BufferGeometry()
  leaves.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaves.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  leaves.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); leaves.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); leaves.setIndex(idx)
  return { wood: wood(woodParts), leaves, tex: S.tex }
}

/** Low shrub / flowering bush: ~14 leaf cards in a small ellipsoid (no wood). */
export function bushGeometry(seed = 3, n = 14, rx = 1.15, ry = 0.8) {
  const r = rng(seed)
  const pos = [], nor = [], uv = [], col = [], idx = []
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, b = Math.acos(r() * 0.9 + 0.05), k = 0.55 + 0.45 * Math.sqrt(r())
    const c = new THREE.Vector3(Math.sin(b) * Math.cos(a) * rx * k, 0.15 + Math.cos(b) * ry * k + ry * 0.55, Math.sin(b) * Math.sin(a) * rx * k)
    const nrm = new THREE.Vector3(c.x, c.y - ry * 0.55, c.z).normalize().add(new THREE.Vector3(0, 0.3, 0)).normalize()
    const shade = 0.55 + 0.5 * (c.y / (ry * 1.7))
    for (let q = 0; q < 2; q++) {
      const u = new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.6, r() - 0.5).normalize()
      const w = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).cross(u).normalize()
      const sz = 0.72 * (0.8 + 0.5 * r()) / 2, base = pos.length / 3, tint = shade * (0.85 + 0.3 * r())
      ;[[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].forEach(([sx, sy, tu, tv]) => {
        const p = c.clone().addScaledVector(u, sx * sz).addScaledVector(w, sy * sz)
        pos.push(p.x, p.y, p.z); nor.push(nrm.x, nrm.y, nrm.z); uv.push(tu, tv); col.push(tint, tint, tint)
      })
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx)
  return g
}

const SWAY = /* glsl */ `
  #ifdef USE_INSTANCING
    vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
  #else
    vec3 ip = vec3(0.0);
  #endif
  float hg = smoothstep(2.5, 11.0, position.y);
  float sw = sin(uTime * 1.25 + ip.x * 0.071 + ip.z * 0.053) * 0.55 + sin(uTime * 2.9 + ip.x * 0.19 + position.y * 1.3) * 0.22;
  transformed.x += sw * hg * 0.34;
  transformed.z += cos(uTime * 1.05 + ip.z * 0.061) * hg * 0.2;`

/** Adds a wind-sway vertex program to a standard material; returns the shared time uniform. */
export function addSway(mat, uTime) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SWAY)
  }
  mat.customProgramCacheKey = () => 'sway'
  return mat
}
