import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { LAYOUT } from '../../lib/roads'
import { CATALOG } from '../../data/catalog'
import { flowMaterial } from '../../lib/flow'
import { sunFactor } from '../../lib/sim'
import { useCity } from '../../store'

const HUB = new THREE.Vector3(0, 14, 0)
const dummy = new THREE.Object3D()

/** Rooftop solar output flowing into the central energy hub (animated glowing pulses). */
export default function Solar() {
  const mat = useMemo(() => flowMaterial('#ffd24a', 0.4, 2.0), [])
  const roofs = useMemo(() => LAYOUT.buildings.map((b, i) => {
    const c = CATALOG[b.type]
    return c && c.solar > 0 ? { x: b.x, z: -b.y, y: c.h + 3, cap: c.solar, i } : null
  }).filter(Boolean), [])
  const geo = useMemo(() => {
    const parts = roofs.map((r, k) => {
      const a = new THREE.Vector3(r.x, r.y, r.z)
      const mid = a.clone().lerp(HUB, 0.5); mid.y += 70 + a.distanceTo(HUB) * 0.2
      const curve = new THREE.QuadraticBezierCurve3(a, mid, HUB)
      const g = new THREE.TubeGeometry(curve, 40, 1.3, 5, false)
      g.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill((k * 0.37) % 1), 1))
      return g
    })
    return mergeGeometries(parts)
  }, [roofs])
  const nodes = useRef(), hub = useRef()
  useFrame(({ clock }) => {
    const t = useCity.getState().time
    const sf = sunFactor(t)
    mat.uniforms.uTime.value = clock.elapsedTime
    mat.uniforms.uInt.value = 0.12 + 0.88 * sf
    if (nodes.current) {
      roofs.forEach((r, k) => {
        dummy.position.set(r.x, r.y, r.z)
        dummy.scale.setScalar((3 + r.cap / 55) * (0.35 + 0.9 * sf) * (1 + 0.12 * Math.sin(clock.elapsedTime * 3 + k)))
        dummy.updateMatrix(); nodes.current.setMatrixAt(k, dummy.matrix)
      })
      nodes.current.instanceMatrix.needsUpdate = true
    }
    if (hub.current) hub.current.scale.setScalar(1 + 0.1 * Math.sin(clock.elapsedTime * 2.2))
  })
  return (
    <group>
      <mesh geometry={geo} material={mat} frustumCulled={false} />
      <instancedMesh ref={nodes} args={[undefined, undefined, roofs.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 12]} /><meshBasicMaterial color="#ffd24a" toneMapped={false} />
      </instancedMesh>
      <mesh ref={hub} position={HUB}>
        <sphereGeometry args={[7, 20, 20]} /><meshBasicMaterial color="#7dffb0" toneMapped={false} />
        <Html center distanceFactor={380} position={[0, 20, 0]} className="map-label"><span>CENTRAL ENERGY HUB</span></Html>
      </mesh>
    </group>
  )
}
