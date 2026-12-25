import { create } from 'zustand';
import { isCharacter, type CharacterId } from '../game/characters';

export type Phase = 'menu' | 'playing' | 'gameover';
export type NetRole = 'solo' | 'host' | 'guest';
export type NetStatus = 'idle' | 'connecting' | 'lobby' | 'match' | 'error';

export interface FeedItem { id: number; points: number; label: string }
export interface Toast { id: number; text: string; tone: 'cyan' | 'magenta' }
export interface RosterEntry {
  id: string; name: string; color: string; char: CharacterId;
  distance: number; combo: number; score: number;
  alive: boolean; self: boolean; host: boolean;
}

const HS_KEY = 'protocol-zero/high-score';
const NAME_KEY = 'protocol-zero/name';
const CHAR_KEY = 'protocol-zero/character';
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

export const cleanName = (s: string) => s.replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 12);

export interface GameState {
  phase: Phase;
  /** True while the mouse is captured and input drives the player. */
  engaged: boolean;
  countdown: number;
  health: number;
  energy: number;
  speed: number;
  combo: number;
  /** 1 to 0, how much of the combo timer is left. */
  comboTime: number;
  maxCombo: number;
  score: number;
  highScore: number;
  newBest: boolean;
  distance: number;
  sector: string;
  level: number;
  /** Counters: each increment triggers one flash in the HUD. */
  hitTick: number;
  damageTick: number;
  parryTick: number;
  dashTick: number;
  feed: FeedItem[];
  toasts: Toast[];
  audioOn: boolean;
  showControls: boolean;
  /** Playing with fingers: shows the on-screen pad and skips mouse capture. */
  touch: boolean;

  character: CharacterId;
  menuView: 'home' | 'characters';
  /** Rendered portraits for the enemies panel, by type. */
  enemyArt: Record<string, string>;
  playerName: string;
  role: NetRole;
  netStatus: NetStatus;
  netError: string;
  roomCode: string;
  /** Host has a race running while this player waits in the lobby. */
  matchRunning: boolean;
  roster: RosterEntry[];

  pushFeed: (points: number, label: string) => void;
  toast: (text: string, tone?: Toast['tone']) => void;
  setName: (n: string) => void;
  setCharacter: (c: CharacterId) => void;
  toggleAudio: () => void;
  commitHighScore: () => void;
}

let uid = 0;

export const useGame = create<GameState>((set, get) => ({
  phase: 'menu',
  engaged: false,
  countdown: 0,
  health: 100,
  energy: 100,
  speed: 0,
  combo: 1,
  comboTime: 0,
  maxCombo: 1,
  score: 0,
  highScore: Number(read(HS_KEY)) || 0,
  newBest: false,
  distance: 0,
  sector: '1-1',
  level: 1,
  hitTick: 0,
  damageTick: 0,
  parryTick: 0,
  dashTick: 0,
  feed: [],
  toasts: [],
  audioOn: true,
  showControls: true,
  touch: typeof matchMedia !== 'undefined' && matchMedia('(hover: none) and (pointer: coarse)').matches,

  character: ((c) => (isCharacter(c) ? c : 'runner'))(read(CHAR_KEY)),
  menuView: 'home',
  enemyArt: {},
  playerName: read(NAME_KEY) || `RUNNER-${Math.floor(10 + Math.random() * 90)}`,
  role: 'solo',
  netStatus: 'idle',
  netError: '',
  roomCode: '',
  matchRunning: false,
  roster: [],

  pushFeed: (points, label) => {
    const item = { id: ++uid, points, label };
    set((s) => ({ feed: [item, ...s.feed].slice(0, 4) }));
    setTimeout(() => set((s) => ({ feed: s.feed.filter((f) => f.id !== item.id) })), 2200);
  },
  toast: (text, tone = 'cyan') => {
    const item = { id: ++uid, text, tone };
    set((s) => ({ toasts: [...s.toasts, item].slice(-4) }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== item.id) })), 3600);
  },
  setName: (n) => {
    const name = cleanName(n).toUpperCase();
    write(NAME_KEY, name);
    set({ playerName: name });
  },
  setCharacter: (character) => { write(CHAR_KEY, character); set({ character }); },
  toggleAudio: () => set((s) => ({ audioOn: !s.audioOn })),
  commitHighScore: () => {
    const { score, highScore } = get();
    if (score > highScore) {
      write(HS_KEY, String(score));
      set({ highScore: score, newBest: true });
    }
  },
}));
