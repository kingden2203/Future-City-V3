import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useCity } from '../store'
import { addSway, treeParts } from '../lib/trees'
import { treeSpots } from '../lib/placement'
import { leafTexture } from '../lib/noise'

const DENS = { low: 0.35, medium: 0.7, high: 1 }
const dummy = new THREE.Object3D()
// 11 distinct tree models (species x seed). weights give the mix: mostly broadleaf, with wide oaks, poplars, conifers and blossom trees
const VARIANTS = [
  ['broad', 11, 0.14], ['broad', 12, 0.12], ['broad', 13, 0.10], ['wide', 21, 0.08], ['wide', 22, 0.07], ['column', 31, 0.07], ['column', 32, 0.06],
  ['conifer', 41, 0.09], ['conifer', 42, 0.07], ['blossom', 51, 0.11], ['blossom', 52, 0.09],
]
const pickVariant = (i) => { let h = ((i * 2654435761) >>> 0) / 4294967296, acc = 0; for (let v = 0; v < VARIANTS.length; v++) { acc += VARIANTS[v][2]; if (h < acc) return v } return 0 }

/** Street + park trees: 11 models (5 species), leaf-card crowns with alpha, branches, wind sway, per-tree size/colour variation. */
export default function Vegetation() {
  const quality = useCity((s) => s.quality)
  const uTime = useMemo(() => ({ value: 0 }), [])
  const models = useMemo(() => VARIANTS.map(([sp, seed]) => treeParts(sp, seed)), [])
  const mats = useMemo(() => {
    const mk = (kind) => addSway(new THREE.MeshStandardMaterial({ map: leafTexture(kind, 340), vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.78, metalness: 0, envMapIntensity: 0.7 }), uTime)
    return { leaf: mk('leaf'), conifer: mk('conifer'), blossom: mk('blossom'), wood: addSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.3 }), uTime) }
  }, [uTime])
  const groups = useMemo(() => {
    const g = VARIANTS.map(() => [])
    treeSpots(DENS[quality]).forEach((t, i) => g[pickVariant(i)].push(t))
    return g
  }, [quality])
  const refs = useRef([])
  useEffect(() => {
    const c = new THREE.Color()
    groups.forEach((list, v) => {
      const r = refs.current[v]; if (!r || !r.L) return
      const sp = VARIANTS[v][0]
      list.forEach((t, i) => {
        const h = (((i + 1) * 40503 + v * 977) % 1000) / 1000, h2 = (((i + 3) * 69069 + v * 131) % 1000) / 1000
        dummy.position.set(t.x, t.y ?? 0.18, t.z)
        dummy.rotation.set((h2 - 0.5) * 0.06, h * Math.PI * 2, (h - 0.5) * 0.06)
        const base = t.terrace ? t.s * (0.85 + 0.3 * h) : t.s * (sp === 'column' ? 0.85 + 0.45 * h : sp === 'conifer' ? 0.75 + 0.7 * h : 0.8 + 0.65 * h)
        dummy.scale.set(base * (0.9 + 0.25 * h2), base * (0.92 + 0.3 * h), base * (0.9 + 0.25 * (1 - h2))); dummy.updateMatrix()
        r.L.setMatrixAt(i, dummy.matrix); r.W.setMatrixAt(i, dummy.matrix)
        if (sp === 'blossom') c.setHSL(0.26 + 0.06 * (h - 0.5), 0.3 + 0.2 * h2, 0.9 + 0.1 * h)
        else c.setHSL(0.24 + 0.09 * (h - 0.45) + (h2 > 0.93 ? 0.1 : 0), 0.28 + 0.3 * h2, 0.86 + 0.14 * h)
        r.L.setColorAt(i, c); c.setRGB(1, 1, 1); r.W.setColorAt(i, c)
      })
      for (const m of [r.L, r.W]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true }
    })
  }, [groups, models])
  useFrame(({ clock }) => { uTime.value = clock.elapsedTime })
  return (
    <group>
      {groups.map((list, v) => list.length > 0 && (
        <group key={v + '_' + list.length}>
          <instancedMesh ref={(el) => { (refs.current[v] ||= {}).L = el }} args={[models[v].leaves, mats[models[v].tex], list.length]} frustumCulled={false} />
          <instancedMesh ref={(el) => { (refs.current[v] ||= {}).W = el }} args={[models[v].wood, mats.wood, list.length]} frustumCulled={false} />
        </group>
      ))}
    </group>
  )
}
