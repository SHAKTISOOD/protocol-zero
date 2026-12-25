import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { PerspectiveCamera } from 'three';
import { audio } from '../audio/synthAudio';
import { useGame } from '../store/gameStore';
import { flushPlayerEvents, stepPlayer } from './playerSim';
import { menuCamera, resetMenuCamera } from './stage';
import { bindPointer, requestLock } from './pointer';
import { rt } from './runtime';
import { beginRun, endRun, pushHud, randomSeed } from './session';
import { PHYS } from './types';

const SENS = 0.0021;
const HUD_STEP = 1 / 15;

/** Runs the fixed simulation order: input, player, level streaming, then the camera. */
export function PlayerController() {
  const gl = useThree((s) => s.gl);
  const cam = useRef({ eye: PHYS.eyeStand as number, roll: 0, fov: 75, bob: 0, dip: 0, dipV: 0, hud: 0, dead: 0, count: -1, stepY: 0 });

  useEffect(() => {
    const el = gl.domElement;
    const unbind = bindPointer(el);
    const keys = new Set<string>();
    const inp = () => rt.input;
    const live = () => {
      const s = useGame.getState();
      return s.phase === 'playing' && s.engaged && performance.now() >= rt.startAt;
    };
    const axes = () => {
      const on = (...c: string[]) => (c.some((k) => keys.has(k)) ? 1 : 0);
      inp().fwd = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown');
      inp().side = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
      inp().slide = !!on('KeyC', 'ShiftLeft', 'ShiftRight');
      inp().parryHeld = !!on('KeyQ', 'KeyF');
    };
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const s = useGame.getState();
      if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey && s.phase === 'gameover' && s.role === 'solo') {
        audio.init();
        beginRun(randomSeed(), false);
        requestLock();
        return;
      }
      if (e.code === 'KeyH' && !e.repeat) useGame.setState({ showControls: !s.showControls });
      if (s.phase !== 'playing') return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      // Auto-repeat still counts as held, so W keeps working if it was down while resuming.
      keys.add(e.code);
      axes();
      if (e.repeat || !live()) return;
      if (e.code === 'Space') inp().jumpBuf = PHYS.jumpBuffer;
      if (e.code === 'KeyE') inp().dash = true;
      if (e.code === 'KeyQ' || e.code === 'KeyF') inp().parry = true;
    };
    const up = (e: KeyboardEvent) => { keys.delete(e.code); axes(); };
    const release = () => { keys.clear(); axes(); inp().grapple = false; };
    const move = (e: MouseEvent) => {
      const s = useGame.getState();
      if (s.phase !== 'playing' || !s.engaged || s.touch) return;
      const p = rt.player;
      // Some browsers emit one huge delta when the lock starts; clamp it away.
      const dx = Math.max(-220, Math.min(220, e.movementX));
      const dy = Math.max(-220, Math.min(220, e.movementY));
      p.yaw -= dx * SENS;
      p.pitch = Math.max(-1.45, Math.min(1.45, p.pitch - dy * SENS));
    };
    const mdown = (e: MouseEvent) => {
      if (!live() || useGame.getState().touch) return; // taps also raise synthetic mouse events
      if (e.button === 0) inp().punch = true;
      if (e.button === 2) inp().grapple = true;
    };
    const mup = (e: MouseEvent) => { if (e.button === 2) inp().grapple = false; };
    const menu = (e: Event) => e.preventDefault();
    const unsub = useGame.subscribe((s, prev) => {
      if (prev.engaged && !s.engaged) release();
      if (s.audioOn !== prev.audioOn) audio.setEnabled(s.audioOn);
    });
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', release);
    window.addEventListener('mousemove', move);
    window.addEventListener('mousedown', mdown);
    window.addEventListener('mouseup', mup);
    window.addEventListener('contextmenu', menu);
    return () => {
      unbind();
      unsub();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', release);
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mousedown', mdown);
      window.removeEventListener('mouseup', mup);
      window.removeEventListener('contextmenu', menu);
    };
  }, [gl]);

  useFrame(({ camera, clock }, delta) => {
    const c = cam.current;
    const real = Math.min(delta, 0.05);
    const s = useGame.getState();
    const p = rt.player;
    const now = performance.now();
    const waiting = now < rt.startAt;
    const running = s.phase === 'playing' && (rt.multiplayer || s.engaged) && !waiting;

    if (s.phase === 'playing') {
      const n = waiting ? Math.ceil((rt.startAt - now) / 1000) : 0;
      if (n !== c.count) {
        if (n < 4 && (n > 0 || c.count > 0)) audio.tick(n === 0);
        c.count = n;
        if (s.countdown !== n) useGame.setState({ countdown: n });
      }
    } else c.count = -1;

    // Hit-stop runs on real time: the world nearly freezes, the camera keeps moving.
    if (rt.hitStop > 0) { rt.hitStop -= real; rt.dt = running ? real * 0.04 : 0; } else rt.dt = running ? real : 0;
    const dt = rt.dt;
    if (dt > 0) {
      rt.time += dt;
      const y0 = p.y;
      stepPlayer(p, rt.input, rt.level, dt);
      // Smooth out vault snaps so the view glides up ledges.
      if (p.ev & 1024) c.stepY = Math.min(1.4, c.stepY + Math.max(0, p.y - y0));
      if (p.ev & 4) c.dipV -= Math.min(3.4, 0.6 + p.landSpeed * 0.12);
      if (p.ev & 512) { c.stepY = 0; c.dip = 0; }
      flushPlayerEvents();
      rt.level.update(p.z);
      if (!p.alive) { c.dead = 0; endRun(); }
    }

    if (s.phase === 'menu') {
      menuCamera(camera as PerspectiveCamera, s.menuView, clock.elapsedTime, real);
      c.fov = 75;
      audio.update(0, false, false, false);
      return;
    }
    resetMenuCamera();

    /* camera */
    const speed = running ? Math.hypot(p.vx, p.vz) : 0;
    const k = (r: number) => 1 - Math.exp(-r * real);
    const eye = p.sliding ? PHYS.eyeSlide : p.height < 1.2 ? PHYS.eyeSlide : PHYS.eyeStand;
    c.eye += (eye - c.eye) * k(14);
    c.stepY += (0 - c.stepY) * k(11);
    c.dipV += (-c.dip * 190 - c.dipV * 17) * real;
    c.dip += c.dipV * real;
    const bobbing = (p.grounded && !p.sliding) || p.wallSide !== 0;
    if (dt > 0) c.bob += speed * dt * 0.62;
    const amp = bobbing ? Math.min(1, speed / 12) : 0;
    const strafe = p.grounded ? -rt.input.side * 0.018 * Math.min(1, speed / 8) : 0;
    const roll = p.wallSide * PHYS.wallRoll + (p.sliding ? 0.035 : 0) + strafe;
    c.roll += (roll - c.roll) * k(9);
    rt.shake = Math.max(0, rt.shake - real * 2.2);
    rt.kickX *= Math.exp(-real * 9);
    rt.kickY *= Math.exp(-real * 9);
    rt.aberration = Math.max(0, rt.aberration - real * 2.6);
    const sh = rt.shake * rt.shake;
    const t = clock.elapsedTime;
    const n1 = Math.sin(t * 71) + Math.sin(t * 113 + 1);
    const n2 = Math.sin(t * 83 + 2) + Math.sin(t * 127);

    let drop = 0;
    if (s.phase === 'gameover') { c.dead = Math.min(1, c.dead + real * 1.6); drop = c.dead * 1.1; }
    camera.position.set(
      p.x + Math.cos(p.yaw) * Math.sin(c.bob) * 0.035 * amp,
      p.y + c.eye - c.stepY + c.dip - Math.abs(Math.cos(c.bob)) * 0.05 * amp - drop,
      p.z - Math.sin(p.yaw) * Math.sin(c.bob) * 0.035 * amp,
    );
    camera.rotation.order = 'YXZ';
    camera.rotation.set(
      p.pitch + rt.kickY + n1 * sh * 0.035,
      p.yaw + rt.kickX + n2 * sh * 0.035,
      c.roll + n1 * sh * 0.03 + (s.phase === 'gameover' ? c.dead * 0.28 : 0),
    );
    const full = Math.hypot(p.vx, p.vy * 0.4, p.vz);
    const want = 75 + 21 * Math.max(0, Math.min(1, ((running ? full : 0) - 7) / 19));
    c.fov += (want - c.fov) * k(p.dashTime > 0 ? 16 : 6);
    const pc = camera as PerspectiveCamera;
    if (Math.abs(pc.fov - c.fov) > 0.01) { pc.fov = c.fov; pc.updateProjectionMatrix(); }
    camera.updateMatrixWorld();

    audio.update(Math.min(1, speed / 26), p.wallSide !== 0 && dt > 0, p.sliding && dt > 0, running);
    c.hud += real;
    if (s.phase === 'playing' && c.hud >= HUD_STEP) { c.hud = 0; pushHud(); }
  }, -3);

  return null;
}
