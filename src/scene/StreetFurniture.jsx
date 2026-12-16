import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useCity } from '../store'
import { skyAt } from '../lib/sky'
import { lampHeadGeometry, lampPostGeometry } from '../lib/geo'
import { streetSpots } from '../lib/placement'
import { glowTexture } from '../lib/noise'

const dummy = new THREE.Object3D()

/** Street lamps along every road; they switch on at dusk with warm light pools on the asphalt. */
export default function StreetFurniture() {
  const quality = useCity((s) => s.quality)
  const spots = useMemo(() => {
    const sp = streetSpots({ spacing: quality === 'low' ? 76 : 38, edge: 1.5, margin: 8, phaseB: quality === 'low' ? 38 : 19 })
    return sp.map((s) => ({ ...s, rot: s.axis === 'x' ? (s.side > 0 ? Math.PI / 2 : -Math.PI / 2) : (s.side > 0 ? Math.PI : 0) }))
  }, [quality])
  const posts = useRef(), heads = useRef(), pools = useRef(), headMat = useRef(), poolMat = useRef(), group = useRef()
  const geos = useMemo(() => ({ post: lampPostGeometry(), head: lampHeadGeometry(), pool: new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), tex: glowTexture() }), [])
  useEffect(() => {
    spots.forEach((s, i) => {
      dummy.position.set(s.x, 0.18, s.z); dummy.rotation.set(0, s.rot, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix()
      posts.current.setMatrixAt(i, dummy.matrix); heads.current.setMatrixAt(i, dummy.matrix)
      dummy.position.set(s.x + Math.cos(s.rot) * 2.7, 0.5, s.z - Math.sin(s.rot) * 2.7); dummy.rotation.set(0, 0, 0); dummy.updateMatrix()
      pools.current.setMatrixAt(i, dummy.matrix)
    })
    ;[posts, heads, pools].forEach((r) => { r.current.instanceMatrix.needsUpdate = true })
  }, [spots])
  useFrame(() => {
    const n = skyAt(useCity.getState().time).night
    const on = THREE.MathUtils.smoothstep(n, 0.2, 0.7)
    if (headMat.current) headMat.current.color.setRGB(1, 0.86, 0.62).multiplyScalar(0.25 + on * 4)
    if (poolMat.current) poolMat.current.opacity = 0.9 * on
    if (pools.current) pools.current.visible = on > 0.01
  })
  const n = spots.length
  return (
    <group ref={group} key={n}>
      <instancedMesh ref={posts} args={[geos.post, undefined, n]} frustumCulled={false}><meshStandardMaterial vertexColors roughness={0.5} metalness={0.7} /></instancedMesh>
      <instancedMesh ref={heads} args={[geos.head, undefined, n]} frustumCulled={false}><meshBasicMaterial ref={headMat} toneMapped={false} /></instancedMesh>
      <instancedMesh ref={pools} args={[geos.pool, undefined, n]} frustumCulled={false} renderOrder={2}>
        <meshBasicMaterial ref={poolMat} map={geos.tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} polygonOffset polygonOffsetFactor={-2} />
      </instancedMesh>
    </group>
  )
}
