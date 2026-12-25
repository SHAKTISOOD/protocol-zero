import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowDownToLine, ArrowUp, HandFist, Link2, Pause, Shield } from 'lucide-react';
import { rt } from '../game/runtime';
import { PHYS } from '../game/types';
import { useGame } from '../store/gameStore';
import { RunnerIcon } from './icons';

/** Radians of turn per CSS pixel dragged. */
const LOOK = 0.0056;
const DEAD = 0.22;

type Press = (down: boolean) => void;
const i = () => rt.input;
const live = () => performance.now() >= rt.startAt;

const ACTIONS: { id: string; label: string; icon: ReactNode; cost?: number; press: Press }[] = [
  { id: 'jump', label: 'Jump', icon: <ArrowUp />, press: (d) => { if (d) i().jumpBuf = PHYS.jumpBuffer; } },
  { id: 'punch', label: 'Punch', icon: <HandFist />, press: (d) => { if (d) i().punch = true; } },
  { id: 'slide', label: 'Slide', icon: <ArrowDownToLine />, press: (d) => { i().slide = d; } },
  { id: 'dash', label: 'Dash', icon: <RunnerIcon />, cost: 30, press: (d) => { if (d) i().dash = true; } },
  { id: 'parry', label: 'Parry', icon: <Shield />, press: (d) => { if (d) i().parry = true; i().parryHeld = d; } },
  { id: 'grapple', label: 'Grapple', icon: <Link2 />, cost: 16, press: (d) => { i().grapple = d; } },
];

function look(dx: number, dy: number) {
  const p = rt.player;
  p.yaw -= dx * LOOK;
  p.pitch = Math.max(-1.45, Math.min(1.45, p.pitch - dy * LOOK * 0.8));
}

/**
 * Floating stick on the left, drag-to-look on the right, buttons under the right thumb. Handlers write straight
 * to the simulation's input object and move DOM nodes directly, so nothing here re-renders while you play.
 */
export function TouchControls() {
  const root = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const energy = useGame((s) => s.energy);

  useEffect(() => {
    const host = root.current!;
    /** One entry per finger, so any combination of stick, look and buttons can be held at once. */
    const fingers = new Map<number, { kind: 'stick' | 'look' | 'button'; x: number; y: number; act?: (typeof ACTIONS)[number]; el?: Element }>();
    let ox = 0;
    let oy = 0;

    const stick = (x: number, y: number) => {
      const R = base.current!.offsetWidth / 2;
      let dx = x - ox;
      let dy = y - oy;
      const d = Math.hypot(dx, dy);
      if (d > R) {
        // The base trails a finger that runs past the rim, so reversing direction is instant.
        ox += dx * (1 - R / d);
        oy += dy * (1 - R / d);
        dx *= R / d;
        dy *= R / d;
        place();
      }
      knob.current!.style.transform = `translate(${dx}px, ${dy}px)`;
      const m = Math.min(1, d / R);
      if (m < DEAD) { i().fwd = i().side = 0; return; }
      // Full speed from just past the dead zone: momentum matters more than fine throttle.
      const k = Math.min(1, 0.55 + m) / (Math.hypot(dx, dy) || 1);
      i().fwd = -dy * k;
      i().side = dx * k;
    };
    const place = () => {
      const r = zone.current!.getBoundingClientRect();
      base.current!.style.left = `${ox - r.left}px`;
      base.current!.style.top = `${oy - r.top}px`;
    };
    const down = (e: PointerEvent) => {
      e.preventDefault();
      const t = e.target as Element;
      const btn = t.closest('[data-act]');
      if (btn) {
        const act = ACTIONS.find((a) => a.id === btn.getAttribute('data-act'))!;
        fingers.set(e.pointerId, { kind: 'button', x: e.clientX, y: e.clientY, act, el: btn });
        btn.classList.add('down');
        if (live()) act.press(true);
      } else if (zone.current!.contains(t) && ![...fingers.values()].some((f) => f.kind === 'stick')) {
        fingers.set(e.pointerId, { kind: 'stick', x: e.clientX, y: e.clientY });
        ox = e.clientX;
        oy = e.clientY;
        place();
        base.current!.classList.add('down');
        stick(ox, oy);
      } else fingers.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY });
      try { host.setPointerCapture(e.pointerId); } catch { /* finger already lifted */ }
    };
    const move = (e: PointerEvent) => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      if (f.kind === 'stick') stick(e.clientX, e.clientY);
      // Dragging off a button also turns, so you can aim while holding slide or grapple.
      else { look(e.clientX - f.x, e.clientY - f.y); f.x = e.clientX; f.y = e.clientY; }
    };
    const lift = (id: number) => {
      const f = fingers.get(id);
      if (!f) return;
      fingers.delete(id);
      if (f.kind === 'stick') {
        i().fwd = i().side = 0;
        base.current?.classList.remove('down');
        base.current?.removeAttribute('style');
        knob.current?.removeAttribute('style');
      } else if (f.act) { f.act.press(false); f.el?.classList.remove('down'); }
    };
    const up = (e: PointerEvent) => lift(e.pointerId);
    const block = (e: Event) => e.preventDefault();
    host.addEventListener('pointerdown', down);
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerup', up);
    host.addEventListener('pointercancel', up);
    // Keeps iOS from zooming, selecting or scrolling mid-run.
    host.addEventListener('touchstart', block, { passive: false });
    return () => {
      for (const id of [...fingers.keys()]) lift(id);
      host.removeEventListener('pointerdown', down);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerup', up);
      host.removeEventListener('pointercancel', up);
      host.removeEventListener('touchstart', block);
    };
  }, []);

  return (
    <div className="pad" ref={root}>
      <div className="stick-zone" ref={zone}><div className="stick" ref={base}><div ref={knob} /></div></div>
      {ACTIONS.map((a) => (
        <div key={a.id} data-act={a.id} className={`tb ${a.id} ${a.cost && energy < a.cost ? 'off' : ''}`} role="button" aria-label={a.label}>
          <span className="hex">{a.icon}</span><b>{a.label}</b>
        </div>
      ))}
    </div>
  );
}

export function PauseButton() {
  return <button type="button" className="pause" aria-label="Pause" onClick={() => useGame.setState({ engaged: false })}><Pause /></button>;
}

/** Portrait is too narrow to run in; CSS shows this only while the phone is upright. */
export const RotatePrompt = () => (
  <div className="rotate" role="status">
    <svg viewBox="0 0 64 64" aria-hidden="true"><rect x="20" y="8" width="24" height="42" rx="4" /><path d="M6 40a27 27 0 0 0 20 18M26 58l-7 1M26 58l-3-7" /></svg>
    <p>ROTATE YOUR PHONE</p>
  </div>
);
