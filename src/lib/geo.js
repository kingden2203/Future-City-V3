import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const paint = (g, r, gr, b) => {
  const n = g.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = gr; a[i * 3 + 2] = b }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g
}
const clean = (g) => { g.deleteAttribute('uv'); return g.index ? g : g }
const merge = (parts) => mergeGeometries(parts.map((p) => { clean(p); if (!p.index) p = mergeVertices(p); return p }), false)

function hash3(x, y, z) { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s) }

/** Organic low-poly tree: tapered trunk + 4 noise-displaced, smooth-shaded crown blobs, vertex-coloured. */
export function treeGeometry() {
  const parts = [paint(new THREE.CylinderGeometry(0.2, 0.36, 4.4, 7).translate(0, 2.2, 0), 0.2, 0.14, 0.1)]
  const blobs = [[0, 6.3, 0, 2.9], [1.3, 5.1, 0.8, 2.1], [-1.2, 7.5, -0.6, 2.0], [0.2, 8.7, 0.5, 1.5], [-1.4, 5.4, -1.0, 1.7]]
  const v = new THREE.Vector3()
  blobs.forEach(([x, y, z, r], bi) => {
    let g = new THREE.IcosahedronGeometry(r, 2)
    g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const n = 0.82 + 0.36 * hash3(Math.round(v.x * 4) + bi * 7, Math.round(v.y * 4), Math.round(v.z * 4))
      v.multiplyScalar(n); v.y *= 0.82; p.setXYZ(i, v.x, v.y, v.z)
    }
    g.translate(x, y, z); g.computeVertexNormals()
    const col = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const t = THREE.MathUtils.clamp((p.getY(i) - (y - r)) / (2 * r), 0, 1)
      const k = 0.85 + 0.3 * hash3(i, bi, 3)
      col[i * 3] = (0.08 + 0.2 * t) * k; col[i * 3 + 1] = (0.2 + 0.32 * t) * k; col[i * 3 + 2] = (0.07 + 0.08 * t) * k
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(g)
  })
  return merge(parts)
}

const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), ...c)
const wheel = (x, y, z, r = 0.34, w = 0.26) => paint(new THREE.CylinderGeometry(r, r, w, 12).rotateX(Math.PI / 2).translate(x, y, z), 0.025, 0.025, 0.03)

export function vehicleGeometries() {
  const body = [1, 1, 1], glass = [0.035, 0.05, 0.07], dark = [0.08, 0.08, 0.09]
  const car = merge([
    box(4.4, 0.62, 1.8, 0, 0.62, 0, body), box(1.5, 0.3, 1.74, 1.3, 0.97, 0, body),                    // lower body + bonnet
    box(2.2, 0.56, 1.64, -0.3, 1.24, 0, body), box(2.24, 0.34, 1.66, -0.3, 1.27, 0, glass),             // cabin + glass band
    box(4.46, 0.2, 1.84, 0, 0.36, 0, dark),                                                             // sill / bumpers
    wheel(1.4, 0.34, 0.82), wheel(1.4, 0.34, -0.82), wheel(-1.35, 0.34, 0.82), wheel(-1.35, 0.34, -0.82),
  ])
  const bus = merge([
    box(11.5, 2.5, 2.5, 0, 1.65, 0, body), box(11.52, 0.95, 2.52, 0, 2.15, 0, glass), box(11.52, 0.3, 2.52, 0, 0.75, 0, dark),
    box(11.3, 0.12, 2.3, 0, 2.95, 0, [0.75, 0.78, 0.8]),
    wheel(3.6, 0.5, 1.12, 0.5, 0.3), wheel(3.6, 0.5, -1.12, 0.5, 0.3), wheel(-3.6, 0.5, 1.12, 0.5, 0.3), wheel(-3.6, 0.5, -1.12, 0.5, 0.3),
  ])
  const truck = merge([
    box(2.4, 2.3, 2.3, 2.6, 1.55, 0, body), box(0.2, 0.9, 2.1, 3.75, 1.9, 0, glass),                    // cab + windscreen
    box(5.0, 2.7, 2.4, -1.2, 1.7, 0, [0.8, 0.8, 0.78]), box(7.6, 0.3, 2.2, 0, 0.55, 0, dark),
    wheel(2.8, 0.5, 1.1, 0.5, 0.3), wheel(2.8, 0.5, -1.1, 0.5, 0.3), wheel(-1.2, 0.5, 1.1, 0.5, 0.3), wheel(-1.2, 0.5, -1.1, 0.5, 0.3), wheel(-2.7, 0.5, 1.1, 0.5, 0.3), wheel(-2.7, 0.5, -1.1, 0.5, 0.3),
  ])
  return { car, bus, truck }
}

/** Lamp post + curved arm (arm points along +x local). */
export const lampPostGeometry = () => merge([
  paint(new THREE.CylinderGeometry(0.1, 0.17, 9, 8).translate(0, 4.5, 0), 0.34, 0.36, 0.4),
  box(2.9, 0.13, 0.13, 1.4, 9.0, 0, [0.34, 0.36, 0.4]),
])
export const lampHeadGeometry = () => new THREE.BoxGeometry(1.2, 0.16, 0.5).translate(2.7, 8.88, 0)
