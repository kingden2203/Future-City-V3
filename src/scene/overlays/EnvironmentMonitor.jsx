import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LAYOUT } from '../../lib/roads'
import { aqiAt, aqiColor } from '../../lib/sim'
import { useCity } from '../../store'

const dummy = new THREE.Object3D()
const N_PART = 900

/** Air-quality heat map over every block, sensor beams and drifting wind particles. */
export default function EnvironmentMonitor() {
  const blocks = useMemo(() => LAYOUT.blocks.map((b) => ({ x: b.center[0], z: -b.center[1], w: b.size[0] - 10, d: b.size[1] - 10, park: b.kind === 'park' || b.kind === 'axis_park' })), [])
  const beams = useMemo(() => blocks.filter((_, i) => i % 3 === 0), [blocks])
  const plane = useRef(), beam = useRef(), pts = useRef()
  const planeGeo = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), [])
  const parts = useMemo(() => {
    const a = new Float32Array(N_PART * 3)
    for (let i = 0; i < N_PART; i++) { a[i * 3] = (Math.random() - 0.5) * 1500; a[i * 3 + 1] = 6 + Math.random() * 160; a[i * 3 + 2] = (Math.random() - 0.5) * 1300 }
    return a
  }, [])
  const acc = useRef(9)
  useFrame((_, dt) => {
    acc.current += dt
    if (acc.current > 1.5 && plane.current && beam.current) {
      acc.current = 0
      const t = useCity.getState().time
      blocks.forEach((b, i) => {
        dummy.position.set(b.x, 1.4, b.z); dummy.scale.set(b.w, 1, b.d); dummy.rotation.set(0, 0, 0); dummy.updateMatrix()
        plane.current.setMatrixAt(i, dummy.matrix); plane.current.setColorAt(i, new THREE.Color(aqiColor(aqiAt(b.x, b.z, t, b.park))))
      })
      beams.forEach((b, i) => {
        const v = aqiAt(b.x, b.z, t, b.park)
        dummy.position.set(b.x, 70, b.z); dummy.scale.set(1, 1, 1); dummy.updateMatrix()
        beam.current.setMatrixAt(i, dummy.matrix); beam.current.setColorAt(i, new THREE.Color(aqiColor(v)))
      })
      plane.current.instanceMatrix.needsUpdate = beam.current.instanceMatrix.needsUpdate = true
      plane.current.instanceColor.needsUpdate = beam.current.instanceColor.needsUpdate = true
    }
    if (pts.current) {
      const p = pts.current.geometry.attributes.position
      for (let i = 0; i < N_PART; i++) {
        let x = p.getX(i) + dt * 14, z = p.getZ(i) + dt * 5
        if (x > 750) x = -750
        if (z > 650) z = -650
        p.setXYZ(i, x, p.getY(i) + Math.sin((x + i) * 0.02) * dt * 2, z)
      }
      p.needsUpdate = true
    }
  })
  return (
    <group>
      <instancedMesh ref={plane} args={[planeGeo, undefined, blocks.length]} frustumCulled={false}>
        <meshBasicMaterial transparent opacity={0.42} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={beam} args={[undefined, undefined, beams.length]} frustumCulled={false}>
        <cylinderGeometry args={[1.1, 1.1, 140, 8, 1, true]} /><meshBasicMaterial transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </instancedMesh>
      <points ref={pts} frustumCulled={false}>
        <bufferGeometry><bufferAttribute attach="attributes-position" array={parts} count={N_PART} itemSize={3} /></bufferGeometry>
        <pointsMaterial size={3.2} color="#bfe9ff" transparent opacity={0.55} depthWrite={false} sizeAttenuation toneMapped={false} />
      </points>
    </group>
  )
}
