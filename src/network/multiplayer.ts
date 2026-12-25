/**
 * Zero-backend multiplayer. The host's browser is the hub: guests hold one WebRTC data channel to the
 * host, which relays state to everyone else. PeerJS's public broker is only used to introduce peers.
 */
import Peer, { type DataConnection, type PeerOptions } from 'peerjs';
import { audio } from '../audio/synthAudio';
import { cleanName, useGame, type RosterEntry } from '../store/gameStore';
import { remoteKill } from '../game/enemySim';
import { energyBurst } from '../game/fx';
import { beginRun, randomSeed, runScore, toMenu } from '../game/session';
import { hurtPlayer } from '../game/playerSim';
import { moveState, rt } from '../game/runtime';
import { isCharacter, type CharacterId } from '../game/characters';
import type { MoveState } from '../game/types';

export const MAX_PLAYERS = 8;
export const PLAYER_COLORS = ['#00f0ff', '#ff007f', '#ffb800', '#7dff5a', '#a66bff', '#ff6a3d', '#4d8dff', '#f4f7ff'];
const TICK_MS = 50; // 20 Hz
const COUNTDOWN_MS = 4000;
/** Only for players who vanish without closing (crash, lost network). A closed tab is noticed at once. */
const SILENCE_MS = 20000;
const JOIN_TIMEOUT_MS = 15000;
const ID_PREFIX = 'protocol-zero-';
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O or 1/I

export interface PlayerPacket {
  id: string; name: string; color: string;
  pos: [number, number, number];
  rot: [number, number];
  state: MoveState;
  combo: number; score: number; alive: boolean;
}
interface LobbyPlayer { id: string; name: string; color: string; char: CharacterId; host: boolean }

type Msg =
  | { t: 'hello'; name: string; char: CharacterId }
  | { t: 'name'; name: string }
  | { t: 'char'; char: CharacterId }
  | { t: 'lobby'; you: string; players: LobbyPlayer[]; running: boolean }
  | { t: 'full' }
  | { t: 'start'; worldSeed: number; countdown: number }
  | ({ t: 'state' } & PlayerPacket)
  | { t: 'kill'; enemy: number }
  | { t: 'hit'; from: string; to: string; dx: number; dz: number }
  | { t: 'leave'; id: string }
  | { t: 'ping' };

export const SNAPSHOTS = 24;
/** Everything the renderer needs about one rival. Snapshots sit in a preallocated ring buffer. */
export interface RemotePlayer {
  id: string; name: string; color: string; char: CharacterId; host: boolean;
  time: Float64Array; data: Float32Array; // x y z yaw pitch
  head: number; count: number;
  state: MoveState; combo: number; score: number; alive: boolean; distance: number;
  /** Interpolated render position, written by RemotePlayers.tsx. */
  rx: number; ry: number; rz: number; visible: boolean;
}

