import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Bloom, ChromaticAberration, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode, type ChromaticAberrationEffect } from 'postprocessing';
import * as THREE from 'three';
import { CharacterStage } from './CharacterStage';
import { CyberGauntlets } from './CyberGauntlets';
import { LIGHTS, neonEnvironment } from './figures/lighting';
import { EnemySystem } from './EnemySystem';
import { PlayerController } from './PlayerController';
import { RemotePlayers } from './RemotePlayers';
import { rt } from './runtime';
import { WorldRenderer } from './WorldRenderer';

function useNeonEnvironment() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const env = neonEnvironment(gl);
    scene.environment = env.texture;
    return () => { scene.environment = null; env.dispose(); };
  }, [gl, scene]);
}

function Effects({ rich }: { rich: boolean }) {
  const ca = useRef<ChromaticAberrationEffect>(null);
  const offset = useMemo(() => new THREE.Vector2(0.0004, 0.0004), []);
  useFrame(() => {
    const k = 0.0005 + rt.aberration * rt.aberration * 0.006;
    ca.current?.offset.set(k, k * 0.6);
  });
  return (
    <EffectComposer multisampling={rich ? 4 : 0} stencilBuffer={false}>
      <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.34} luminanceSmoothing={0.3} radius={0.72} levels={rich ? 7 : 5} />
      <ChromaticAberration ref={ca} offset={offset} radialModulation modulationOffset={0.25} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <Vignette offset={0.22} darkness={0.62} />
    </EffectComposer>
  );
}

export function GameScene({ rich }: { rich: boolean }) {
  useNeonEnvironment();
  return (
    <>
      <fogExp2 attach="fog" args={['#0a0f24', 0.0062]} />
      {/* Cyan rim from behind-left, magenta fill from behind-right, quiet overhead key. */}
      <hemisphereLight args={[LIGHTS.sky.up, LIGHTS.sky.down, LIGHTS.sky.intensity]} />
      <directionalLight position={[...LIGHTS.rim.pos]} intensity={LIGHTS.rim.intensity} color={LIGHTS.rim.color} />
      <directionalLight position={[...LIGHTS.fill.pos]} intensity={LIGHTS.fill.intensity} color={LIGHTS.fill.color} />
      <directionalLight position={[...LIGHTS.key.pos]} intensity={LIGHTS.key.intensity} color={LIGHTS.key.color} />
      <PlayerController />
      <EnemySystem />
      <WorldRenderer />
      <RemotePlayers />
      <CharacterStage />
      <CyberGauntlets />
      <Effects rich={rich} />
    </>
  );
}
