/** Development-only handle for automated play-tests. Never bundled in production builds. */
import { net } from './network/multiplayer';
import { bolts, enemies, stepEnemies } from './game/enemySim';
import { flushPlayerEvents, stepPlayer } from './game/playerSim';
import { rt } from './game/runtime';
import { beginRun, pushHud } from './game/session';
import { useGame } from './store/gameStore';

export function install(advance: (t: number) => void) {
  let clock = 0;
  const api = {
    rt, net, useGame, enemies, bolts, beginRun,
    /** Simulate without drawing. */
    sim(dt: number) {
      rt.dt = dt;
      rt.time += dt;
      stepPlayer(rt.player, rt.input, rt.level, dt);
      flushPlayerEvents();
      stepEnemies(dt);
      rt.level.update(rt.player.z);
      pushHud();
    },
    /** Run one full frame, drawing included. */
    frame(dt: number) { clock += dt; advance(clock); },
  };
  (window as unknown as { __pz: typeof api }).__pz = api;
}
