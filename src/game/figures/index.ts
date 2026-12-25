/** Builds each figure once, on first use. */
import type { CharacterId } from '../characters';
import { combatBot, eliteHunter, securityDrone, titanBot, vex, type DroneAsset } from './heavy';
import { nexus, runner, shadow, zenith } from './playable';
import { setDetail, type FigureAsset } from './sculpt';

export type FighterType = 'bot' | 'titan' | 'hunter';
export type FigureId = CharacterId | FighterType;

const BUILD: Record<FigureId, () => FigureAsset> = { runner, shadow, zenith, vex, nexus, bot: combatBot, titan: titanBot, hunter: eliteHunter };
/** World scale over the 1.85 m sculpting height. */
export const SCALE: Record<FigureId, number> = { runner: 1, shadow: 1, zenith: 0.96, vex: 1.03, nexus: 0.99, bot: 1.06, titan: 1.5, hunter: 1.08 };

const cache = new Map<string, FigureAsset>();
/** `race` builds playable characters with roughly a third of the triangles, for rivals seen at running distance. */
export function figure(id: FigureId, race = false): FigureAsset {
  const key = race ? `${id}/race` : id;
  let a = cache.get(key);
  if (!a) {
    if (race) setDetail(0.52);
    a = BUILD[id]();
    setDetail(1);
    cache.set(key, a);
  }
  return a;
}
let droneAsset: DroneAsset | null = null;
export const drone = () => (droneAsset ??= securityDrone());
