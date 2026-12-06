import { Bloom, EffectComposer, N8AO, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import { useGame } from '../store';

/** Restrained grade: AgX tone mapping, soft contact shadows on High, a little bloom for screens and LEDs.
 *  All text is DOM, so none of this touches legibility. "Clean" turns everything but tone mapping off. */
export function Effects() {
  const { quality, clean } = useGame((s) => s.settings);
  const focused = useGame((s) => !!s.focus);
  if (clean) {
    return (
      <EffectComposer multisampling={4}>
        <ToneMapping mode={ToneMappingMode.AGX} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={quality === 'high' ? 4 : 0} enableNormalPass={false}>
      {quality === 'high' ? <N8AO halfRes aoRadius={0.6} intensity={2.2} distanceFalloff={0.6} quality="medium" /> : <></>}
      <Bloom mipmapBlur luminanceThreshold={0.92} luminanceSmoothing={0.15} intensity={focused ? 0.12 : 0.35} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <Vignette offset={0.32} darkness={focused ? 0.2 : 0.42} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.028} />
    </EffectComposer>
  );
}
