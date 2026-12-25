/** The playable roster. Every character moves and hits identically, so races stay fair. */
export const CHARACTER_IDS = ['shadow', 'zenith', 'runner', 'vex', 'nexus'] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

export interface CharacterInfo {
  id: CharacterId; name: string; role: string;
  /** Nameplate and UI accent. */
  color: string;
  /** First-person arm finish. */
  arms: { shell: string; dark: string; edge: string; a: string; b: string; bulk: number; ceramic?: boolean };
}

export const CHARACTERS: Record<CharacterId, CharacterInfo> = {
  shadow: { id: 'shadow', name: 'SHADOW', role: 'The Assassin', color: '#b026ff', arms: { shell: '#1f1b2e', dark: '#0c0a13', edge: '#443a5e', a: '#8a1aff', b: '#b026ff', bulk: 0.96 } },
  zenith: { id: 'zenith', name: 'ZENITH', role: 'The Hacker', color: '#ff00d4', arms: { shell: '#1d1a26', dark: '#0b0a10', edge: '#4a4258', a: '#ff00d4', b: '#ff00a8', bulk: 0.86 } },
  runner: { id: 'runner', name: 'THE PROTAGONIST', role: 'The Runner', color: '#00e5ff', arms: { shell: '#1f2433', dark: '#0d1018', edge: '#465069', a: '#00e5ff', b: '#ff00a8', bulk: 1 } },
  vex: { id: 'vex', name: 'VEX', role: 'The Guardian', color: '#ff9900', arms: { shell: '#23232b', dark: '#101014', edge: '#4a4a55', a: '#ff8000', b: '#ff7a00', bulk: 1.2 } },
  nexus: { id: 'nexus', name: 'NEXUS', role: 'The AI Unit', color: '#00e5ff', arms: { shell: '#aab6c4', dark: '#141a26', edge: '#8493a6', a: '#00e5ff', b: '#2fb8ff', bulk: 0.9, ceramic: true } },
};

export const isCharacter = (v: unknown): v is CharacterId => CHARACTER_IDS.includes(v as CharacterId);

export const ENEMY_SHEET = [
  { type: 'drone', name: 'Security Drone' },
  { type: 'bot', name: 'Combat Bot' },
  { type: 'titan', name: 'Titan Bot' },
  { type: 'hunter', name: 'Elite Hunter' },
] as const;
