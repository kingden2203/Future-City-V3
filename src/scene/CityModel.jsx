import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Bvh, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useCity } from '../store'
import { skyAt } from '../lib/sky'
import { CATALOG } from '../data/catalog'
import { paneNormalTexture, surfaceTextures } from '../lib/noise'

export const MODEL_URL = '/models/FutureCity_Complete.glb'
useGLTF.preload(MODEL_URL)

const GROUND_LAYERS = ['Ground_Asphalt', 'City_Blocks', 'Road_Markings', 'Terrain_Outer', 'Waterfront_Promenade']


const WF = { M_Concrete: 0.6, M_PlazaPaving: 0.55, M_WoodDeck: 0.8, M_ConcreteDark: 0.8 }   // darker quay + pier (they washed out in sun)
const SURF = { M_Asphalt: ['asphalt', 0.9, 0.9], M_Sidewalk: ['paving', 0.8, 0.85], M_PlazaPaving: ['paving', 0.7, 0.6], M_PavingDark: ['paving', 0.8, 0.7], M_Grass: ['grass', 0.9, 0.95], M_Terrain: ['grass', 1.0, 0.97] }
/** Upgrade imported glTF materials: tiled surface detail on the ground, strongly reflective glass, brushed metal. */
const _pane = {}
const PANE = (resid) => (_pane[resid ? 'r' : 'g'] ||= paneNormalTexture(resid))
function applyPBR(m) {
  if (m.userData.pbr) return
  m.userData.pbr = true
  const T = surfaceTextures()
  const sf = SURF[m.name]
  if (sf) {
    const set = T[sf[0]]
    m.map = set.map; m.normalMap = set.normal; m.normalScale = new THREE.Vector2(sf[1], sf[1]); m.roughness = sf[2]
    m.color.multiplyScalar(1 / set.meanLum * (sf[0] === 'paving' ? 0.78 : 1)); m.needsUpdate = true
  } else if (m.name.startsWith('tex_') || m.name === 'M_GlassCurtainWall' || m.name === 'M_GlassLobby' || m.name === 'M_Skylight') {
    // mirror-like glass: metal reflections tinted by the (brightened) pane colour -> picks up sky and clouds
    m.roughness = 0.06; m.metalness = 0.88; m.color.multiplyScalar(m.map ? 2.3 : 2.6); m.envMapIntensity = 1.6
    if (m.name.startsWith('tex_')) glassTreatment(m, PANE(m.name.includes('residential')))
  } else if (m.name === 'M_FacadeFinSteel' || m.name === 'M_RailMetal') {
    m.roughness = 0.34; m.envMapIntensity = 1.3
  } else if (m.name === 'M_Water') {                  // park ponds / fountains: darker, rippled
    m.color.set('#0a3552'); m.roughness = 0.1; m.metalness = 0; m.envMapIntensity = 0.55
    m.normalMap = T.water.normal; m.normalScale = new THREE.Vector2(0.9, 0.9); m.needsUpdate = true
  } else if (m.name === 'M_CrownGlow') {
    m.roughness = 0.1; m.envMapIntensity = 1.4
  } else if (m.name.startsWith('M_')) {
    m.envMapIntensity = 0.75
  }
}


/** Physically based water: two scrolling normal layers (world-space), depth colour, quay/pier foam, distance-faded ripples. */
function createWaterMaterial(normalTex) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#0a3d5c', roughness: 0.06, metalness: 0, ior: 1.333, envMapIntensity: 1.0, specularIntensity: 0.9 })
  const uni = { uTime: { value: 0 }, uNormal: { value: normalTex }, uShallow: { value: new THREE.Color('#2a9aa4') }, uDeep: { value: new THREE.Color('#06243a') } }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; uniform float uTime; uniform sampler2D uNormal; uniform vec3 uShallow; uniform vec3 uDeep;
        float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float wNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dQuay = max(vWPos.z - 400.0, 0.0);
        diffuseColor.rgb = mix(uShallow, uDeep, smoothstep(0.0, 260.0, dQuay));
        float pdx = max(abs(vWPos.x) - 7.6, 0.0), pdz = max(max(400.0 - vWPos.z, vWPos.z - 490.0), 0.0);
        float dPier = length(vec2(pdx, pdz));
        float dPlat = max(length(vec2(vWPos.x, vWPos.z - 504.0)) - 14.5, 0.0);
        float edge = min(min(dQuay, dPier), dPlat);
        float foamN = wNoise(vWPos.xz * 0.9 + vec2(uTime * 0.35, -uTime * 0.2)) * 0.6 + wNoise(vWPos.xz * 2.7 - uTime * 0.5) * 0.4;
        float foam = (1.0 - smoothstep(0.0, 3.6, edge)) * smoothstep(0.25, 0.75, foamN + (1.0 - smoothstep(0.0, 1.5, edge)) * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.94, 0.98), clamp(foam, 0.0, 1.0) * 0.6 * (1.0 - smoothstep(250.0, 1400.0, distance(cameraPosition, vWPos))));`)
      .replace('#include <normal_fragment_maps>', `
        vec2 w1 = vWPos.xz * 0.046 + vec2(uTime * 0.021, uTime * 0.012);
        vec2 w2 = vWPos.xz * 0.14 + vec2(-uTime * 0.029, uTime * 0.02);
        vec2 w3 = vWPos.xz * 0.45 + vec2(uTime * 0.05, -uTime * 0.04);
        vec3 nA = texture2D(uNormal, w1).xyz * 2.0 - 1.0, nB = texture2D(uNormal, w2).xyz * 2.0 - 1.0, nC = texture2D(uNormal, w3).xyz * 2.0 - 1.0;
        float dCam = distance(cameraPosition, vWPos);
        float f1 = 1.0 - smoothstep(500.0, 3500.0, dCam), f2 = 1.0 - smoothstep(160.0, 1200.0, dCam), f3 = 1.0 - smoothstep(40.0, 420.0, dCam);
        vec2 tN = (nA.xy * f1 + 0.6 * nB.xy * f2 + 0.3 * nC.xy * f3) * 0.6;
        vec3 wN = normalize(vec3(tN.x, 1.0, tN.y));
        normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);`)
  }
  m.customProgramCacheKey = () => 'fc-water'
  m.userData.uni = uni
  return m
}

/** Curtain-wall glass: per-pane tilt (breaks up reflections) + slightly desaturated pane colour. */
function glassTreatment(m, paneNormal) {
  m.normalMap = paneNormal; m.normalScale = new THREE.Vector2(0.55, 0.55)
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3333))), diffuseColor.rgb, 0.55);')
  }
  m.customProgramCacheKey = () => 'fc-glass'
  m.needsUpdate = true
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
      if (o.name.startsWith('Waterfront')) {
        const cl = (m) => { const c = m.clone(); c.userData = {}; return c }
        o.material = Array.isArray(o.material) ? o.material.map(cl) : cl(o.material)
        o.userData.dark = true
      }
      if (o.name.startsWith('Water') && !o.name.startsWith('Waterfront')) {
        const T = surfaceTextures()
        o.material = createWaterMaterial(T.water.normal)
        waterMat.current = o.material
      }
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      mats.forEach((m) => {
        applyPBR(m)
        if (o.userData.dark && !m.userData.dk) { m.userData.dk = 1; m.color.multiplyScalar(WF[m.name] ?? 1) }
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
      waterMat.current.userData.uni.uTime.value = clock.elapsedTime
      const n = skyAt(useCity.getState().time).night
      waterMat.current.emissive.set('#0b3350'); waterMat.current.emissiveIntensity = 0.5 * n          // faint sky-light glow so the sea never goes pitch black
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
