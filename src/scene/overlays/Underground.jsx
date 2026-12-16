import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { useCity } from '../../store'
import { hash } from '../../lib/sim'
import { live } from '../../lib/live'

const Y = -18          // tunnel centre depth
const DWELL = 6
const CARS = 6, CAR_L = 19, CAR_PITCH = 20.4

// three.js coords: x east, z south. Avenues run at x = +-100 and z = +-100.
const LINES = [
  { id: 'A', name: 'Blue Line',   color: '#2aa8ff', axis: 'x', fixed: 100,  from: -580, to: 580, stops: [-500, -300, -100, 100, 300, 500], names: ['Harbor West', 'Innovation Park', 'Central West', 'Central East', 'Garden District', 'Harbor East'] },
  { id: 'B', name: 'Green Line',  color: '#3be08a', axis: 'x', fixed: -100, from: -580, to: 580, stops: [-500, -300, -100, 100, 300, 500], names: ['Northwest', 'Tech Quarter', 'Civic Center', 'Business Core', 'Sky Gardens', 'Northeast'] },
  { id: 'C', name: 'Amber Line',  color: '#ffb23c', axis: 'z', fixed: -100, from: -520, to: 440, stops: [-500, -300, -100, 100, 300], names: ['North Gate', 'Research Row', 'Civic Center', 'Central West', 'Waterfront'] },
  { id: 'D', name: 'Violet Line', color: '#c58bff', axis: 'z', fixed: 100,  from: -520, to: 440, stops: [-500, -300, -100, 100, 300], names: ['North Gate', 'Retail Row', 'Business Core', 'Central East', 'Waterfront'] },
]
const pt = (l, s, off = 0, y = Y) => (l.axis === 'x' ? new THREE.Vector3(s, y, l.fixed + off) : new THREE.Vector3(l.fixed + off, y, s))
const smooth = (t) => t * t * (3 - 2 * t)
const dummy = new THREE.Object3D()

function trainParam(l, tau) {
  const wp = [l.from, ...l.stops, l.to]
  const segs = []
  let tot = 0
  for (let i = 0; i < wp.length - 1; i++) {
    const trav = Math.abs(wp[i + 1] - wp[i]) / 24 + 4.5
    const dwell = i + 1 < wp.length - 1 ? DWELL : 0
    segs.push({ a: wp[i], b: wp[i + 1], trav, dwell }); tot += trav + dwell
  }
  let t = ((tau % tot) + tot) % tot
  for (const s of segs) {
    if (t < s.trav) { const f = t / s.trav; return { s: s.a + (s.b - s.a) * smooth(f), moving: true } }
    t -= s.trav
    if (t < s.dwell) return { s: s.b, moving: false }
    t -= s.dwell
  }
  return { s: l.to, moving: false }
}

