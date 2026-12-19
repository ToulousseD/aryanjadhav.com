/**
 * The two mascots, drawn the same way everywhere they appear:
 * - the bird: a small orange bird with a deeper orange wing and tail, a cream belly and a
 *   yellow beak;
 * - the orange: a round orange creature with a leaf sprout, big eyes and little feet.
 * Both use the page's ink colour for outlines (or one passed in, e.g. light ink in the footer).
 */

export type Eyes = 'open' | 'closed' | 'happy' | 'angry';

export type BirdPose = {
  face: number; // 1 = facing right, -1 = left
  squash?: number;
  breathe?: number;
  flap?: number | null; // wing phase while flying; null = perched, wings folded
  eyes?: Eyes;
  blush?: number; // 0..1
  ink: string;
};

export type OrangePose = {
  face: number;
  squash?: number;
  breathe?: number;
  eyes?: Eyes;
  mouth?: 'smile' | 'small' | 'o' | 'grit';
  blush?: number;
  look?: [number, number]; // pupil offset, px
  walk?: number; // walking phase: lifts the feet in turn
  leaf?: number; // leaf wiggle, radians
  ink: string;
};

export const BIRD = { body: '#ff7a1a', dark: '#d9480f', belly: '#ffe3a3', beak: '#ffd23f' };
export const ORANGE = { body: '#ff4f2b', leaf: '#8fd14f', cheek: 'rgba(255,170,190,' };

/** The page's ink (--dark) as a CSS colour, resolved to rgb so canvas can use it. */
export function readInk(token = '--dark'): string {
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.fillStyle = '#0c1e35';
  probe.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(token).trim() || '#0c1e35';
  probe.fillRect(0, 0, 1, 1);
  const d = probe.getImageData(0, 0, 1, 1).data;
  return `rgb(${d[0]},${d[1]},${d[2]})`;
}

