import { BrightnessContrast, Bloom, EffectComposer, HueSaturation, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useCity } from '../store'

export default function Post() {
  const q = useCity((s) => s.quality)
  return (
    <EffectComposer multisampling={q === 'high' ? 4 : 0} disableNormalPass>
      {q !== 'low' ? <N8AO aoRadius={16} distanceFalloff={0.7} intensity={q === 'high' ? 3.2 : 2.6} quality={q === 'high' ? 'high' : 'medium'} halfRes={q !== 'high'} /> : <></>}
      <Bloom intensity={q === 'low' ? 0.2 : 0.65} luminanceThreshold={0.9} luminanceSmoothing={0.25} mipmapBlur />
      <Vignette offset={0.28} darkness={0.5} />
      <HueSaturation saturation={-0.17} />
      <BrightnessContrast contrast={0.1} brightness={0.01} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      {q !== 'high' ? <SMAA /> : <></>}
    </EffectComposer>
  )
}