const STATES: readonly MoveState[] = ['run', 'slide', 'wallrun', 'dash', 'punch'];
/** Finite and within world bounds. Not for seeds, which use the full 32-bit range. */
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e7;
const rec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Accepts "PZ-4K9A", "pz4k9a", "4K9A" or a whole invite link. Returns '' if it is not a code. */
export function normalizeCode(raw: string): string {
  let s = raw.trim();
  const m = /[?&]room=([^&#\s]+)/i.exec(s);
  if (m) s = m[1];
  s = s.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length === 6 && s.startsWith('PZ')) s = s.slice(2);
  return /^[A-Z0-9]{4}$/.test(s) ? `PZ-${s}` : '';
}

export const roomFromUrl = () => normalizeCode(new URLSearchParams(window.location.search).get('room') ?? '');
/** Inside the Android app there is no public web address to link to, so players share the room code instead. */
export const IN_APP = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() === true;
export const inviteLink = (code: string) => IN_APP ? code : `${window.location.origin}${window.location.pathname}?room=${code}`;

function makeCode() {
  const b = crypto.getRandomValues(new Uint8Array(4));
  return `PZ-${Array.from(b, (n) => ALPHABET[n % 32]).join('')}`;
}

/** Optional self-hosted broker, e.g. VITE_PEER_HOST=localhost VITE_PEER_PORT=9000. */
function peerOptions(): PeerOptions {
  const { VITE_PEER_HOST: host, VITE_PEER_PORT: port, VITE_PEER_PATH: path } = import.meta.env;
  if (!host) return { debug: 0 };
  return { debug: 0, host, port: Number(port) || 9000, path: path || '/', secure: window.location.protocol === 'https:' };
}

class Multiplayer {
  /** Rivals by id. Read by the renderer every frame. */
  readonly remotes = new Map<string, RemotePlayer>();
  selfId = '';
  selfColor = PLAYER_COLORS[0];

  private peer: Peer | null = null;
  /** Host: one per guest. Guest: just the host. */
  private conns = new Map<string, DataConnection>();
  private lastSeen = new Map<string, number>();
  private lobby: LobbyPlayer[] = [];
  private loop = 0;
  private joinTimer = 0;
  private lastTick = 0;
  private nextBeat = 0;
  private nextRoster = 0;
  /** Invalidates callbacks from an earlier session. */
  private session = 0;

  constructor() {
    if (typeof window !== 'undefined') window.addEventListener('pagehide', () => this.teardown());
  }

  get role() { return useGame.getState().role; }

  /* ---------- opening and closing ---------- */

  host(attempt = 0) {
    this.teardown();
    const session = this.session;
    const code = makeCode();
    useGame.setState({ role: 'host', netStatus: 'connecting', netError: '', roomCode: code, matchRunning: false });
    const peer = new Peer(ID_PREFIX + code, peerOptions());
    this.peer = peer;
    peer.on('open', (id) => {
      if (session !== this.session || this.lobby.length) return;
      this.selfId = id;
      this.selfColor = PLAYER_COLORS[0];
      this.lobby = [{ id, name: this.myName(), color: this.selfColor, char: useGame.getState().character, host: true }];
      useGame.setState({ netStatus: 'lobby' });
      this.startLoop();
      this.publishRoster();
    });
    peer.on('connection', (conn) => { if (session === this.session) this.accept(conn); });
    peer.on('disconnected', () => { if (session === this.session && !peer.destroyed) peer.reconnect(); });
    peer.on('error', (err) => {
      if (session !== this.session) return;
      if (err.type === 'unavailable-id' && attempt < 4) { this.host(attempt + 1); return; }
      // Existing WebRTC links survive a broker outage, so only fail while still opening.
      if (useGame.getState().netStatus === 'connecting') this.fail(this.explain(err.type));
    });
  }

  join(rawCode: string) {
    const code = normalizeCode(rawCode);
    if (!code) {
      useGame.setState({ netStatus: 'error', netError: 'That code does not look right. It should be like PZ-4K9A.' });
      return;
    }
    this.teardown();
    const session = this.session;
    useGame.setState({ role: 'guest', netStatus: 'connecting', netError: '', roomCode: code, matchRunning: false });
    const peer = new Peer(peerOptions());
    this.peer = peer;
    this.joinTimer = window.setTimeout(() => {
      if (session === this.session) this.fail('Could not reach the host. Check that their room is still open; strict firewalls can also block direct connections.');
    }, JOIN_TIMEOUT_MS);
    peer.on('open', (id) => {
      if (session !== this.session || this.conns.size) return;
      this.selfId = id;
      const conn = peer.connect(ID_PREFIX + code, { reliable: true, serialization: 'json' });
      this.conns.set(conn.peer, conn);
      conn.on('open', () => {
        if (session !== this.session) return;
        this.lastSeen.set(conn.peer, performance.now());
        this.sendTo(conn, { t: 'hello', name: this.myName(), char: useGame.getState().character });
        this.startLoop();
      });
      conn.on('data', (d) => { if (session === this.session) this.onGuestMessage(conn, d); });
      conn.on('close', () => { if (session === this.session) this.hostLost(); });
    });
    peer.on('error', (err) => {
      if (session === this.session && useGame.getState().netStatus === 'connecting') this.fail(this.explain(err.type));
    });
  }

  /** Applies a name edited in the lobby. */
  rename() {
    const me = this.lobby.find((p) => p.id === this.selfId);
    if (!me) return;
    if (this.role === 'guest') { this.sendAll({ t: 'name', name: this.myName() }); return; }
    me.name = '';
    me.name = this.uniqueName(this.myName());
    this.sendLobby();
  }

  /** Sends a new character pick to the room. */
  pickCharacter(char: CharacterId) {
    useGame.getState().setCharacter(char);
    const me = this.lobby.find((p) => p.id === this.selfId);
    if (!me) return;
    me.char = char;
    if (this.role === 'guest') { this.sendAll({ t: 'char', char }); this.publishRoster(); } else this.sendLobby();
  }

  /** Leave the room and return to the start menu. */
  leave() {
    this.teardown();
    useGame.setState({ role: 'solo', netStatus: 'idle', netError: '', roomCode: '', matchRunning: false, roster: [] });
    toMenu();
  }

  private fail(message: string) {
    this.teardown();
    useGame.setState({ role: 'solo', netStatus: 'error', netError: message, roster: [] });
  }

  private explain(type: string) {
    if (type === 'peer-unavailable') return 'No open room with that code. Ask the host for a fresh link.';
    if (type === 'browser-incompatible') return 'This browser does not support WebRTC, which multiplayer needs.';
    return 'Could not reach the matchmaking server. Check your connection and try again.';
  }

  private teardown() {
    this.session++;
    window.clearInterval(this.loop);
    window.clearTimeout(this.joinTimer);
    this.loop = 0;
    const peer = this.peer;
    this.peer = null;
    for (const c of this.conns.values()) c.close();
    this.conns.clear();
    this.lastSeen.clear();
    this.remotes.clear();
    this.lobby = [];
    rt.onKill = null;
    rt.onPunch = null;
    peer?.destroy();
  }

  private myName() { return cleanName(useGame.getState().playerName) || 'RUNNER'; }

  /* ---------- host side ---------- */

  private accept(conn: DataConnection) {
    const session = this.session;
    conn.on('data', (d) => { if (session === this.session) this.onHostMessage(conn, d); });
    const gone = () => { if (session === this.session) this.dropGuest(conn.peer); };
    conn.on('close', gone);
    conn.on('error', gone);
  }

  private onHostMessage(conn: DataConnection, raw: unknown) {
    if (!rec(raw)) return;
    const m = raw as Msg;
    const id = conn.peer; // Identity comes from the connection, never from the message.
    this.lastSeen.set(id, performance.now());
    if (m.t === 'hello') {
      if (this.conns.has(id)) return;
      if (this.lobby.length >= MAX_PLAYERS) {
        this.sendTo(conn, { t: 'full' });
        window.setTimeout(() => conn.close(), 400);
        return;
      }
      const color = PLAYER_COLORS.find((c) => !this.lobby.some((p) => p.color === c)) ?? PLAYER_COLORS[7];
      const name = this.uniqueName(cleanName(String(m.name)) || 'RUNNER');
      this.conns.set(id, conn);
      const char = isCharacter(m.char) ? m.char : 'runner';
      this.lobby.push({ id, name, color, char, host: false });
      this.addRemote({ id, name, color, char, host: false });
      useGame.getState().toast(`${name} JOINED`);
      audio.ui();
      this.sendLobby();
      return;
    }
    if (!this.conns.has(id)) return;
    const me = this.lobby.find((p) => p.id === id);
    if (!me) return;
    if (m.t === 'name') {
      me.name = '';
      me.name = this.uniqueName(cleanName(String(m.name)) || 'RUNNER');
      const r = this.remotes.get(id);
      if (r) r.name = me.name;
      this.sendLobby();
    } else if (m.t === 'char') {
      if (!isCharacter(m.char)) return;
      me.char = m.char;
      const r = this.remotes.get(id);
      if (r) r.char = m.char;
      this.sendLobby();
    } else if (m.t === 'state') {
      const s = this.applyState({ ...m, id, name: me.name, color: me.color });
      if (s) this.broadcast({ t: 'state', ...s }, id);
    } else if (m.t === 'kill' && num(m.enemy)) {
      remoteKill(m.enemy);
      this.broadcast({ t: 'kill', enemy: m.enemy }, id);
    } else if (m.t === 'hit' && num(m.dx) && num(m.dz)) {
      const hit: Msg = { t: 'hit', from: id, to: String(m.to), dx: m.dx, dz: m.dz };
      if (hit.to === this.selfId) this.takeHit(hit.dx, hit.dz, me.name);
      else { const c = this.conns.get(hit.to); if (c) this.sendTo(c, hit); }
    }
  }

  private uniqueName(base: string) {
    let name = base.toUpperCase();
    for (let n = 2; this.lobby.some((p) => p.name === name); n++) name = `${base.toUpperCase().slice(0, 10)}-${n}`;
    return name;
  }

  private sendLobby() {
    const running = useGame.getState().netStatus === 'match';
    for (const [id, c] of this.conns) this.sendTo(c, { t: 'lobby', you: id, players: this.lobby, running });
    this.publishRoster();
  }

  private dropGuest(id: string) {
    const conn = this.conns.get(id);
    if (!conn) return;
    this.conns.delete(id);
    this.lastSeen.delete(id);
    this.lobby = this.lobby.filter((p) => p.id !== id);
    conn.close();
    this.broadcast({ t: 'leave', id });
    this.removeRemote(id);
    this.publishRoster();
  }

  /** Host only: roll a seed and send it to everyone. Also used for rematches. */
  startMatch() {
    if (this.role !== 'host' || !this.peer) return;
    const worldSeed = randomSeed();
    this.broadcast({ t: 'start', worldSeed, countdown: COUNTDOWN_MS });
    this.beginMatch(worldSeed, COUNTDOWN_MS);
  }

  /* ---------- guest side ---------- */

  private onGuestMessage(conn: DataConnection, raw: unknown) {
    if (!rec(raw)) return;
    const m = raw as Msg;
    this.lastSeen.set(conn.peer, performance.now());
    switch (m.t) {
      case 'full':
        this.fail(`That room is full (${MAX_PLAYERS} players).`);
        break;
      case 'lobby': {
        if (!Array.isArray(m.players)) return;
        window.clearTimeout(this.joinTimer);
        const list = m.players.filter((p) => rec(p) && typeof p.id === 'string').slice(0, MAX_PLAYERS).map((p) => ({
          id: p.id,
          name: cleanName(String(p.name)) || 'RUNNER',
          color: PLAYER_COLORS.includes(p.color) ? p.color : PLAYER_COLORS[7],
          char: isCharacter(p.char) ? p.char : 'runner' as const,
          host: p.host === true,
        }));
        const known = this.lobby.length > 0;
        for (const p of list) {
          if (p.id === this.selfId) { this.selfColor = p.color; continue; }
          const old = this.remotes.get(p.id);
          if (old) { old.name = p.name; old.char = p.char; }
          else {
            this.addRemote(p);
            if (known) useGame.getState().toast(`${p.name} JOINED`);
          }
        }
        this.lobby = list;
        if (useGame.getState().netStatus !== 'match') useGame.setState({ netStatus: 'lobby', matchRunning: m.running === true });
        this.publishRoster();
        break;
      }
      case 'start':
        if (Number.isInteger(m.worldSeed) && num(m.countdown)) this.beginMatch(m.worldSeed, Math.min(10000, Math.max(0, m.countdown)));
        break;
      case 'state':
        if (m.id !== this.selfId) this.applyState(m);
        break;
      case 'kill':
        if (num(m.enemy)) remoteKill(m.enemy);
        break;
      case 'hit':
        if (m.to === this.selfId && num(m.dx) && num(m.dz)) this.takeHit(m.dx, m.dz, this.remotes.get(m.from)?.name ?? 'RIVAL');
        break;
      case 'leave':
        this.lobby = this.lobby.filter((p) => p.id !== m.id);
        this.removeRemote(m.id);
        this.publishRoster();
        break;
    }
  }

  private hostLost() {
    const s = useGame.getState();
    if (s.netStatus === 'connecting') { this.fail('The host closed the room.'); return; }
    const hostName = this.lobby.find((p) => p.host)?.name ?? 'HOST';
    this.teardown();
    s.toast(`PLAYER ${hostName} DISCONNECTED`, 'magenta');
    if (s.phase === 'playing') {
      // Do not cut a live run short: let them finish it alone.
      s.toast('ROOM CLOSED. FINISHING SOLO');
      rt.multiplayer = false;
      useGame.setState({ role: 'solo', netStatus: 'idle', roster: [], roomCode: '' });
    } else {
      useGame.setState({ role: 'solo', netStatus: 'error', netError: 'The host left, so the room is closed.', roster: s.phase === 'gameover' ? s.roster : [] });
    }
  }

  /* ---------- shared ---------- */

  private beginMatch(seed: number, countdown: number) {
    for (const r of this.remotes.values()) {
      r.count = r.head = 0;
      r.alive = true;
      r.combo = 1;
      r.score = r.distance = 0;
      r.visible = false;
    }
    rt.onKill = (enemy) => this.sendAll({ t: 'kill', enemy });
    rt.onPunch = (x, y, z, dx, dz, range) => this.punchRival(x, y, z, dx, dz, range);
    useGame.setState({ netStatus: 'match', matchRunning: true });
    beginRun(seed, true, countdown);
    this.publishRoster();
  }

  private startLoop() {
    window.clearInterval(this.loop);
    this.lastTick = performance.now();
    this.nextBeat = this.nextRoster = 0;
    this.loop = window.setInterval(() => this.onTick(), TICK_MS);
  }

  /** Everything here is timed by the clock, not by tick count: hidden tabs only tick about once a second. */
  private onTick() {
    const now = performance.now();
    const stalled = now - this.lastTick > 2000;
    this.lastTick = now;
    const s = useGame.getState();
    if (s.netStatus === 'match') {
      const p = rt.player;
      this.sendAll({
        t: 'state', id: this.selfId, name: this.nameOf(this.selfId), color: this.selfColor,
        pos: [r3(p.x), r3(p.y), r3(p.z)], rot: [r3(p.yaw), r3(p.pitch)],
        state: moveState(), combo: rt.combo, score: runScore(), alive: p.alive,
      });
      if (now >= this.nextRoster) { this.nextRoster = now + 240; this.publishRoster(); }
    }
    if (now < this.nextBeat) return;
    this.nextBeat = now + 900;
    if (s.netStatus !== 'match') this.sendAll({ t: 'ping' });
    // If this tab itself was frozen, nobody else went quiet: their messages are still queued.
    if (stalled) { for (const id of this.lastSeen.keys()) this.lastSeen.set(id, now); return; }
    for (const [id, seen] of this.lastSeen) {
      if (now - seen < SILENCE_MS) continue;
      if (this.role === 'host') this.dropGuest(id); else { this.hostLost(); return; }
    }
  }

  private nameOf(id: string) { return this.lobby.find((p) => p.id === id)?.name ?? this.myName(); }

  private addRemote(p: LobbyPlayer) {
    this.remotes.set(p.id, {
      ...p, time: new Float64Array(SNAPSHOTS), data: new Float32Array(SNAPSHOTS * 5), head: 0, count: 0,
      state: 'run', combo: 1, score: 0, alive: true, distance: 0, rx: 0, ry: 0, rz: 0, visible: false,
    });
  }

  private removeRemote(id: string) {
    const r = this.remotes.get(id);
    if (!r) return;
    this.remotes.delete(id);
    useGame.getState().toast(`PLAYER ${r.name} DISCONNECTED`, 'magenta');
  }

  /** Validates a packet and files it in the player's snapshot ring. */
  private applyState(m: PlayerPacket): PlayerPacket | null {
    const r = this.remotes.get(m.id);
    if (!r || !Array.isArray(m.pos) || !Array.isArray(m.rot) || !m.pos.every(num) || !m.rot.every(num)) return null;
    if (m.pos.length !== 3 || m.rot.length !== 2 || !num(m.combo) || !num(m.score) || !STATES.includes(m.state)) return null;
    if (useGame.getState().netStatus === 'match') {
      r.head = (r.head + 1) % SNAPSHOTS;
      r.count = Math.min(SNAPSHOTS, r.count + 1);
      r.time[r.head] = performance.now();
      const o = r.head * 5;
      r.data[o] = m.pos[0]; r.data[o + 1] = m.pos[1]; r.data[o + 2] = m.pos[2];
      r.data[o + 3] = m.rot[0]; r.data[o + 4] = m.rot[1];
      r.state = m.state;
      r.combo = Math.max(1, Math.min(8, Math.floor(m.combo)));
      r.score = Math.max(0, Math.floor(m.score));
      r.alive = m.alive === true;
      r.distance = Math.max(r.distance, Math.floor(-m.pos[2]));
    }
    return {
      id: m.id, name: r.name, color: r.color, pos: m.pos, rot: m.rot,
      state: m.state, combo: m.combo, score: m.score, alive: m.alive === true,
    };
  }

  private punchRival(x: number, y: number, z: number, dx: number, dz: number, range: number): boolean {
    for (const r of this.remotes.values()) {
      if (!r.visible || !r.alive) continue;
      const tx = r.rx - x;
      const tz = r.rz - z;
      const d = Math.hypot(tx, tz);
      if (d > range || Math.abs(r.ry + 1.2 - y) > 2.2) continue;
      const l = Math.hypot(dx, dz) || 1;
      if (d > 0.8 && (tx * dx + tz * dz) / (d * l) < 0.5) continue;
      energyBurst(r.rx, r.ry + 1.2, r.rz, 1.8, 3, 0.6, 1.4, 0.25);
      const hit: Msg = { t: 'hit', from: this.selfId, to: r.id, dx: r3(dx / l), dz: r3(dz / l) };
      if (this.role === 'host') { const c = this.conns.get(r.id); if (c) this.sendTo(c, hit); } else this.sendAll(hit);
      return true;
    }
    return false;
  }

  /** A rival's punch: a shove and a scratch, fully cancelled by a timed parry. */
  private takeHit(dx: number, dz: number, from: string) {
    const p = rt.player;
    if (!p.alive || useGame.getState().phase !== 'playing' || performance.now() < rt.startAt) return;
    if (p.parryTime > 0) {
      audio.parry();
      useGame.setState((s) => ({ parryTick: s.parryTick + 1 }));
      return;
    }
    const k = p.blocking ? 4 : 9;
    if (!hurtPlayer(p.blocking ? 2 : 6)) return;
    const l = Math.hypot(dx, dz) || 1;
    p.vx += (dx / l) * k;
    p.vz += (dz / l) * k;
    p.vy = Math.max(p.vy, 3);
    audio.hit(1);
    useGame.getState().toast(`${from} HIT YOU`, 'magenta');
  }

  private publishRoster() {
    const s = useGame.getState();
    const roster: RosterEntry[] = this.lobby.map((p) => {
      const base = { id: p.id, name: p.name, color: p.color, char: p.char, host: p.host };
      const r = this.remotes.get(p.id);
      if (!r) return { ...base, self: true, distance: Math.floor(rt.player.distance), combo: rt.combo, score: runScore(), alive: rt.player.alive };
      return { ...base, self: false, distance: r.distance, combo: r.combo, score: r.score, alive: r.alive };
    });
    if (s.netStatus === 'match') roster.sort((a, b) => b.distance - a.distance || b.score - a.score);
    useGame.setState({ roster });
  }

  private sendTo(c: DataConnection, m: Msg) { if (c.open) void c.send(m); }
  private sendAll(m: Msg) { for (const c of this.conns.values()) this.sendTo(c, m); }
  private broadcast(m: Msg, except?: string) { for (const [id, c] of this.conns) if (id !== except) this.sendTo(c, m); }
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;

export const net = new Multiplayer();
