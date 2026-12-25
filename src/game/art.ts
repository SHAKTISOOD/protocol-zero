/** Canvas-drawn artwork for holo billboards, nametags and floating text. No image files. */
import * as THREE from 'three';

/** Brand mark, shared by the HUD (SVG) and the in-world banner (canvas). viewBox 0 0 100 88. */
export const LOGO_PATHS = [
  'M2 4H38L31 16H22L56 73L50 84Z',
  'M46 4H98L61 66L54 54L76 16H53L49 23H62L48 47L34 23Z',
];

const FONT = '"Chakra Petch", "Rajdhani", sans-serif';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function toTexture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function logo(g: CanvasRenderingContext2D, x: number, y: number, size: number, fill: string) {
  g.save();
  g.translate(x, y);
  g.scale(size / 100, size / 100);
  g.translate(-50, -44);
  g.fillStyle = fill;
  for (const p of LOGO_PATHS) g.fill(new Path2D(p));
  g.restore();
}

function portrait() {
  const W = 576;
  const H = 800;
  const [c, g] = canvas(W, H);
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0a2a9c');
  bg.addColorStop(0.5, '#2036d8');
  bg.addColorStop(1, '#7a1bb0');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // Data columns behind the figure.
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(((i * 97) % 100) / 100 * 48) * 12;
    const y = ((i * 389) % 800);
    g.fillStyle = `rgba(90,220,255,${0.08 + ((i * 31) % 10) / 45})`;
    g.fillRect(x, y, 8, 4 + ((i * 13) % 34));
  }
  const halo = g.createRadialGradient(330, 330, 40, 330, 330, 380);
  halo.addColorStop(0, 'rgba(120,235,255,.6)');
  halo.addColorStop(1, 'rgba(40,60,255,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, W, H);

  // Shoulders and armoured collar.
  const suit = g.createLinearGradient(0, 560, 0, 800);
  suit.addColorStop(0, '#1a2470');
  suit.addColorStop(1, '#0a0d38');
  g.fillStyle = suit;
  g.beginPath();
  g.moveTo(20, 800); g.bezierCurveTo(60, 690, 160, 655, 235, 625);
  g.lineTo(395, 625); g.bezierCurveTo(470, 660, 545, 700, 576, 780); g.lineTo(576, 800); g.closePath(); g.fill();

  // Hair, back layer: a sharp bob.
  const hair = g.createLinearGradient(120, 120, 460, 600);
  hair.addColorStop(0, '#1b1f86');
  hair.addColorStop(0.55, '#0d0f4a');
  hair.addColorStop(1, '#4b1690');
  g.fillStyle = hair;
  g.beginPath();
  g.moveTo(300, 92); g.bezierCurveTo(150, 92, 100, 220, 108, 360);
  g.bezierCurveTo(112, 470, 100, 540, 70, 600); g.lineTo(250, 612); g.lineTo(300, 500);
  g.lineTo(420, 250); g.bezierCurveTo(430, 140, 380, 92, 300, 92); g.fill();

  // Neck.
  g.fillStyle = '#7a8fe6';
  g.beginPath(); g.moveTo(236, 470); g.lineTo(230, 640); g.quadraticCurveTo(310, 700, 385, 632); g.lineTo(362, 520); g.closePath(); g.fill();
  g.fillStyle = 'rgba(20,20,110,.55)';
  g.beginPath(); g.moveTo(236, 500); g.lineTo(362, 560); g.lineTo(368, 590); g.quadraticCurveTo(300, 610, 233, 570); g.closePath(); g.fill();

  // Face in three-quarter profile, looking right.
  const skin = g.createLinearGradient(200, 200, 450, 520);
  skin.addColorStop(0, '#7f9af0');
  skin.addColorStop(0.6, '#cfe4ff');
  skin.addColorStop(1, '#ffc4ef');
  g.fillStyle = skin;
  g.beginPath();
  g.moveTo(212, 260); g.bezierCurveTo(240, 170, 400, 160, 424, 250);
  g.bezierCurveTo(430, 285, 424, 300, 430, 320); g.lineTo(456, 384); g.quadraticCurveTo(458, 398, 436, 401);
  g.quadraticCurveTo(434, 412, 442, 420); g.quadraticCurveTo(446, 430, 436, 436); g.quadraticCurveTo(444, 446, 436, 456);
  g.quadraticCurveTo(428, 462, 430, 474); g.quadraticCurveTo(430, 510, 396, 518);
  g.bezierCurveTo(340, 528, 262, 500, 236, 440); g.closePath(); g.fill();
  g.fillStyle = 'rgba(60,50,190,.32)';
  g.beginPath(); g.moveTo(212, 270); g.bezierCurveTo(262, 330, 268, 420, 330, 512); g.bezierCurveTo(270, 500, 240, 470, 232, 430); g.closePath(); g.fill();

  // Lips and nose shade.
  g.fillStyle = '#ff3f9f';
  g.beginPath(); g.moveTo(388, 432); g.quadraticCurveTo(416, 414, 441, 421); g.quadraticCurveTo(446, 430, 436, 436); g.quadraticCurveTo(442, 448, 434, 453); g.quadraticCurveTo(408, 456, 388, 432); g.fill();
  g.strokeStyle = 'rgba(60,40,170,.6)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(424, 392); g.quadraticCurveTo(412, 388, 414, 376); g.stroke();

  // Wraparound cyber visor.
  g.save();
  g.shadowColor = '#00f0ff'; g.shadowBlur = 34;
  const vis = g.createLinearGradient(230, 0, 450, 0);
  vis.addColorStop(0, '#0060ff'); vis.addColorStop(0.55, '#00f0ff'); vis.addColorStop(1, '#ff4fd0');
  g.fillStyle = vis;
  g.beginPath(); g.moveTo(222, 292); g.lineTo(436, 276); g.lineTo(447, 322); g.lineTo(404, 346); g.lineTo(290, 340); g.lineTo(226, 324); g.closePath(); g.fill();
  g.restore();
  g.fillStyle = 'rgba(255,255,255,.85)';
  g.beginPath(); g.moveTo(300, 296); g.lineTo(424, 287); g.lineTo(426, 294); g.lineTo(304, 304); g.fill();
  g.fillStyle = 'rgba(8,14,70,.5)';
  for (let i = 0; i < 9; i++) g.fillRect(250 + i * 18, 312, 10, 5 + (i % 3) * 5);

  // Fringe and side lock over the visor.
  g.fillStyle = hair;
  g.beginPath();
  g.moveTo(190, 190); g.bezierCurveTo(250, 86, 424, 92, 436, 240);
  g.bezierCurveTo(424, 262, 412, 266, 402, 264); g.bezierCurveTo(398, 240, 388, 226, 372, 218);
  g.bezierCurveTo(374, 244, 364, 264, 344, 274); g.bezierCurveTo(342, 248, 332, 232, 318, 226);
  g.bezierCurveTo(318, 258, 300, 280, 272, 292); g.bezierCurveTo(258, 360, 266, 430, 262, 480);
  g.bezierCurveTo(256, 530, 240, 566, 214, 600); g.lineTo(150, 560); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(90,210,255,.75)'; g.lineWidth = 4;
  for (const [a, b, d] of [[232, 150, 540], [214, 170, 500], [254, 132, 420]] as const) {
    g.beginPath(); g.moveTo(a + 40, b); g.bezierCurveTo(a - 50, b + 90, a - 40, b + 240, a - 20, d); g.stroke();
  }
  // Ear module and collar lights.
  g.fillStyle = '#ff2f9a'; g.shadowColor = '#ff007f'; g.shadowBlur = 24;
  g.beginPath(); g.arc(246, 372, 15, 0, 7); g.fill();
  g.fillRect(150, 690, 90, 8); g.fillRect(380, 690, 90, 8);
  g.shadowBlur = 0;
  // Edge light.
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(430, 322); g.lineTo(456, 384); g.stroke();
  return toTexture(c);
}

