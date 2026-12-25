import { Component, useEffect, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Volume2, VolumeX } from 'lucide-react';
import * as THREE from 'three';
import { audio } from './audio/synthAudio';
import { HUD } from './components/HUD';
import { GameScene } from './game/GameScene';
import { useGame } from './store/gameStore';

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash" role="alert">
        <h1>PROTOCOL ZERO could not start</h1>
        <p>The 3D view failed to load. Turn on hardware acceleration in your browser settings, then reload.</p>
        <pre>{this.state.error.message}</pre>
        <button type="button" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}

/** Dev-only: `?manual` stops the render loop so automated tests can step frames themselves. */
const MANUAL = import.meta.env.DEV && new URLSearchParams(window.location.search).has('manual');

export default function App() {
  const audioOn = useGame((s) => s.audioOn);
  const toggleAudio = useGame((s) => s.toggleAudio);
  // Quality steps: 2 = MSAA + full bloom, 1 = no MSAA, 0 = reduced resolution.
  // Phones start at 1: their small, dense screens hide the missing MSAA and stay cooler.
  const touch = useGame((s) => s.touch);
  const [quality, setQuality] = useState(touch ? 1 : 2);
  const maxDpr = Math.min(window.devicePixelRatio, 1.5);
  const dpr = touch ? Math.min(maxDpr, [0.85, 1.25, 1.5][quality]) : [0.7, Math.min(1, maxDpr), maxDpr][quality];

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && !e.repeat && !(e.target instanceof HTMLInputElement)) toggleAudio();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [toggleAudio]);

  return (
    <ErrorBoundary>
      <Canvas
        className="view"
        frameloop={MANUAL ? 'never' : 'always'}
        dpr={dpr}
        gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
        camera={{ fov: 78, near: 0.1, far: 2600 }}
        onCreated={({ gl, advance }) => {
          gl.toneMapping = THREE.NoToneMapping;
          if (import.meta.env.DEV) void import('./debug').then((d) => d.install(advance));
        }}
      >
        {!MANUAL && <PerformanceMonitor flipflops={2} onDecline={() => setQuality((q) => Math.max(0, q - 1))} />}
        <GameScene rich={quality === 2} />
      </Canvas>
      <HUD />
      <button type="button" className="sound" aria-label={audioOn ? 'Mute sound' : 'Turn sound on'} onClick={() => { audio.init(); toggleAudio(); }}>
        {audioOn ? <Volume2 /> : <VolumeX />}
      </button>
    </ErrorBoundary>
  );
}
