import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useCity } from '../store'
import { treeGeometry } from '../lib/geo'
import { treeSpots } from '../lib/placement'

const DENS = { low: 0.35, medium: 0.7, high: 1 }
const dummy = new THREE.Object3D()

/** Street trees + park trees as one instanced, vertex-coloured organic tree model. */
export default function Vegetation() {
  const quality = useCity((s) => s.quality)
  const geo = useMemo(() => treeGeometry(), [])
  const spots = useMemo(() => treeSpots(DENS[quality]), [quality])
  const ref = useRef()
  useEffect(() => {
    const m = ref.current; if (!m) return
    const c = new THREE.Color()
    spots.forEach((t, i) => {
      dummy.position.set(t.x, 0.18, t.z); dummy.rotation.set(0, (i * 2.399) % (Math.PI * 2), 0)
      dummy.scale.set(t.s * (0.9 + 0.2 * ((i * 7) % 5) / 5), t.s * (1.05 + 0.4 * ((i * 3) % 7) / 7), t.s); dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
      c.setHSL(0.27 + 0.05 * (((i * 13) % 10) / 10 - 0.5), 0.35 + 0.2 * (((i * 5) % 9) / 9), 0.5 + 0.1 * (((i * 11) % 8) / 8)); m.setColorAt(i, c)
    })
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true
  }, [spots])
  return (
    <instancedMesh key={spots.length} ref={ref} args={[geo, undefined, spots.length]} frustumCulled={false} castShadow={quality === 'high'}>
      <meshStandardMaterial vertexColors roughness={0.88} metalness={0} envMapIntensity={0.55} />
    </instancedMesh>
  )
}