function eyeShape(
  c: CanvasRenderingContext2D,
  ex: number,
  ey: number,
  r: number,
  eyes: Eyes,
  pupil: [number, number],
) {
  if (eyes === 'closed') {
    c.beginPath();
    c.moveTo(ex - r * 0.8, ey);
    c.quadraticCurveTo(ex, ey + r * 0.8, ex + r * 0.8, ey);
    c.stroke();
    return;
  }
  if (eyes === 'happy') {
    c.beginPath();
    c.moveTo(ex - r * 0.8, ey + r * 0.4);
    c.quadraticCurveTo(ex, ey - r, ex + r * 0.8, ey + r * 0.4);
    c.stroke();
    return;
  }
  c.fillStyle = '#fff';
  c.beginPath();
  c.ellipse(ex, ey, r, r * 1.1, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = '#0c1e35';
  c.beginPath();
  c.arc(ex + pupil[0], ey + pupil[1], r * 0.5, 0, Math.PI * 2);
  c.fill();
}

/** Bird with its feet at (x, y). */
export function drawBird(c: CanvasRenderingContext2D, x: number, y: number, p: BirdPose, scale = 1) {
  const squash = p.squash ?? 0;
  const breathe = p.breathe ?? 0;
  const perched = p.flap == null;
  const eyes = p.eyes ?? 'open';
  c.save();
  c.translate(x, y);
  c.scale(p.face * scale * (1 + squash + breathe), scale * (1 - squash - breathe));
  c.lineWidth = 2.2;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = p.ink;

  if (perched) {
    for (const f of [-5, 5]) {
      c.beginPath();
      c.moveTo(f, -6);
      c.lineTo(f, 0);
      c.moveTo(f - 3, 0);
      c.lineTo(f + 3, 0);
      c.stroke();
    }
  } else {
    c.beginPath();
    c.moveTo(-4, -6);
    c.lineTo(-7, -2);
    c.moveTo(4, -6);
    c.lineTo(1, -2);
    c.stroke();
  }

  const by = -22;
  // tail
  c.fillStyle = BIRD.dark;
  c.beginPath();
  c.moveTo(-14, by + 2);
  c.lineTo(-29, by - 6);
  c.lineTo(-27, by + 4);
  c.lineTo(-30, by + 10);
  c.closePath();
  c.fill();
  c.stroke();
  // body with a cream belly
  c.fillStyle = BIRD.body;
  c.beginPath();
  c.ellipse(0, by, 19, 16, 0, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = BIRD.belly;
  c.beginPath();
  c.ellipse(7, by + 9, 13, 10, -0.25, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.beginPath();
  c.ellipse(0, by, 19, 16, 0, 0, Math.PI * 2);
  c.stroke();
  // crest
  c.beginPath();
  c.moveTo(4, by - 15);
  c.quadraticCurveTo(2, by - 24, 8, by - 26);
  c.moveTo(7, by - 15);
  c.quadraticCurveTo(8, by - 22, 13, by - 22);
  c.stroke();
  // wing
  c.fillStyle = BIRD.dark;
  c.save();
  c.translate(-3, by - 1);
  c.rotate(perched ? 0.15 : -0.9 + Math.sin(p.flap!) * 1.1);
  c.beginPath();
  c.ellipse(-6, 0, 11, 7, -0.2, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.restore();
  // cheek
  c.fillStyle = `rgba(255,140,160,${0.35 + 0.55 * Math.min(1, p.blush ?? 0)})`;
  c.beginPath();
  c.ellipse(9, by + 5, 4.5, 2.8, 0, 0, Math.PI * 2);
  c.fill();
  // beak
  c.fillStyle = BIRD.beak;
  c.beginPath();
  c.moveTo(16, by - 4);
  c.lineTo(26, by);
  c.lineTo(16, by + 3);
  c.closePath();
  c.fill();
  c.stroke();
  // eye (and a cross brow when angry)
  eyeShape(c, 8, by - 5, 5, eyes, [1.5, perched ? 0.5 : -0.5]);
  if (eyes === 'angry') {
    c.beginPath();
    c.moveTo(3, by - 13);
    c.lineTo(13, by - 9);
    c.stroke();
  }
  c.restore();
}

/** The orange, standing on the ground at (x, y). */
export function drawOrange(c: CanvasRenderingContext2D, x: number, y: number, p: OrangePose, scale = 1) {
  const W = 38;
  const H = 30;
  const squash = p.squash ?? 0;
  const breathe = p.breathe ?? 0;
  const eyes = p.eyes ?? 'open';
  const look = p.look ?? [p.face * 2, 0];
  const walk = p.walk ?? 0;
  c.save();
  c.translate(x, y - 5 * scale);
  c.scale(scale * (1 + squash + breathe), scale * (1 - squash - breathe));
  c.translate(0, -H);
  c.lineWidth = 2.5;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = p.ink;

  // feet, lifting in turn while walking
  c.fillStyle = ORANGE.body;
  [-1, 1].forEach((f, i) => {
    const lift = walk ? Math.max(0, Math.sin(walk + i * Math.PI)) * 4 : 0;
    c.beginPath();
    c.ellipse(f * 16, H - 1 - lift, 9, 6, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  });
  // sprout and leaf
  c.beginPath();
  c.moveTo(0, -H + 2);
  c.quadraticCurveTo(2, -H - 10, 0, -H - 16);
  c.stroke();
  c.fillStyle = ORANGE.leaf;
  c.beginPath();
  c.ellipse(7, -H - 17, 8, 4.5, -0.5 + (p.leaf ?? 0), 0, Math.PI * 2);
  c.fill();
  c.stroke();
  // body
  c.fillStyle = ORANGE.body;
  c.beginPath();
  c.ellipse(0, 0, W, H, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  // cheeks
  const blush = p.blush ?? 0;
  if (blush > 0.05) {
    c.fillStyle = `${ORANGE.cheek}${0.8 * Math.min(1, blush)})`;
    for (const f of [-1, 1]) {
      c.beginPath();
      c.ellipse(f * 22, 8, 6, 3.5, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  // eyes
  for (const e of [-1, 1]) {
    const ex = e * 12 + p.face * 3;
    const ey = -4;
    eyeShape(c, ex, ey, 7.8, eyes, eyes === 'angry' ? [e * -1.5 + p.face, 1] : look);
    if (eyes === 'angry') {
      c.beginPath();
      c.moveTo(ex - e * 8, ey - 13);
      c.lineTo(ex + e * 3, ey - 8);
      c.stroke();
    }
  }
  // mouth
  const mx = p.face * 3;
  c.beginPath();
  switch (p.mouth ?? 'small') {
    case 'smile':
      c.moveTo(mx - 6, 9);
      c.quadraticCurveTo(mx, 17, mx + 6, 9);
      break;
    case 'o':
      c.ellipse(mx, 12, 3.5, 4.5, 0, 0, Math.PI * 2);
      break;
    case 'grit':
      c.moveTo(mx - 6, 12);
      c.lineTo(mx - 3, 10);
      c.lineTo(mx, 12);
      c.lineTo(mx + 3, 10);
      c.lineTo(mx + 6, 12);
      break;
    default:
      c.moveTo(mx - 3, 11);
      c.quadraticCurveTo(mx, 13, mx + 3, 11);
  }
  c.stroke();
  c.restore();
}

export function drawHeart(c: CanvasRenderingContext2D, x: number, y: number, alpha: number, s = 5.5) {
  c.fillStyle = `rgba(255,79,43,${alpha})`;
  c.beginPath();
  c.moveTo(x, y + s * 0.9);
  c.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.6, y - s * 1.3, x, y - s * 0.4);
  c.bezierCurveTo(x + s * 0.6, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s * 0.9);
  c.fill();
}

/** Two drifting z's above a sleeper. t is any running clock in seconds. */
export function drawZzz(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  ink: string,
  size = 12,
) {
  c.fillStyle = ink;
  c.font = `700 ${size}px system-ui, sans-serif`;
  const zt = (t * 0.55) % 1;
  c.globalAlpha = 1 - zt;
  c.fillText('z', x + zt * 12, y - zt * 22);
  c.fillText('z', x + 8 + zt * 8, y - 10 - zt * 18);
  c.globalAlpha = 1;
}