function banner() {
  const [c, g] = canvas(576, 800);
  const bg = g.createLinearGradient(0, 0, 0, 800);
  bg.addColorStop(0, '#141a30');
  bg.addColorStop(1, '#0a0d1a');
  g.fillStyle = bg;
  g.fillRect(0, 0, 576, 800);
  logo(g, 288, 300, 300, '#eaf4ff');
  g.fillStyle = '#eaf4ff';
  g.textAlign = 'center';
  g.font = `700 82px ${FONT}`;
  g.fillText('PROTOCOL', 288, 560);
  g.fillText('ZERO', 288, 646);
  g.fillStyle = '#ff007f';
  g.fillRect(188, 690, 200, 8);
  return toTexture(c);
}

function ad(title: string, sub: string, a: string, b: string, kind: number) {
  const [c, g] = canvas(576, 800);
  const bg = g.createLinearGradient(0, 0, 576, 800);
  bg.addColorStop(0, a);
  bg.addColorStop(1, b);
  g.fillStyle = bg;
  g.fillRect(0, 0, 576, 800);
  g.strokeStyle = 'rgba(255,255,255,.85)';
  g.lineWidth = 10;
  if (kind === 0) {
    for (let i = 0; i < 6; i++) { g.globalAlpha = 1 - i * 0.14; g.beginPath(); g.arc(288, 300, 40 + i * 38, i * 0.7, i * 0.7 + 4.6); g.stroke(); }
  } else {
    for (let i = 0; i < 9; i++) { g.globalAlpha = 0.25 + i * 0.08; g.beginPath(); g.moveTo(90, 500 - i * 45); g.lineTo(288, 400 - i * 45); g.lineTo(486, 500 - i * 45); g.stroke(); }
  }
  g.globalAlpha = 1;
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.font = `italic 700 104px ${FONT}`;
  g.fillText(title, 288, 648, 520);
  g.font = `600 36px ${FONT}`;
  g.fillText(sub, 288, 706, 520);
  return toTexture(c);
}

