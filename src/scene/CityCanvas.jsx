import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useCity } from '../store'
import Atmosphere from './Atmosphere'
import CityModel from './CityModel'
import CameraRig from './CameraRig'
import Post from './Post'
import Vegetation from './Vegetation'
import Shrubs from './Shrubs'
import People from './People'
import StreetFurniture from './StreetFurniture'
import Backdrop from './Backdrop'
import Traffic from './overlays/Traffic'
import Solar from './overlays/Solar'
import Infrastructure from './overlays/Infrastructure'
import EnvironmentMonitor from './overlays/EnvironmentMonitor'
import Underground from './overlays/Underground'

export default function CityCanvas() {
  const mode = useCity((s) => s.mode)
  const quality = useCity((s) => s.quality)
  return (
    <Canvas
      className="canvas" shadows={quality === 'high'} dpr={[1, quality === 'high' ? 2 : 1.5]}
      camera={{ fov: 42, near: 2, far: 12000, position: [240, 60, 1200] }}
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: false }}
    >
      <color attach="background" args={['#02040f']} />
      <Suspense fallback={null}>
        <Atmosphere />
        <CityModel />
        <Vegetation />
        <Shrubs />
        <People />
        <StreetFurniture />
        <Backdrop />
        {mode !== 'environment' && <Traffic full={mode === 'traffic'} />}
        {mode === 'solar' && <Solar />}
        {mode === 'infra' && <Infrastructure />}
        {mode === 'environment' && <EnvironmentMonitor />}
        {mode === 'underground' && <Underground />}
      </Suspense>
      <OrbitControls makeDefault enableDamping dampingFactor={0.07} minDistance={20} maxDistance={2800} maxPolarAngle={Math.PI * 0.497} />
      <CameraRig />
      <Post />
    </Canvas>
  )
}
