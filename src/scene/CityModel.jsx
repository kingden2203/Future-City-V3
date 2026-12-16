import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Bvh, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useCity } from '../store'
import { skyAt } from '../lib/sky'
import { CATALOG } from '../data/catalog'
import { surfaceTextures } from '../lib/noise'

export const MODEL_URL = '/models/FutureCity_Complete.glb'
useGLTF.preload(MODEL_URL)

const GROUND_LAYERS = ['Ground_Asphalt', 'City_Blocks', 'Road_Markings', 'Terrain_Outer', 'Waterfront_Promenade']


const SURF = { M_Asphalt: ['asphalt', 0.9, 0.9], M_Sidewalk: ['paving', 0.8, 0.85], M_PlazaPaving: ['paving', 0.7, 0.55], M_PavingDark: ['paving', 0.8, 0.7], M_Grass: ['grass', 0.9, 0.95], M_Terrain: ['grass', 1.0, 0.97] }
/** Upgrade imported glTF materials: tiled surface detail on the ground, strongly reflective glass, brushed metal. */
function applyPBR(m) {
  if (m.userData.pbr) return
  m.userData.pbr = true
  const T = surfaceTextures()
  const sf = SURF[m.name]
  if (sf) {
    const set = T[sf[0]]
    m.map = set.map; m.normalMap = set.normal; m.normalScale = new THREE.Vector2(sf[1], sf[1]); m.roughness = sf[2]
    m.color.multiplyScalar(1 / set.meanLum); m.needsUpdate = true
  } else if (m.name.startsWith('tex_') || m.name === 'M_GlassCurtainWall' || m.name === 'M_GlassLobby' || m.name === 'M_Skylight') {
    // mirror-like glass: metal reflections tinted by the (brightened) pane colour -> picks up sky and clouds
    m.roughness = 0.07; m.metalness = 0.88; m.color.multiplyScalar(m.map ? 2.3 : 2.6); m.envMapIntensity = 1.5
  } else if (m.name === 'M_FacadeFinSteel' || m.name === 'M_RailMetal') {
    m.roughness = 0.34; m.envMapIntensity = 1.3
  } else if (m.name === 'M_CrownGlow') {
    m.roughness = 0.1; m.envMapIntensity = 1.4
  } else if (m.name.startsWith('M_')) {
    m.envMapIntensity = 0.75
  }
}

/** Walk up from a hit mesh to the node that identifies a building / the tower / the highway. */
function ownerOf(obj) {
  for (let o = obj; o; o = o.parent) {
    if (o.name === 'CentralTower' || o.name === 'ElevatedHighway') return o
    if (o.name && o.name.includes('__')) return o
  }
  return null
}
export function describe(o) {
  if (o.name === 'CentralTower') return { id: 'CentralTower', type: 'CentralTower', lot: 'CORE' }
  if (o.name === 'ElevatedHighway') return { id: 'ElevatedHighway', type: 'Highway', lot: 'HWY' }
  const [type, lot] = o.name.split('__')
  return { id: o.name, type, lot }
}

function SelectionBox({ obj, color = '#35e0ff', opacity = 0.9 }) {
  const lines = useRef(), fill = useRef()
  const data = useMemo(() => {
    const b = new THREE.Box3().setFromObject(obj)
    const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3())
    return { s, c, edges: new THREE.EdgesGeometry(new THREE.BoxGeometry(s.x, s.y, s.z)) }
  }, [obj])
  useFrame(({ clock }) => {
    const k = 0.65 + 0.35 * Math.sin(clock.elapsedTime * 3)
    if (lines.current) lines.current.material.opacity = opacity * k
    if (fill.current) fill.current.material.opacity = 0.05 + 0.05 * k
  })
  return (
    <group position={data.c}>
      <lineSegments ref={lines} geometry={data.edges}><lineBasicMaterial color={color} transparent toneMapped={false} depthTest={false} /></lineSegments>
      <mesh ref={fill}><boxGeometry args={[data.s.x, data.s.y, data.s.z]} /><meshBasicMaterial color={color} transparent depthWrite={false} toneMapped={false} /></mesh>
    </group>
  )
}