export const makeBillboards = () => [
  portrait(),
  banner(),
  ad('VOLT', 'CHARGE YOUR RUN', '#0077c8', '#06184a', 0),
  ad('SKYLINE', 'NEVER TOUCH GROUND', '#c4005f', '#2a0840', 1),
];

export function makeNametag(name: string, color: string) {
  const [c, g] = canvas(512, 112);
  g.font = `700 60px ${FONT}`;
  const w = Math.min(490, g.measureText(name).width + 70);
  const x = (512 - w) / 2;
  g.fillStyle = 'rgba(6,8,16,.78)';
  g.beginPath(); g.moveTo(x + 18, 8); g.lineTo(x + w, 8); g.lineTo(x + w - 18, 104); g.lineTo(x, 104); g.closePath(); g.fill();
  g.strokeStyle = color; g.lineWidth = 5; g.stroke();
  g.fillStyle = '#fff';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name, 256, 60, 430);
  return toTexture(c);
}

/** Redrawable sprite label used by the floating score pool. */
export class TextSprite {
  private g: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  readonly sprite: THREE.Sprite;
  constructor() {
    const [c, g] = canvas(320, 96);
    this.g = g;
    this.tex = toTexture(c);
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    this.sprite.visible = false;
    this.sprite.renderOrder = 20;
  }
  draw(text: string, color: string) {
    const g = this.g;
    g.clearRect(0, 0, 320, 96);
    g.font = `italic 700 66px ${FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 10; g.strokeStyle = 'rgba(6,7,13,.85)';
    g.strokeText(text, 160, 50, 300);
    g.fillStyle = color;
    g.fillText(text, 160, 50, 300);
    this.tex.needsUpdate = true;
  }
}
