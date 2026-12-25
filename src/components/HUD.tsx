import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, Crown, HandFist, Link2, Plus, Shield, Trophy, Users, Zap } from 'lucide-react';
import { audio } from '../audio/synthAudio';
import { LOGO_PATHS } from '../game/art';
import { CHARACTER_IDS, CHARACTERS, ENEMY_SHEET, type CharacterId } from '../game/characters';
import { plateRef } from '../game/stage';
import { requestLock } from '../game/pointer';
import { beginRun, randomSeed, toMenu } from '../game/session';
import { IN_APP, inviteLink, MAX_PLAYERS, net, normalizeCode, roomFromUrl } from '../network/multiplayer';
import { RunnerIcon } from './icons';
import { PauseButton, RotatePrompt, TouchControls } from './TouchControls';
import { useGame, type RosterEntry } from '../store/gameStore';

const fmt = (n: number) => n.toLocaleString('en-US');
const far = (m: number) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`);

/* ---------- shared pieces ---------- */

const Logo = () => (
  <svg viewBox="0 0 100 88" className="logo" aria-hidden="true">{LOGO_PATHS.map((d) => <path key={d} d={d} />)}</svg>
);

const MouseIcon = ({ side }: { side: 'l' | 'r' }) => (
  <svg viewBox="0 0 22 28" className="mouse" role="img" aria-label={side === 'l' ? 'Left mouse button' : 'Right mouse button'}>
    <path className="on" d={side === 'l' ? 'M10.2 2.4C5.6 2.6 2.6 5.8 2.6 10v2h7.6z' : 'M11.8 2.4c4.6.2 7.6 3.4 7.6 7.6v2h-7.6z'} />
    <rect x="1.8" y="1.6" width="18.4" height="24.8" rx="9.2" /><path d="M11 1.6V13M1.8 13h18.4" />
  </svg>
);

function Button({ children, tone = 'cyan', onClick, disabled }: { children: ReactNode; tone?: 'cyan' | 'magenta' | 'ghost'; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className={`btn ${tone}`} disabled={disabled} onClick={() => { audio.init(); audio.ui(); onClick(); }}>
      <span>{children}</span>
    </button>
  );
}

const playSolo = () => { beginRun(randomSeed(), false); requestLock(); };
const startRace = () => { net.startMatch(); requestLock(); };

/* ---------- always-on panels ---------- */

function Brand() {
  const level = useGame((s) => s.level);
  const sector = useGame((s) => s.sector);
  return (
    <header className="brand cut">
      <div className="brand-mark"><Logo /></div>
      <div>
        <h1>PROTOCOL <em>ZERO</em></h1>
        <p>LV. {level}<i />SECTOR {sector}</p>
      </div>
    </header>
  );
}

const KEYS: [ReactNode[], string][] = [
  [['W', 'A', 'S', 'D'], 'Move / Sprint'],
  [['Space'], 'Jump / Double Jump'],
  [['C', 'Shift'], 'Slide'],
  [['E'], 'Dash'],
  [[<MouseIcon key="m" side="r" />], 'Grapple (hold RMB)'],
  [[<MouseIcon key="m" side="l" />], 'Melee (LMB)'],
  [['Q', 'F'], 'Parry / Block'],
  [['R'], 'Restart'],
  [['ESC'], 'Menu'],
];

function Controls() {
  const show = useGame((s) => s.showControls);
  if (!show) return null;
  return (
    <aside className="controls cut">
      <h2>CONTROLS</h2>
      <dl>
        {KEYS.map(([keys, label]) => (
          <div key={label}>
            <dt>{keys.map((k, i) => (typeof k === 'string' ? <kbd key={k}>{k}</kbd> : <span key={i}>{k}</span>))}</dt>
            <dd>{label}</dd>
          </div>
        ))}
      </dl>
      <small>H hides this panel, M mutes</small>
    </aside>
  );
}

function Stats() {
  const score = useGame((s) => s.score);
  const distance = useGame((s) => s.distance);
  const high = useGame((s) => s.highScore);
  return (
    <section className="stats cut" aria-label="Score">
      <div><h3>SCORE</h3><b>{fmt(score)}</b></div>
      <div><h3>DISTANCE</h3><b>{far(distance)}</b></div>
      <div className="hs"><Trophy /><span><h3>HIGH SCORE</h3><b>{fmt(high)}</b></span></div>
    </section>
  );
}

function Leaderboard() {
  const roster = useGame((s) => s.roster);
  return (
    <section className="board cut" aria-label="Live leaderboard">
      <h3><Users />LIVE</h3>
      <ol>
        {roster.map((p, i) => (
          <li key={p.id} className={`${p.self ? 'self' : ''} ${p.alive ? '' : 'out'}`}>
            <span className="pos">{i + 1}</span>
            <i style={{ background: p.color }} />
            <span className="who">{p.name}</span>
            <span className="d">{p.distance} m</span>
            <span className="c">{p.alive ? `x${p.combo}` : 'OUT'}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Combo() {
  const combo = useGame((s) => s.combo);
  const time = useGame((s) => s.comboTime);
  const feed = useGame((s) => s.feed);
  return (
    <section className="combo" aria-label="Combo">
      {combo > 1 && (
        <div className="combo-hit" key={combo}>
          <svg className="shards" viewBox="0 0 260 150" aria-hidden="true">
            <path d="M0 146 150 74 128 96z" /><path d="M28 50 74 32 50 62z" /><path d="M66 12 92 4 78 24z" />
            <path d="M88 60 142 34 104 74z" /><path d="M206 18 258 0 226 40z" /><path d="M222 108 246 96 238 118z" />
          </svg>
          <div className="combo-num">
            <svg className="ring" viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="45" /><circle cx="50" cy="50" r="45" pathLength={100} strokeDasharray={`${time * 100} 100`} />
            </svg>
            <strong>x{combo}</strong>
          </div>
          <span>COMBO</span>
        </div>
      )}
      {feed.length > 0 && <ul className="feed">{feed.map((f) => <li key={f.id}><b>+{fmt(f.points)}</b>{f.label}</li>)}</ul>}
    </section>
  );
}

function Vitals() {
  const health = useGame((s) => s.health);
  const energy = useGame((s) => s.energy);
  return (
    <section className="vitals">
      <div className="hp"><Plus strokeWidth={6} /><div><p><b>{health}</b> / 100</p><span className="bar"><i style={{ transform: `scaleX(${health / 100})` }} /></span></div></div>
      <div className="en"><Zap /><div><p><b>{energy}</b> / 100</p><span className="bar"><i style={{ transform: `scaleX(${energy / 100})` }} /></span></div></div>
    </section>
  );
}

function Speedo() {
  const speed = useGame((s) => s.speed);
  const lit = Math.min(5, Math.floor(speed / 17));
  const arrows = (flip: boolean) => (
    <div className={`arrows ${flip ? 'flip' : ''}`}>{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < lit ? 'on' : ''} />)}</div>
  );
  return (
    <section className="speedo" aria-label="Speed">
      {arrows(true)}
      <div className="speed cut"><b>{speed}</b><span>KM/H</span></div>
      {arrows(false)}
    </section>
  );
}

function Abilities() {
  const energy = useGame((s) => s.energy);
  const items = [
    { icon: <RunnerIcon />, name: 'Dash', key: 'E', ready: energy >= 30 },
    { icon: <Shield />, name: 'Parry', key: 'Q', ready: true },
    { icon: <HandFist />, name: 'Punch', key: 'LMB', ready: true },
    { icon: <Link2 />, name: 'Grapple', key: 'RMB', ready: energy > 15 },
  ];
  return (
    <section className="abilities">
      {items.map((a) => (
        <div key={a.name} className={a.ready ? '' : 'off'}><span className="hex">{a.icon}</span>{a.name}<small>[{a.key}]</small></div>
      ))}
    </section>
  );
}

/** Crosshair and full-screen flashes. Animations restart by remounting on each tick counter change. */
function Feedback() {
  const speed = useGame((s) => s.speed);
  const hit = useGame((s) => s.hitTick);
  const parry = useGame((s) => s.parryTick);
  const damage = useGame((s) => s.damageTick);
  const dash = useGame((s) => s.dashTick);
  const health = useGame((s) => s.health);
  return (
    <>
      {health <= 35 && <div className="vig low" />}
      {damage > 0 && <div key={`d${damage}`} className="vig dmg" />}
      {dash > 0 && <div key={`s${dash}`} className="vig dash" />}
      {parry > 0 && <div key={`p${parry}`} className="vig parry" />}
      <div className="cross" style={{ '--gap': `${7 + Math.min(16, speed * 0.13)}px` } as React.CSSProperties}>
        <i /><i /><i /><i /><b />
        {hit + parry > 0 && <span key={`${hit}-${parry}`} />}
      </div>
    </>
  );
}

function Toasts() {
  const toasts = useGame((s) => s.toasts);
  return <div className="toasts" role="status">{toasts.map((t) => <p key={t.id} className={t.tone}>{t.text}</p>)}</div>;
}

function Countdown() {
  const n = useGame((s) => s.countdown);
  const [go, setGo] = useState(false);
  const prev = useRef(0);
  useEffect(() => {
    const was = prev.current;
    prev.current = n;
    if (n > 0) { setGo(false); return; }
    if (was > 0) {
      setGo(true);
      const t = setTimeout(() => setGo(false), 700);
      return () => clearTimeout(t);
    }
  }, [n]);
  if (n > 0) return <div className="count" key={n}>{n > 3 ? 'READY' : n}</div>;
  return go ? <div className="count go">GO</div> : null;
}

/* ---------- characters ---------- */

const accent = (id: CharacterId) => ({ '--a': CHARACTERS[id].color }) as React.CSSProperties;
const openCharacters = () => useGame.setState({ menuView: 'characters' });

const Wordmark = () => (
  <div className="wordmark">
    <Logo />
    <div><span>PROTOCOL</span><em>ZERO</em></div>
    <p>PARKOUR <i /> COMBAT <i /> SURVIVE</p>
  </div>
);

/** The chosen character's plate on the home and lobby screens, with quick switching. */
function HeroPlate() {
  const id = useGame((s) => s.character);
  const step = (d: number) => {
    audio.init();
    audio.ui();
    const i = CHARACTER_IDS.indexOf(id);
    net.pickCharacter(CHARACTER_IDS[(i + d + CHARACTER_IDS.length) % CHARACTER_IDS.length]);
  };
  return (
    <div className="hero" ref={plateRef('hero')} style={accent(id)}>
      <div className="hero-row">
        <button type="button" aria-label="Previous character" onClick={() => step(-1)}><ChevronLeft /></button>
        <div className="plate on" aria-live="polite"><b>{CHARACTERS[id].name}</b><span>{CHARACTERS[id].role}</span></div>
        <button type="button" aria-label="Next character" onClick={() => step(1)}><ChevronRight /></button>
      </div>
      <button type="button" className="all" onClick={() => { audio.init(); audio.ui(); openCharacters(); }}>ALL CHARACTERS</button>
    </div>
  );
}

function CharacterScreen() {
  const picked = useGame((s) => s.character);
  const art = useGame((s) => s.enemyArt);
  const inRoom = useGame((s) => s.netStatus === 'lobby');
  const back = () => useGame.setState({ menuView: 'home' });
  return (
    <div className="roster">
      <Wordmark />
      <h2 className="roster-title">CHARACTERS</h2>
      {CHARACTER_IDS.map((id) => (
        <button
          key={id} type="button" ref={plateRef(id)} style={accent(id)} aria-pressed={id === picked}
          className={`plate pick ${id === picked ? 'on' : ''} ${id === 'runner' ? 'lead' : ''}`}
          onClick={() => { audio.init(); audio.ui(); net.pickCharacter(id); }}
        >
          <b>{CHARACTERS[id].name}</b><span>{CHARACTERS[id].role}</span>
        </button>
      ))}
      <aside className="foes" aria-label="Enemies">
        <h3>ENEMIES</h3>
        {ENEMY_SHEET.map((e) => (
          <figure key={e.type}>{art[e.type] && <img src={art[e.type]} alt="" />}<figcaption>{e.name}</figcaption></figure>
        ))}
      </aside>
      <footer>
        <Button tone="ghost" onClick={back}>BACK</Button>
        <Button tone="magenta" onClick={inRoom ? back : playSolo}>{inRoom ? 'CONFIRM' : 'PLAY SOLO'}</Button>
      </footer>
    </div>
  );
}

/* ---------- overlays ---------- */

function NameField({ onCommit }: { onCommit?: () => void }) {
  const name = useGame((s) => s.playerName);
  const setName = useGame((s) => s.setName);
  return (
    <label className="field">
      <span>RUNNER NAME</span>
      <input
        value={name} maxLength={12} spellCheck={false} autoComplete="off"
        onChange={(e) => setName(e.target.value)} onBlur={onCommit}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      />
    </label>
  );
}

function CopyInvite({ code }: { code: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');
  const touch = useGame((s) => s.touch);
  const box = useRef<HTMLInputElement>(null);
  const link = inviteLink(code);
  const copy = async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(link); ok = true; } catch {
      box.current?.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
    }
    setState(ok ? 'ok' : 'fail');
    setTimeout(() => setState('idle'), 1800);
  };
  return (
    <div className="invite">
      <input ref={box} readOnly value={link} aria-label={IN_APP ? 'Room code' : 'Invite link'} onFocus={(e) => e.currentTarget.select()} />
      <Button onClick={copy}>
        {state === 'ok' ? <><Check />COPIED!</> : state === 'fail' ? (touch ? 'HOLD THE TEXT TO COPY' : 'PRESS CTRL+C') : <><Copy />{IN_APP ? 'COPY ROOM CODE' : 'COPY INVITE LINK'}</>}
      </Button>
    </div>
  );
}

function Lobby() {
  const { role, netStatus, roomCode, roster, matchRunning } = useGame();
  if (netStatus === 'connecting') {
    return (
      <div className="panel cut lobby">
        <h2>{role === 'host' ? 'OPENING ROOM' : 'CONNECTING'}</h2>
        <p className="code dim">{roomCode}</p>
        <div className="scan" />
        <Button tone="ghost" onClick={() => net.leave()}>CANCEL</Button>
      </div>
    );
  }
  return (
    <div className="panel cut lobby">
      <h2>{role === 'host' ? 'YOUR ROOM' : 'ROOM JOINED'}</h2>
      <p className="code">{roomCode}</p>
      {role === 'host' && <CopyInvite code={roomCode} />}
      <h3 className="sub">RUNNERS {roster.length}/{MAX_PLAYERS}</h3>
      <ul className="players">
        {roster.map((p) => (
          <li key={p.id}><i style={{ background: p.color, boxShadow: `0 0 10px ${p.color}` }} />{p.name}<small>{CHARACTERS[p.char].role.replace('The ', '').toUpperCase()}{p.self && ', YOU'}</small>{p.host && <Crown aria-label="Host" />}</li>
        ))}
      </ul>
      <NameField onCommit={() => net.rename()} />
      {role === 'host'
        ? <Button tone="magenta" onClick={startRace}>{roster.length > 1 ? 'START RACE' : 'START RACE ALONE'}</Button>
        : <p className="wait">{matchRunning ? 'A race is running. You join the next one.' : 'Waiting for the host to start the race.'}</p>}
      <Button tone="ghost" onClick={() => net.leave()}>LEAVE ROOM</Button>
    </div>
  );
}

function Menu() {
  const netStatus = useGame((s) => s.netStatus);
  const netError = useGame((s) => s.netError);
  const [invited] = useState(roomFromUrl);
  const [code, setCode] = useState(invited);
  const [joining, setJoining] = useState(invited !== '');
  if (netStatus === 'connecting' || netStatus === 'lobby') return <div className="overlay menu"><Lobby /><HeroPlate /></div>;
  const submit = () => net.join(code);
  return (
    <div className="overlay menu">
      <Wordmark />
      <div className="panel cut">
        <NameField />
        {netError && <p className="err" role="alert">{netError}</p>}
        {joining ? (
          <form onSubmit={(e) => { e.preventDefault(); audio.init(); submit(); }}>
            <label className="field">
              <span>ROOM CODE OR LINK</span>
              <input value={code} placeholder="PZ-4K9A" spellCheck={false} autoComplete="off" autoFocus onChange={(e) => setCode(normalizeCode(e.target.value) || e.target.value.toUpperCase())} />
            </label>
            <Button onClick={submit}>JOIN</Button>
            <Button tone="ghost" onClick={() => { setJoining(false); useGame.setState({ netError: '', netStatus: 'idle' }); }}>BACK</Button>
          </form>
        ) : (
          <>
            <Button tone="magenta" onClick={playSolo}>PLAY SOLO</Button>
            <Button onClick={() => net.host()}>HOST MULTIPLAYER</Button>
            <Button onClick={() => setJoining(true)}>JOIN WITH CODE</Button>
          </>
        )}
      </div>
      <HeroPlate />
    </div>
  );
}

function Resume() {
  const role = useGame((s) => s.role);
  const mp = role !== 'solo';
  const verb = useGame((s) => (s.touch ? 'TAP' : 'CLICK'));
  const go = () => { audio.init(); requestLock(); };
  return (
    <div className="overlay resume" onClick={go}>
      <div>
        <h2>{mp ? `${verb} TO TAKE CONTROL` : `${verb} TO RESUME`}</h2>
        <p>{mp ? 'The race keeps running while you are away.' : 'Paused. Your run is safe.'}</p>
        <div onClick={(e) => e.stopPropagation()}>
          <Button tone="ghost" onClick={() => (mp ? net.leave() : toMenu())}>{mp ? 'LEAVE RACE' : 'MAIN MENU'}</Button>
        </div>
      </div>
    </div>
  );
}

function Standings({ roster }: { roster: RosterEntry[] }) {
  const running = roster.filter((p) => p.alive).length;
  return (
    <div className="standings">
      <h3 className="sub">{running ? `STANDINGS, ${running} STILL RUNNING` : 'FINAL STANDINGS'}</h3>
      <table>
        <thead><tr><th>#</th><th>RUNNER</th><th>DISTANCE</th><th>SCORE</th><th>STATUS</th></tr></thead>
        <tbody>
          {roster.map((p, i) => (
            <tr key={p.id} className={p.self ? 'self' : ''}>
              <td>{i + 1}</td><td><i style={{ background: p.color }} />{p.name}</td><td>{p.distance} m</td><td>{fmt(p.score)}</td>
              <td className={p.alive ? 'live' : 'dead'}>{p.alive ? `RUNNING x${p.combo}` : 'ELIMINATED'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GameOver() {
  const { score, maxCombo, distance, highScore, newBest, role, roster, touch } = useGame();
  return (
    <div className="overlay over">
      <div className="panel cut wide">
        <h2 className="dead-title">RUN TERMINATED</h2>
        {newBest && <p className="best">NEW HIGH SCORE</p>}
        <dl className="results">
          <div><dt>SCORE</dt><dd>{fmt(score)}</dd></div>
          <div><dt>MAX COMBO</dt><dd>x{maxCombo}</dd></div>
          <div><dt>DISTANCE</dt><dd>{fmt(distance)} m</dd></div>
          <div><dt>HIGH SCORE</dt><dd>{fmt(highScore)}</dd></div>
        </dl>
        {roster.length > 0 && <Standings roster={roster} />}
        <div className="row">
          {role === 'solo' && <Button tone="magenta" onClick={playSolo}>{touch ? 'RESTART' : 'RESTART [R]'}</Button>}
          {role === 'host' && <Button tone="magenta" onClick={startRace}>REMATCH</Button>}
          {role === 'guest' && <p className="wait">Waiting for the host to call a rematch.</p>}
          <Button tone="ghost" onClick={() => net.leave()}>{role === 'solo' ? 'MAIN MENU' : 'LEAVE ROOM'}</Button>
        </div>
      </div>
    </div>
  );
}

/* ---------- root ---------- */

export function HUD() {
  const phase = useGame((s) => s.phase);
  const lineup = useGame((s) => s.phase === 'menu' && s.menuView === 'characters');
  const engaged = useGame((s) => s.engaged);
  const multiplayer = useGame((s) => s.role !== 'solo');
  const touch = useGame((s) => s.touch);
  // Opening an invite link connects straight to the host.
  useEffect(() => {
    const code = roomFromUrl();
    if (code) net.join(code);
  }, []);
  return (
    <div className={`hud ${phase} ${lineup ? 'lineup' : ''} ${touch ? 'touch' : ''}`}>
      {!lineup && <><Brand />{!touch && <Controls />}<Stats /></>}
      {phase === 'playing' && (
        <>
          <Feedback />
          <div className="right">
            {multiplayer && <Leaderboard />}
            <Combo />
          </div>
          <Vitals />
          <Speedo />
          {!touch && <Abilities />}
          {touch && engaged && <><TouchControls /><PauseButton /></>}
          <Countdown />
          {!engaged && <Resume />}
        </>
      )}
      {phase === 'menu' && (lineup ? <CharacterScreen /> : <Menu />)}
      {phase === 'gameover' && <GameOver />}
      {touch && (phase === 'playing' || lineup) && <RotatePrompt />}
      <Toasts />
    </div>
  );
}