export default function Underground() {
  const hour = useCity((s) => Math.floor(s.time * 2))
  const { tracks, stations } = useMemo(() => {
    const tracks = []
    LINES.forEach((l) => [1, -1].forEach((dir) => tracks.push({ l, dir, off: dir * 3.6 })))
    const map = new Map()
    LINES.forEach((l) => l.stops.forEach((s, i) => {
      const p = pt(l, s); const key = `${Math.round(p.x)},${Math.round(p.z)}`
      if (!map.has(key)) map.set(key, { x: p.x, z: p.z, name: l.names[i], colors: [l.color], axis: l.axis })
      else { const st = map.get(key); st.colors.push(l.color); st.inter = true }
    }))
    return { tracks, stations: [...map.values()] }
  }, [])
  const trains = useMemo(() => { const a = []; tracks.forEach((t, ti) => [0, 1].forEach((k) => a.push({ t, offset: k * 140 + ti * 17 }))); return a }, [tracks])
  const cars = useRef(), glow = useRef(), chev = useRef()
  const carGeo = useMemo(() => new THREE.BoxGeometry(CAR_L, 3.2, 3.2), [])
  const glowGeo = useMemo(() => new THREE.BoxGeometry(CAR_L - 0.4, 0.8, 3.3), [])
  const chevGeo = useMemo(() => new THREE.ConeGeometry(0.9, 2.6, 4).rotateZ(-Math.PI / 2), [])
  const nCars = trains.length * CARS
  const nChev = tracks.length * 16
  const ready = useRef(false)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    let moving = 0
    trains.forEach((tr, ti) => {
      const l = tr.t.l
      const { s, moving: mv } = trainParam(l, t + tr.offset)
      if (mv) moving++
      for (let c = 0; c < CARS; c++) {
        const sCar = s - c * CAR_PITCH
        const along = tr.t.dir > 0 ? sCar : l.from + l.to - sCar
        const p = pt(l, along, tr.t.off)
        dummy.position.copy(p); dummy.scale.set(1, 1, 1)
        dummy.rotation.set(0, l.axis === 'x' ? 0 : Math.PI / 2, 0)
        dummy.updateMatrix()
        const k = ti * CARS + c
        cars.current.setMatrixAt(k, dummy.matrix); glow.current.setMatrixAt(k, dummy.matrix)
        if (!ready.current) { glow.current.setColorAt(k, new THREE.Color(l.color)) }
      }
    })
    live.trainsMoving = moving
    cars.current.instanceMatrix.needsUpdate = true; glow.current.instanceMatrix.needsUpdate = true
    // direction chevrons flowing along each track
    tracks.forEach((tk, i) => {
      const l = tk.l, len = l.to - l.from
      for (let c = 0; c < 16; c++) {
        const s = l.from + (((c * 70 + t * 16) % len) + len) % len
        const along = tk.dir > 0 ? s : l.from + l.to - s
        dummy.position.copy(pt(l, along, tk.off * 0.0 + tk.dir * 0, Y - 2.1)).add(l.axis === 'x' ? new THREE.Vector3(0, 0, tk.off) : new THREE.Vector3(tk.off, 0, 0))
        dummy.scale.set(1, 1, 1)
        const base = l.axis === 'x' ? 0 : -Math.PI / 2
        dummy.rotation.set(0, base + (tk.dir > 0 ? 0 : Math.PI), 0)
        dummy.updateMatrix(); chev.current.setMatrixAt(i * 16 + c, dummy.matrix)
        if (!ready.current) chev.current.setColorAt(i * 16 + c, new THREE.Color(l.color))
      }
    })
    chev.current.instanceMatrix.needsUpdate = true
    if (!ready.current) { glow.current.instanceColor.needsUpdate = true; chev.current.instanceColor.needsUpdate = true; ready.current = true }
  })

  let paxTotal = 0
  const stationNodes = stations.map((s, i) => {
    const rush = Math.exp(-Math.pow((hour / 2 - 8.5) / 2, 2)) + Math.exp(-Math.pow((hour / 2 - 18) / 2.4, 2))
    const pax = Math.round((900 + hash(s.name) * 900) * (0.25 + rush) * (s.inter ? 1.8 : 1))
    paxTotal += pax
    return (
      <group key={i} position={[s.x, Y, s.z]}>
        <mesh>
          <boxGeometry args={s.axis === 'x' ? [64, 10, 26] : [26, 10, 64]} />
          <meshStandardMaterial color="#274866" roughness={0.5} metalness={0.3} transparent opacity={0.75} emissive="#1f4a70" emissiveIntensity={0.8} />
        </mesh>
        <mesh position={[0, 5.2, 0]}>
          <boxGeometry args={s.axis === 'x' ? [60, 0.5, 22] : [22, 0.5, 60]} />
          <meshBasicMaterial color={s.colors[0]} toneMapped={false} />
        </mesh>
        <mesh position={[0, -5, 0]}>
          <boxGeometry args={s.axis === 'x' ? [62, 0.4, 24] : [24, 0.4, 62]} />
          <meshBasicMaterial color="#9fe9ff" toneMapped={false} transparent opacity={0.7} />
        </mesh>
        <Html center position={[0, 15, 0]} distanceFactor={420} className="map-label">
          <span><b>{s.name}</b>{s.inter ? ' · INTERCHANGE' : ''}<br />{pax.toLocaleString()} pax/h</span>
        </Html>
      </group>
    )
  })
  live.paxHour = paxTotal

  return (
    <group>
      {tracks.map((tk, i) => {
        const l = tk.l, len = l.to - l.from
        const mid = pt(l, (l.from + l.to) / 2, tk.off)
        return (
          <group key={i} position={mid} rotation={[0, 0, l.axis === 'x' ? Math.PI / 2 : 0]}>
            <mesh rotation={l.axis === 'x' ? [0, 0, 0] : [Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[3.2, 3.2, len, 16, 1, true]} />
              <meshStandardMaterial color="#35607f" roughness={0.5} metalness={0.3} transparent opacity={0.6} side={THREE.DoubleSide} emissive="#2a5f8f" emissiveIntensity={0.9} />
            </mesh>
          </group>
        )
      })}
      {LINES.map((l) => (
        <mesh key={l.id} position={pt(l, (l.from + l.to) / 2, 0, Y - 2.3)}>
          <boxGeometry args={l.axis === 'x' ? [l.to - l.from, 0.6, 1.6] : [1.6, 0.6, l.to - l.from]} />
          <meshBasicMaterial color={l.color} toneMapped={false} />
        </mesh>
      ))}
      {stationNodes}
      <instancedMesh ref={cars} args={[carGeo, undefined, nCars]} frustumCulled={false}>
        <meshStandardMaterial color="#e4ecf5" roughness={0.3} metalness={0.5} emissive="#8fc8ff" emissiveIntensity={0.55} />
      </instancedMesh>
      <instancedMesh ref={glow} args={[glowGeo, undefined, nCars]} frustumCulled={false}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={chev} args={[chevGeo, undefined, nChev]} frustumCulled={false}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  )
}
