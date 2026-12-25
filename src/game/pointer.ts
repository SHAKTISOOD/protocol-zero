/** Pointer-lock handling shared by the HUD buttons and the controller. */
import { useGame } from '../store/gameStore';

let target: HTMLElement | null = null;
let everLocked = false;
/** Set where the browser refuses pointer lock outright (some embedded frames): look with a free cursor. */
let fallback = false;

const engage = (on: boolean) => { if (useGame.getState().engaged !== on) useGame.setState({ engaged: on }); };

const upright = () => matchMedia('(orientation: portrait)').matches;

/** Phones: go full screen and landscape where the browser allows it (iPhone Safari does not). */
async function goLandscape() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> } | undefined)?.lock?.('landscape');
  } catch { /* unsupported: the rotate prompt covers it */ }
}

export function requestLock() {
  if (useGame.getState().touch) {
    void goLandscape();
    // Upright phones wait on the rotate prompt; turning to landscape starts the run.
    engage(!upright());
    return;
  }
  if (!target) return;
  if (fallback || !target.requestPointerLock) { fallback = true; engage(true); return; }
  try {
    const r = target.requestPointerLock() as unknown as Promise<void> | undefined;
    // Browsers briefly refuse a re-lock right after ESC. The resume overlay stays up, so clicking again works.
    r?.catch?.(() => onError());
  } catch { onError(); }
}

function onError() {
  if (everLocked) return;
  fallback = true;
  if (useGame.getState().phase === 'playing') engage(true);
}

export function bindPointer(el: HTMLElement) {
  target = el;
  const change = () => {
    const locked = document.pointerLockElement === el;
    if (locked) everLocked = true;
    if (locked && useGame.getState().phase !== 'playing') { document.exitPointerLock(); return; }
    engage(locked);
  };
  const esc = (e: KeyboardEvent) => { if (fallback && e.code === 'Escape') engage(false); };
  // The last thing used decides the control scheme, so touch laptops and tablets with keyboards both work.
  const kind = (e: PointerEvent) => {
    const touch = e.pointerType === 'touch';
    if (e.pointerType !== 'pen' && useGame.getState().touch !== touch) useGame.setState({ touch });
  };
  const turned = () => {
    const s = useGame.getState();
    if (s.touch && s.phase === 'playing') engage(!upright());
  };
  const portrait = matchMedia('(orientation: portrait)');
  const hidden = () => { if (document.hidden && useGame.getState().touch) engage(false); };
  window.addEventListener('pointerdown', kind, true);
  portrait.addEventListener('change', turned);
  document.addEventListener('visibilitychange', hidden);
  document.addEventListener('pointerlockchange', change);
  document.addEventListener('pointerlockerror', onError);
  window.addEventListener('keydown', esc);
  return () => {
    window.removeEventListener('pointerdown', kind, true);
    portrait.removeEventListener('change', turned);
    document.removeEventListener('visibilitychange', hidden);
    document.removeEventListener('pointerlockchange', change);
    document.removeEventListener('pointerlockerror', onError);
    window.removeEventListener('keydown', esc);
    target = null;
  };
}
