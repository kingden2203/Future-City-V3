import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import * as THREE from 'three'
import { useCity } from '../store'
import { skyAt, sunDirection } from '../lib/sky'

const vert = /* glsl */ `
varying vec3 vDir;
void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const frag = /* glsl */ `
uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uNight; uniform float uTime; uniform float uSunBoost;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHor, uZen, pow(clamp(h, 0.0, 1.0), 0.5));
  col = mix(col, uHor * 0.45, smoothstep(0.0, -0.25, h));
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  float glow = pow(s, 14.0) * (1.0 - smoothstep(0.0, 0.45, max(h, 0.0))) * (1.0 - uNight * 0.8);
  col += uSun * glow * 0.9;
  // ---- clouds: fbm layer projected on a plane, lit from the sun side
  if (h > 0.012) {
    vec2 uv = d.xz / (h + 0.14) * 1.15 + uTime * vec2(0.004, 0.0016);
    float base = fbm(uv * 1.5);
    float cover = smoothstep(0.50, 0.80, base + 0.22 * fbm(uv * 4.5));
    float fade = smoothstep(0.012, 0.2, h);
    float lit = pow(s, 3.0);
    vec3 cloud = mix(uHor * 1.1 + vec3(0.10), uSun * 1.15 + vec3(0.12), clamp(lit * 0.9 + 0.1, 0.0, 1.0));
    cloud *= mix(0.55, 1.15, fbm(uv * 3.2 + 3.7));
    cloud = mix(cloud, uZen * 1.3 + vec3(0.03), uNight * 0.75);
    col = mix(col, cloud, cover * fade * 0.92);
  }
  col += uSun * pow(s, 900.0) * uSunBoost * (1.0 - uNight);
  gl_FragColor = vec4(col, 1.0);
}`

/** Sky dome (with clouds) + sun/moon/hemisphere lights + fog + stars + a sky-derived reflection environment. */
export default function Atmosphere() {
  const { scene, camera, gl } = useThree()
  const quality = useCity((s) => s.quality)
  const sun = useRef(), moon = useRef(), hemi = useRef(), domeGroup = useRef(), stars = useRef()
  const dir = useMemo(() => new THREE.Vector3(), [])
  const shared = useMemo(() => ({
    uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uNight: { value: 1 }, uTime: { value: 0 },
  }), [])
  const viewUni = useMemo(() => ({ ...shared, uSunBoost: { value: 2.0 } }), [shared])
  const envUni = useMemo(() => ({ ...shared, uSunBoost: { value: 14.0 } }), [shared])
  const env = useRef({ pm: null, scene: null, rt: null, bucket: -1 })

  useEffect(() => {
    scene.fog = new THREE.FogExp2('#0b1331', 0.00016)
    const pm = new THREE.PMREMGenerator(gl)
    const es = new THREE.Scene()
    const m = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: vert, fragmentShader: frag, uniforms: envUni }))
    es.add(m)
    env.current = { pm, scene: es, rt: null, bucket: -1 }
    return () => { scene.fog = null; scene.environment = null; env.current.rt?.dispose(); pm.dispose() }
  }, [scene, gl, envUni])

  useFrame(({ clock }) => {
    const t = useCity.getState().time
    const s = skyAt(t)
    sunDirection(t, dir)
    shared.uZen.value.copy(s.zenith); shared.uHor.value.copy(s.horizon); shared.uSun.value.copy(s.sunColor)
    shared.uSunDir.value.copy(dir); shared.uNight.value = s.night; shared.uTime.value = clock.elapsedTime
    // regenerate the reflection environment from the sky whenever the clock moves ~6 sim-minutes
    const bucket = Math.round(t * 10)
    if (env.current.pm && bucket !== env.current.bucket) {
      env.current.bucket = bucket
      const old = env.current.rt
      env.current.rt = env.current.pm.fromScene(env.current.scene, 0.015, 1, 200)
      scene.environment = env.current.rt.texture
      old?.dispose()
    }
    if (domeGroup.current) domeGroup.current.position.copy(camera.position)
    if (sun.current) {
      sun.current.position.copy(dir).multiplyScalar(1600)
      sun.current.intensity = s.sunI * (dir.y > -0.02 ? 1 : 0)
      sun.current.color.copy(s.sunColor)
    }
    if (moon.current) {
      moon.current.position.copy(dir).multiplyScalar(-1600).setY(Math.abs(dir.y) * 900 + 500)
      moon.current.intensity = 0.55 * s.night
    }
    if (hemi.current) { hemi.current.color.copy(s.zenith).lerp(new THREE.Color('#ffffff'), 0.25); hemi.current.groundColor.copy(s.horizon).multiplyScalar(0.45); hemi.current.intensity = s.amb * 0.55 }
    if (scene.fog) { scene.fog.color.copy(s.horizon).multiplyScalar(0.92); scene.fog.density = 0.00011 + s.night * 0.00004 }
    scene.environmentIntensity = s.env * 1.05
    if (stars.current) stars.current.visible = s.night > 0.5
  })

  return (
    <>
      <group ref={domeGroup}>
        <mesh renderOrder={-10} frustumCulled={false}>
          <sphereGeometry args={[9000, 48, 24]} />
          <shaderMaterial side={THREE.BackSide} depthWrite={false} depthTest={false} fog={false} vertexShader={vert} fragmentShader={frag} uniforms={viewUni} />
        </mesh>
        <group ref={stars}><Stars radius={5200} depth={200} count={3500} factor={14} saturation={0} fade speed={0} /></group>
      </group>
      <hemisphereLight ref={hemi} />
      <directionalLight
        ref={sun} castShadow={quality === 'high'}
        shadow-mapSize={[4096, 4096]} shadow-bias={-0.0004} shadow-normalBias={2}
        shadow-camera-left={-900} shadow-camera-right={900} shadow-camera-top={900} shadow-camera-bottom={-900}
        shadow-camera-near={50} shadow-camera-far={4200}
      />
      <directionalLight ref={moon} color="#7f9bff" />
    </>
  )
}
