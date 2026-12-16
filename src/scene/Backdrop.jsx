import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { skyAt } from '../lib/sky'
import { useCity } from '../store'
import { windowEmissive, windowTexture } from '../lib/noise'
import { mulberry32 } from '../lib/roads'

const dummy = new THREE.Object3D()
const N = 1700

/** Distant suburbs / skyline (instanced) and a ring of mountains so the city reads as a metropolis, not an island. */
export default function Backdrop() {
  const ref = useRef(), mtn = useRef()
  const tex = useMemo(() => {
    const m = windowTexture(), e = windowEmissive()
    ;[m, e].forEach((t) => t.repeat.set(3, 5))
    return { m, e }
  }, [])
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), [])
  const mountain = useMemo(() => {
    const seg = 320, R = 8600
    const pos = [], col = [], idx = []
    const rnd = mulberry32(77)
    const ph = [rnd() * 6, rnd() * 6, rnd() * 6]
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2
      const h = 240 + 260 * (0.5 + 0.5 * Math.sin(a * 3 + ph[0])) + 180 * Math.abs(Math.sin(a * 7 + ph[1])) + 90 * Math.sin(a * 17 + ph[2])
      const south = Math.max(0, Math.sin(a))                       // lower coastline hills on the sea side (+z)
      const hh = h * (1 - 0.7 * south)
      const x = Math.cos(a), z = Math.sin(a)
      pos.push(x * R, -80, z * R, x * (R - 500), hh, z * (R - 500))
      col.push(0.16, 0.19, 0.24, 0.30, 0.35, 0.44)
      if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx)
    return g
  }, [])
  useEffect(() => {
    const rnd = mulberry32(31)
    let n = 0, guard = 0
    const c = new THREE.Color()
    while (n < N && guard++ < N * 30) {
      const x = (rnd() * 2 - 1) * 3400, z = -3800 + rnd() * 4200
      if (z > 330) continue                                                // sea side
      if (Math.abs(x) < 780 && z > -760 && z < 440) continue               // keep clear of the real city
      const dist = Math.hypot(x, z)
      const h = (22 + Math.pow(rnd(), 2.2) * 170) * THREE.MathUtils.clamp(1.5 - dist / 3200, 0.45, 1.5)
      const w = 16 + rnd() * 34, d = 16 + rnd() * 34
      dummy.position.set(x, 0, z); dummy.rotation.set(0, rnd() * 0.3, 0); dummy.scale.set(w, h, d); dummy.updateMatrix()
      ref.current.setMatrixAt(n, dummy.matrix)
      c.setHSL(0.58 + rnd() * 0.06, 0.1, 0.62 + rnd() * 0.3); ref.current.setColorAt(n, c); n++
    }
    ref.current.count = n
    ref.current.instanceMatrix.needsUpdate = true; ref.current.instanceColor.needsUpdate = true
  }, [])
  useFrame(() => {
    const s = skyAt(useCity.getState().time)
    if (ref.current) ref.current.material.emissiveIntensity = 0.05 + 0.3 * s.night
    if (mtn.current) mtn.current.material.color.copy(s.zenith).lerp(s.horizon, 0.55).multiplyScalar(0.55 + 0.4 * (1 - s.night))
  })
  return (
    <group>
      <instancedMesh ref={ref} args={[geo, undefined, N]} frustumCulled={false}>
        <meshStandardMaterial map={tex.m} emissiveMap={tex.e} emissive="#ffffff" roughness={0.55} metalness={0.3} envMapIntensity={0.9} />
      </instancedMesh>
      <mesh ref={mtn} geometry={mountain} frustumCulled={false}>
        <meshBasicMaterial vertexColors side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}
