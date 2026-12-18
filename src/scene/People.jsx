import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useCity } from '../store'
import { walkSegments } from '../lib/placement'
import { mulberry32 } from '../lib/roads'

const COUNT = { low: 140, medium: 420, high: 800 }
const SHIRTS = ['#b8352b', '#2f7fc1', '#efe9dc', '#2e9d5b', '#7d3f98', '#2f4256', '#d9a02e', '#9aa6a8']
const PANTS = ['#20262e', '#34465f', '#665646', '#28384a']
const SKIN = ['#e8bfa0', '#c99671', '#8d5a3b', '#5e3a26']
const HAIR = ['#1c1410', '#3a2a1c', '#6b4a2a', '#b8a078']
const NV = 8

function col(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g
}
/** Person facing +x: torso, arms, head, hair (body) + one leg (hip at origin, used for both legs). */
function personGeo(v) {
  const shirt = SHIRTS[v % SHIRTS.length], pants = PANTS[v % PANTS.length], skin = SKIN[(v * 3) % SKIN.length], hair = HAIR[(v * 5) % HAIR.length]
  const body = mergeGeometries([
    col(new THREE.BoxGeometry(0.26, 0.56, 0.42).translate(0, 1.2, 0), shirt),
    col(new THREE.BoxGeometry(0.25, 0.2, 0.4).translate(0, 0.92, 0), pants),
    col(new THREE.BoxGeometry(0.1, 0.5, 0.1).translate(0, 1.2, 0.26), shirt), col(new THREE.BoxGeometry(0.1, 0.5, 0.1).translate(0, 1.2, -0.26), shirt),
    col(new THREE.BoxGeometry(0.09, 0.1, 0.09).translate(0, 0.9, 0.26), skin), col(new THREE.BoxGeometry(0.09, 0.1, 0.09).translate(0, 0.9, -0.26), skin),
    col(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 6).translate(0, 1.54, 0), skin),
    col(new THREE.SphereGeometry(0.115, 10, 8).translate(0, 1.64, 0), skin),
    col(new THREE.SphereGeometry(0.122, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(-0.01, 1.655, 0), hair),
  ], false)
  const leg = mergeGeometries([
    col(new THREE.BoxGeometry(0.15, 0.8, 0.16).translate(0, -0.4, 0), pants),
    col(new THREE.BoxGeometry(0.26, 0.08, 0.17).translate(0.05, -0.84, 0), '#16181c'),
  ], false)
  return { body, leg }
}

/** Pedestrians walking back and forth on sidewalks, the quay promenade, pier, park paths and plaza spokes. */
export default function People() {
  const quality = useCity((s) => s.quality)
  const segs = useMemo(() => walkSegments().map((s) => ({ ...s, len: Math.hypot(s.bx - s.ax, s.bz - s.az) })), [])
  const geos = useMemo(() => Array.from({ length: NV }, (_, v) => personGeo(v)), [])
  const folk = useMemo(() => {
    const rnd = mulberry32(2024), total = segs.reduce((a, s) => a + s.len, 0), N = COUNT[quality]
    const out = []
    for (let i = 0; i < N; i++) {
      let t = rnd() * total, si = 0
      while (si < segs.length - 1 && t > segs[si].len) { t -= segs[si].len; si++ }
      out.push({ si, s: rnd() * segs[si].len, dir: rnd() < 0.5 ? 1 : -1, speed: 1.05 + rnd() * 0.7, phase: rnd() * 6.28, v: i % NV })
    }
    return out
  }, [segs, quality])
  const byV = useMemo(() => Array.from({ length: NV }, (_, v) => folk.filter((f) => f.v === v)), [folk])
  const refs = useRef([])
  const M = useMemo(() => ({ root: new THREE.Matrix4(), tmp: new THREE.Matrix4(), leg: new THREE.Matrix4(), d: new THREE.Object3D() }), [])
  useEffect(() => { refs.current.forEach((r) => { if (r) r.body.frustumCulled = r.l.frustumCulled = r.r.frustumCulled = false }) }, [byV])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1), { d, tmp, leg, root } = M
    byV.forEach((list, v) => {
      const r = refs.current[v]; if (!r) return
      list.forEach((f, i) => {
        const sg = segs[f.si]
        f.s += f.dir * f.speed * dt; f.phase += f.speed * dt * 5.2
        if (f.s > sg.len) { f.s = sg.len; f.dir = -1 } else if (f.s < 0) { f.s = 0; f.dir = 1 }
        const u = f.s / sg.len, dx = (sg.bx - sg.ax) * f.dir, dz = (sg.bz - sg.az) * f.dir
        d.position.set(sg.ax + (sg.bx - sg.ax) * u, sg.y + Math.abs(Math.sin(f.phase)) * 0.035, sg.az + (sg.bz - sg.az) * u)
        d.rotation.set(0, Math.atan2(-dz, dx), 0); d.updateMatrix(); root.copy(d.matrix)
        r.body.setMatrixAt(i, root)
        const sw = Math.sin(f.phase) * 0.62
        tmp.makeRotationZ(sw); tmp.setPosition(0, 0.84, 0.1); leg.copy(root).multiply(tmp); r.l.setMatrixAt(i, leg)
        tmp.makeRotationZ(-sw); tmp.setPosition(0, 0.84, -0.1); leg.copy(root).multiply(tmp); r.r.setMatrixAt(i, leg)
      })
      r.body.instanceMatrix.needsUpdate = r.l.instanceMatrix.needsUpdate = r.r.instanceMatrix.needsUpdate = true
    })
  })
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, envMapIntensity: 0.5 }), [])
  return (
    <group>
      {byV.map((list, v) => list.length > 0 && (
        <group key={v + '_' + list.length} ref={(g) => { if (g) refs.current[v] = { body: g.children[0], l: g.children[1], r: g.children[2] } }}>
          <instancedMesh args={[geos[v].body, mat, list.length]} frustumCulled={false} />
          <instancedMesh args={[geos[v].leg, mat, list.length]} frustumCulled={false} />
          <instancedMesh args={[geos[v].leg, mat, list.length]} frustumCulled={false} />
        </group>
      ))}
    </group>
  )
}
