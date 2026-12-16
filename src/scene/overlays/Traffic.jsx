import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useCity } from '../../store'
import { createSim, stepSim, trafficMetrics } from '../../lib/traffic'
import { EW_Z, NS_X, lanePos, laneRotY } from '../../lib/roads'
import { skyAt } from '../../lib/sky'
import { live } from '../../lib/live'
import { vehicleGeometries } from '../../lib/geo'

const SPACING = { low: 90, medium: 55, high: 38 }
const dummy = new THREE.Object3D()
const tmp = new THREE.Vector3()
const C = { green: new THREE.Color('#35e08a'), amber: new THREE.Color('#ffbf3c'), red: new THREE.Color('#ff3b3b'), yellow: new THREE.Color('#e8e04a') }

/** Placeholder vehicles (simple boxes) driven by a real car-following + traffic-signal simulation. */
export default function Traffic({ full }) {
  const quality = useCity((s) => s.quality)
  const sim = useMemo(() => createSim(SPACING[quality]), [quality])
  const refs = { car: useRef(), bus: useRef(), truck: useRef() }
  const head = useRef(), tail = useRef(), lightsGroup = useRef(), seg = useRef(), sig = useRef()

  const layout = useMemo(() => {
    const slot = { car: 0, bus: 0, truck: 0 }
    sim.vehicles.forEach((v) => { v.slot = slot[v.type]++ })
    const segs = []
    let off = 0
    sim.lanes.forEach((l) => { if (!l.hwy) { l.segOff = off; l.nseg = Math.ceil(l.L / 40); off += l.nseg; for (let i = 0; i < l.nseg; i++) segs.push({ lane: l, i }) } })
    const corners = []
    NS_X.forEach((n) => EW_Z.forEach((e) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) corners.push({ x: n.pos + sx * (n.w / 2 + 2), z: e.pos + sz * (e.w / 2 + 2), ew: sx * sz > 0 }) }))
    return { counts: slot, segs, corners }
  }, [sim])

  useEffect(() => {   // per-instance colours
    sim.vehicles.forEach((v) => refs[v.type].current?.setColorAt(v.slot, new THREE.Color(v.color)))
    Object.values(refs).forEach((r) => { if (r.current?.instanceColor) r.current.instanceColor.needsUpdate = true })
  }, [sim])
  useEffect(() => {
    const m = seg.current; if (!m) return
    layout.segs.forEach((s, k) => {
      const l = s.lane, mid = Math.min(l.L, s.i * 40 + 20)
      lanePos(l, mid, tmp)
      dummy.position.copy(tmp); dummy.position.y = 0.4; dummy.rotation.set(0, l.axis === 'x' ? 0 : Math.PI / 2, 0); dummy.scale.set(Math.min(38, l.L - s.i * 40), 1, 1); dummy.updateMatrix()
      m.setMatrixAt(k, dummy.matrix); m.setColorAt(k, C.green)
    })
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true
  }, [layout, full])
  useEffect(() => {
    const m = sig.current; if (!m) return
    layout.corners.forEach((c, k) => { dummy.position.set(c.x, 5.5, c.z); dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); m.setMatrixAt(k, dummy.matrix); m.setColorAt(k, C.red) })
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true
  }, [layout, full])

  const acc = useRef({ t: 0, seg: 0 })
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const sg = stepSim(sim, dt, clock.elapsedTime)
    for (const v of sim.vehicles) {
      lanePos(v.lane, v.u, tmp)
      const rot = laneRotY(v.lane)
      dummy.position.copy(tmp); dummy.rotation.set(0, rot, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix()
      refs[v.type].current?.setMatrixAt(v.slot, dummy.matrix)
    }
    Object.values(refs).forEach((r) => { if (r.current) r.current.instanceMatrix.needsUpdate = true })
    // head/tail lights (night only)
    const night = skyAt(useCity.getState().time).night
    if (lightsGroup.current) lightsGroup.current.visible = night > 0.25
    if (night > 0.25 && head.current && tail.current) {
      let i = 0
      for (const v of sim.vehicles) {
        const rot = laneRotY(v.lane), fx = Math.cos(rot), fz = -Math.sin(rot)
        lanePos(v.lane, v.u, tmp)
        for (const [mesh, sgn] of [[head.current, 1], [tail.current, -1]]) {
          dummy.position.set(tmp.x + fx * sgn * v.len / 2, tmp.y + v.h * 0.35, tmp.z + fz * sgn * v.len / 2)
          dummy.rotation.set(0, rot, 0); dummy.scale.set(1, 1, v.w / 1.8); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix)
        }
        i++
      }
      head.current.instanceMatrix.needsUpdate = true; tail.current.instanceMatrix.needsUpdate = true
    }
    acc.current.t += dt
    if (acc.current.t > 1) {
      acc.current.t = 0
      const m = trafficMetrics(sim); live.vehicles = m.vehicles; live.avgSpeed = m.avgSpeed; live.congestion = m.congestion
    }
    if (!full) return
    // congestion strips (2x per second) + signal heads (every frame)
    acc.current.seg += dt
    if (acc.current.seg > 0.5 && seg.current) {
      acc.current.seg = 0
      const sum = new Float32Array(layout.segs.length), cnt = new Uint16Array(layout.segs.length)
      for (const v of sim.vehicles) { const l = v.lane; if (l.hwy) continue; const k = l.segOff + Math.min(l.nseg - 1, Math.floor(v.u / 40)); sum[k] += v.v / v.vmax; cnt[k]++ }
      for (let k = 0; k < sum.length; k++) {
        const r = cnt[k] ? sum[k] / cnt[k] : 1
        seg.current.setColorAt(k, r > 0.65 ? C.green : r > 0.3 ? C.yellow : C.red)
      }
      seg.current.instanceColor.needsUpdate = true
    }
    if (sig.current) {
      layout.corners.forEach((c, k) => sig.current.setColorAt(k, (c.ew ? sg.ew : sg.ns) ? ((c.ew ? sg.ewAmber : sg.nsAmber) ? C.amber : C.green) : C.red))
      sig.current.instanceColor.needsUpdate = true
    }
  })

  const geo = useMemo(() => vehicleGeometries(), [])
  const segGeo = useMemo(() => new THREE.PlaneGeometry(1, 2.4).rotateX(-Math.PI / 2), [])
  const total = sim.vehicles.length
  return (
    <group>
      {['car', 'bus', 'truck'].map((t) => (
        <instancedMesh key={t + total} ref={refs[t]} args={[geo[t], undefined, Math.max(1, layout.counts[t])]} frustumCulled={false}>
          <meshStandardMaterial vertexColors roughness={0.25} metalness={0.7} envMapIntensity={1.5} />
        </instancedMesh>
      ))}
      <group ref={lightsGroup} visible={false}>
        <instancedMesh key={'h' + total} ref={head} args={[undefined, undefined, total]} frustumCulled={false}>
          <boxGeometry args={[0.15, 0.22, 1.2]} /><meshBasicMaterial color="#fff1c8" toneMapped={false} />
        </instancedMesh>
        <instancedMesh key={'t' + total} ref={tail} args={[undefined, undefined, total]} frustumCulled={false}>
          <boxGeometry args={[0.15, 0.22, 1.2]} /><meshBasicMaterial color="#ff2a2a" toneMapped={false} />
        </instancedMesh>
      </group>
      {full && (
        <>
          <instancedMesh key={'s' + layout.segs.length} ref={seg} args={[segGeo, undefined, layout.segs.length]} frustumCulled={false}>
            <meshBasicMaterial transparent opacity={0.8} depthWrite={false} toneMapped={false} />
          </instancedMesh>
          <instancedMesh key={'g' + layout.corners.length} ref={sig} args={[undefined, undefined, layout.corners.length]} frustumCulled={false}>
            <sphereGeometry args={[1.1, 10, 10]} /><meshBasicMaterial toneMapped={false} />
          </instancedMesh>
        </>
      )}
    </group>
  )
}