export default function CityModel() {
  const { scene } = useGLTF(MODEL_URL)
  const { gl } = useThree()
  const mode = useCity((s) => s.mode)
  const entered = useCity((s) => s.entered)
  const quality = useCity((s) => s.quality)
  const selected = useCity((s) => s.selected)
  const hovered = useCity((s) => s.hovered)
  const ctl = useCity((s) => s.ctl)
  const emissive = useRef([]), ground = useRef([]), towerWin = useRef([]), waterMat = useRef(null)

  // one-time material setup
  useEffect(() => {
    emissive.current = []; ground.current = []; towerWin.current = []
    scene.traverse((o) => {
      if (!o.isMesh) return
      if (GROUND_LAYERS.some((n) => o.name.startsWith(n))) {
        o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone()
        ground.current.push(...(Array.isArray(o.material) ? o.material : [o.material]))
      }
      if (o.name.startsWith('Water')) {
        const T = surfaceTextures()
        o.material = new THREE.MeshStandardMaterial({ color: '#0a4263', roughness: 0.1, metalness: 0.0, envMapIntensity: 1.7, normalMap: T.water.normal, normalScale: new THREE.Vector2(0.75, 0.75) })
        waterMat.current = o.material
      }
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      mats.forEach((m) => {
        applyPBR(m)
        const hasEm = m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b > 0.001 || m.emissiveMap)
        if (hasEm && m.userData.base === undefined) {
          m.userData.base = m.emissiveIntensity
          emissive.current.push(m)
          if (m.name === 'M_WindowWarm' || m.name === 'M_WindowCool') towerWin.current.push(m)
        }
      })
    })
  }, [scene])

  // shadows only on the "high" quality tier
  useEffect(() => {
    const on = quality === 'high'
    scene.traverse((o) => { if (o.isMesh) { o.castShadow = on; o.receiveShadow = on } })
    gl.shadowMap.enabled = on
  }, [scene, quality, gl])

  // underground view: fade the ground layers
  useEffect(() => {
    const under = mode === 'underground'
    ground.current.forEach((m) => {
      m.transparent = under; m.opacity = under ? 0.1 : 1; m.depthWrite = !under; m.needsUpdate = true
    })
  }, [mode, scene])

  // night-time glow of windows / signage follows the simulation clock
  useFrame(({ clock }) => {
    if (waterMat.current) {
      const o = waterMat.current.normalMap.offset; o.set(clock.elapsedTime * 0.012, clock.elapsedTime * 0.007)
      const n = skyAt(useCity.getState().time).night
      waterMat.current.emissive.set('#0b3350'); waterMat.current.emissiveIntensity = 0.55 * n          // faint sky-light glow so the sea never goes pitch black
    }
    const st = useCity.getState()
    const n = skyAt(st.time).night
    const f = 0.12 + 0.95 * n
    const towerLightsOn = st.ctl.CentralTower?.lights !== false
    emissive.current.forEach((m) => {
      m.emissiveIntensity = m.name === 'M_BeaconRed' ? m.userData.base : m.userData.base * f
    })
    towerWin.current.forEach((m) => { m.emissiveIntensity = towerLightsOn ? m.userData.base * f : 0 })
  })

  const canPick = entered && (mode === 'overview' || mode === 'explorer')
  const selObj = useMemo(() => (selected ? scene.getObjectByName(selected.id) : null), [selected, scene])
  const hovObj = useMemo(() => (hovered && (!selected || hovered.id !== selected.id) ? scene.getObjectByName(hovered.id) : null), [hovered, selected, scene])

  const pick = (e, fn) => {
    if (!canPick) return
    const o = ownerOf(e.object)
    if (o) { e.stopPropagation(); fn(o) }
  }
  return (
    <>
      <Bvh firstHitOnly>
        <primitive
          object={scene}
          onPointerMove={(e) => pick(e, (o) => {
            const d = describe(o)
            if (useCity.getState().hovered?.id !== d.id) useCity.getState().setHovered(d)
            gl.domElement.style.cursor = 'pointer'
          })}
          onPointerOut={() => { useCity.getState().setHovered(null); gl.domElement.style.cursor = 'auto' }}
          onClick={(e) => pick(e, (o) => {
            const d = describe(o)
            if (d.type === 'Highway') return
            const b = new THREE.Box3().setFromObject(o)
            const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3())
            const st = useCity.getState()
            const box = [c.x, c.y, c.z, s.x, s.y, s.z]
            st.select({ ...d, box })
            st.requestFly(box)
          })}
        />
      </Bvh>
      {selObj && <SelectionBox obj={selObj} />}
      {hovObj && <SelectionBox obj={hovObj} color="#9fe9ff" opacity={0.45} />}
    </>
  )
}
export { CATALOG }
