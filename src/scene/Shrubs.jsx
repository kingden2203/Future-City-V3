import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useCity } from '../store'
import { addSway, bushGeometry } from '../lib/trees'
import { shrubSpots } from '../lib/placement'
import { leafTexture } from '../lib/noise'

const DENS = { low: 0.3, medium: 0.7, high: 1 }
const HUES = [340, 48, 4, 285, 24]       // pink, yellow, red, purple, orange flowering shrubs
const dummy = new THREE.Object3D()

/** Green shrubs + five colours of flowering shrubs / flower beds (sidewalks, parks, ponds, canal, plaza lawns). */
export default function Shrubs() {
  const quality = useCity((s) => s.quality)
  const uTime = useMemo(() => ({ value: 0 }), [])
  const geo = useMemo(() => [bushGeometry(3), bushGeometry(4, 16, 1.0, 0.7)], [])
  const mats = useMemo(() => {
    const mk = (kind, hue) => new THREE.MeshStandardMaterial({ map: leafTexture(kind, hue), vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, envMapIntensity: 0.6 })
    return { green: mk('leaf'), flower: HUES.map((h) => mk('blossom', h)) }
  }, [])
  const spots = useMemo(() => shrubSpots(DENS[quality]), [quality])
  const refs = useRef([])
  const lists = useMemo(() => [spots.green, ...spots.flower], [spots])
  useEffect(() => {
    lists.forEach((list, gi) => {
      const m = refs.current[gi]; if (!m) return
      const c = new THREE.Color()
      list.forEach((t, i) => {
        const h = (((i + 1) * 40503 + gi * 977) % 1000) / 1000
        dummy.position.set(t.x, 0.19, t.z); dummy.rotation.set(0, h * 6.28, 0)
        const s = t.s * (0.8 + 0.5 * h); dummy.scale.set(s, s * (0.8 + 0.4 * (1 - h)), s); dummy.updateMatrix()
        m.setMatrixAt(i, dummy.matrix)
        c.setHSL(gi === 0 ? 0.25 + 0.06 * (h - 0.5) : 0.26, 0.3 + 0.25 * h, 0.85 + 0.15 * h); m.setColorAt(i, c)
      })
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
    })
  }, [lists])
  const mat = (gi) => (gi === 0 ? mats.green : mats.flower[gi - 1])
  return (
    <group>
      {lists.map((list, gi) => list.length > 0 && (
        <instancedMesh key={gi + '_' + list.length} ref={(el) => { refs.current[gi] = el }} args={[geo[gi % 2], mat(gi), list.length]} frustumCulled={false} />
      ))}
    </group>
  )
}
