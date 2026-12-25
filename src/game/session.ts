/** Starts, ends and leaves runs. Used by the HUD, the R key and the network layer. */
import { audio } from '../audio/synthAudio';
import { useGame } from '../store/gameStore';
import { clearEnemies } from './enemySim';
import { clearFx } from './fx';
import { resetRun, rt } from './runtime';
import { CHUNKS_PER_SECTOR } from './levelGenerator';

export const MENU_SEED = 20770;
export const randomSeed = () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0];
};

export function beginRun(seed: number, multiplayer: boolean, countdownMs = 0) {
  resetRun(seed);
  clearEnemies();
  clearFx();
  rt.player.yaw = rt.player.pitch = 0;
  rt.multiplayer = multiplayer;
  rt.startAt = performance.now() + countdownMs;
  useGame.setState({
    phase: 'playing', health: 100, energy: 100, speed: 0, combo: 1, comboTime: 0, maxCombo: 1,
    score: 0, distance: 0, newBest: false, feed: [], sector: '1-1', level: 1,
    countdown: countdownMs > 0 ? Math.ceil(countdownMs / 1000) : 0,
  });
}

export function runScore() {
  return Math.floor(rt.player.distance) * 10 + rt.bonus;
}

export function pushHud() {
  const p = rt.player;
  const idx = rt.level.chunkAt(p.z)?.index;
  const patch: Partial<ReturnType<typeof useGame.getState>> = {
    health: Math.ceil(p.health),
    energy: Math.round(p.energy),
    speed: Math.round(Math.hypot(p.vx, p.vz) * 3.6),
    combo: rt.combo,
    comboTime: Math.max(0, rt.comboTimer / 6),
    maxCombo: rt.comboMax,
    score: runScore(),
    distance: Math.floor(p.distance),
  };
  if (idx !== undefined) {
    const s = Math.floor(idx / CHUNKS_PER_SECTOR);
    patch.level = Math.floor(s / 4) + 1;
    patch.sector = `${patch.level}-${(s % 4) + 1}`;
  }
  useGame.setState(patch);
}

export function endRun() {
  pushHud();
  audio.gameOver();
  useGame.getState().commitHighScore();
  useGame.setState({ phase: 'gameover', speed: 0 });
  if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock();
}

/* The menu shows the opening rooftops, so a level must exist before the first run. */
resetRun(MENU_SEED);

export function toMenu() {
  resetRun(MENU_SEED);
  clearEnemies();
  clearFx();
  rt.multiplayer = false;
  useGame.setState({ phase: 'menu', menuView: 'home', countdown: 0, speed: 0 });
  if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock();
}
