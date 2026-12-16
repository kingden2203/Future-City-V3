import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ROADS } from '../../lib/roads'
import { INFRA_TYPES } from '../../lib/sim'
import { flowMaterial } from '../../lib/flow'
import { useCity } from '../../store'

const dummy = new THREE.Object3D()

/** IoT sensor nodes along every road + the animated city network; click a node to inspect it. */
export default function Infrastructure() {
  const infraSel = useCity((s) => s.infraSel)
  const mat = useMemo(() => flowMaterial('#35e0ff', 0.25, 6), [])
  const { nodes, lineGeo } = useMemo(() => {
    const nodes = []
    const chains = []
    let idx = 0
    ROADS.forEach((r) => {
      for (const side of [-1, 1]) {
        const chain = []
        const w = r.width / 2 + 3.2
        if (r.axis === 'x') {
          for (let x = r.lo + 60; x <= r.hi - 60; x += 80) { const n = { idx: idx++, x, z: -r.pos + side * w }; chain.push(n); nodes.push(n) }
        } else {
          for (let z = -r.hi + 60; z <= -r.lo - 60; z += 80) { const n = { idx: idx++, x: r.pos + side * w, z }; chain.push(n); nodes.push(n) }
        }
        chains.push(chain)
      }
    })
    nodes.forEach((n, i) => { const t = INFRA_TYPES[i % INFRA_TYPES.length]; n.k = t.k; n.c = t.c; n.label = t.label; n.idx = i })
    const pos = [], uv = [], seed = []
    chains.forEach((ch, ci) => {
      for (let i = 0; i < ch.length - 1; i++) {
        pos.push(ch[i].x, 4.6, ch[i].z, ch[i + 1].x, 4.6, ch[i + 1].z)
        uv.push(i / ch.length, 0, (i + 1) / ch.length, 0)
        seed.push((ci * 0.23) % 1, (ci * 0.23) % 1)
      }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1))
    return { nodes, lineGeo: g }
  }, [])
  const spheres = useRef(), poles = useRef()
  const ready = useRef(false)

  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime
    const m = spheres.current, p = poles.current
    if (!m || !p) return
    const sel = useCity.getState().infraSel
    nodes.forEach((n, i) => {
      const s = (n === sel || (sel && sel.idx === n.idx)) ? 2.2 : 1 + 0.25 * Math.sin(clock.elapsedTime * 2.4 + i)
      dummy.position.set(n.x, 4.6, n.z); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix)
      if (!ready.current) {
        m.setColorAt(i, new THREE.Color(n.c))
        dummy.position.set(n.x, 2.1, n.z); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); p.setMatrixAt(i, dummy.matrix)
      }
    })
    m.instanceMatrix.needsUpdate = true
    if (!ready.current) { m.instanceColor.needsUpdate = true; p.instanceMatrix.needsUpdate = true; ready.current = true }
  })
  return (
    <group>
      <lineSegments geometry={lineGeo} material={mat} frustumCulled={false} />
      <instancedMesh ref={poles} args={[undefined, undefined, nodes.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.25, 0.25, 4.2, 6]} /><meshBasicMaterial color="#5b7088" />
      </instancedMesh>
      <instancedMesh
        ref={spheres} args={[undefined, undefined, nodes.length]} frustumCulled={false}
        onClick={(e) => { e.stopPropagation(); useCity.getState().setInfra(nodes[e.instanceId]) }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = 'auto' }}
      >
        <sphereGeometry args={[3.4, 12, 12]} /><meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  )
}
