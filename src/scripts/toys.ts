/**
 * Header toys: a small thing to play with in the empty space of each page header.
 * Each page names one toy (PageHeader's `toy` prop). They draw on one canvas behind the text.
 *
 * Kept light on purpose:
 * - only on wide screens with a mouse, and never when the visitor asks for less motion;
 * - the canvas only runs while the header is on screen and the tab is visible;
 * - toys that can settle (falling shapes, paint) stop the loop until the next touch.
 */

export const toyNames = ['shapes', 'ring', 'pet', 'bubbles', 'fireflies', 'paint'] as const;
export type ToyName = (typeof toyNames)[number];

type RGB = [number, number, number];
type Area = { x0: number; x1: number; y0: number; y1: number };
type Pal = { dark: boolean; ink: RGB; pop: RGB; main: RGB; surface: RGB; fills: RGB[] };
type Ptr = { x: number; y: number; vx: number; vy: number; inside: boolean; lastMove: number };
type Ctx = { area: Area; w: number; h: number; pal: Pal; ptr: Ptr; now: number };
interface Toy {
  step(dt: number): void;
  draw(c: CanvasRenderingContext2D): void;
  /** Return true to take the pointer (stops text selection). */
  down?(x: number, y: number): boolean;
  up?(): void;
  cursor?(x: number, y: number): string;
  /** True when nothing is moving, so the loop can rest. */
  idle?(): boolean;
}

const rgb = (c: RGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// ---------------------------------------------------------------- falling shapes: nudge them with the cursor, click to throw
const shapes = (k: Ctx): Toy => {
  type B = {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    a: number;
    va: number;
    kind: number;
    fill: number;
  };
  const list: B[] = [];
  const total = 40;
  const PR = 14; // the cursor acts like a small ball of this radius
  let spawnIn = 0.3;
  const G = 1900;

  const hit = (x: number, y: number) => {
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      if (Math.hypot(x - b.x, y - b.y) < b.r + 6) return b;
    }
    return null;
  };

  return {
    step(dt) {
      const { x0, x1, y0, y1 } = k.area;
      spawnIn -= dt;
      if (list.length < total && spawnIn <= 0) {
        spawnIn = 0.09;
        const r = rand(11, 22);
        const i = list.length;
        list.push({
          x: rand(x0 + r, Math.max(x0 + r + 1, x1 - r)),
          y: y0 - r - 20,
          vx: rand(-80, 80),
          vy: 0,
          r,
          a: rand(0, 6.3),
          va: rand(-2, 2),
          kind: i % 3,
          fill: i % k.pal.fills.length,
        });
      }
      const p = k.ptr;
      for (const b of list) {
        b.vy += G * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // The cursor shoves whatever it moves into
        if (p.inside) {
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          const d = Math.hypot(dx, dy) || 0.01;
          const min = b.r + PR;
          if (d < min) {
            const nx = dx / d;
            const ny = dy / d;
            b.x += nx * (min - d);
            b.y += ny * (min - d);
            const push = Math.max(0, p.vx * nx + p.vy * ny);
            const vn = b.vx * nx + b.vy * ny;
            const want = push * 1.15 + 60;
            if (vn < want) {
              b.vx += nx * (want - vn);
              b.vy += ny * (want - vn);
            }
            b.va += (p.vx * -ny + p.vy * nx) / (b.r * 40);
          }
        }

        if (b.x - b.r < x0) {
          b.x = x0 + b.r;
          b.vx = Math.abs(b.vx) * 0.55;
        }
        if (b.x + b.r > x1) {
          b.x = x1 - b.r;
          b.vx = -Math.abs(b.vx) * 0.55;
        }
        if (b.y + b.r > y1) {
          b.y = y1 - b.r;
          b.vy = -Math.abs(b.vy) * 0.4;
          if (Math.abs(b.vy) < 40) b.vy = 0;
          b.vx *= Math.pow(0.15, dt);
          b.va = b.vx / b.r;
        } else {
          b.va *= Math.pow(0.6, dt);
        }
        if (b.y - b.r < 0 && b.vy < 0) {
          b.y = b.r;
          b.vy = -b.vy * 0.4;
        }
        b.vx = clamp(b.vx, -2600, 2600);
        b.vy = clamp(b.vy, -2600, 2600);
        b.a += b.va * dt;
      }
      // Push overlapping shapes apart (treated as circles), a few passes
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < list.length; i++) {
          for (let j = i + 1; j < list.length; j++) {
            const a = list[i];
            const b = list[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const min = a.r + b.r;
            if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
            const d = Math.hypot(dx, dy) || 0.01;
            if (d >= min) continue;
            const nx = dx / d;
            const ny = dy / d;
            const over = (min - d) / 2;
            a.x -= nx * over;
            a.y -= ny * over;
            b.x += nx * over;
            b.y += ny * over;
            const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
            if (vn < 0) {
              const imp = -0.65 * vn;
              a.vx -= imp * nx;
              a.vy -= imp * ny;
              b.vx += imp * nx;
              b.vy += imp * ny;
            }
          }
        }
      }
    },
    draw(c) {
      c.lineWidth = 2.5;
      c.lineJoin = 'round';
      c.strokeStyle = rgb(k.pal.ink);
      for (const b of list) {
        c.save();
        c.translate(b.x, b.y);
        c.rotate(b.a);
        c.fillStyle = rgb(k.pal.fills[b.fill]);
        c.beginPath();
        if (b.kind === 0) c.arc(0, 0, b.r, 0, Math.PI * 2);
        else if (b.kind === 1) c.roundRect(-b.r * 0.86, -b.r * 0.86, b.r * 1.72, b.r * 1.72, b.r * 0.3);
        else {
          for (let i = 0; i < 3; i++) {
            const t = (i / 3) * Math.PI * 2 - Math.PI / 2;
            c.lineTo(Math.cos(t) * b.r * 1.05, Math.sin(t) * b.r * 1.05);
          }
          c.closePath();
        }
        c.fill();
        c.stroke();
        c.restore();
      }
    },
    // Click a shape to throw it: up and away from where you clicked
    down(x, y) {
      const b = hit(x, y);
      if (!b) return false;
      const dx = b.x - x;
      const side = Math.abs(dx) > 2 ? Math.sign(dx) : Math.random() < 0.5 ? -1 : 1;
      b.vx = side * rand(350, 750);
      b.vy = -rand(1100, 1500);
      b.va = side * rand(6, 12);
      list.splice(list.indexOf(b), 1);
      list.push(b);
      return true;
    },
    cursor(x, y) {
      return hit(x, y) ? 'pointer' : '';
    },
    idle() {
      return list.length === total && list.every((b) => Math.abs(b.vx) < 3 && Math.abs(b.vy) < 3);
    },
  };
};

// ---------------------------------------------------------------- a circle round the cursor that reveals bright colour
// Meant for an inverted (ink-coloured) header: the circle is a window onto a slowly drifting
// band of bright colours, and a fading trail follows it. Click to send out a wave.
const ring = (k: Ctx): Toy => {
  let x = -300;
  let y = -300;
  let vx = 0;
  let vy = 0;
  let shown = 0;
  let t = 0;
  let trailIn = 0;
  const trail: { x: number; y: number; life: number; r: number }[] = [];
  const waves: { x: number; y: number; t: number }[] = [];
  let art: HTMLCanvasElement | null = null;
  let artKey = '';

  // Neon on a dark strip; deeper, saturated versions on a light one so they still pop.
  const LIGHT_STRIP = ['#e0115f', '#f25c05', '#e3a400', '#16a34a', '#0284c7', '#7c3aed', '#e0115f'];
  const DARK_STRIP = ['#ff3d8b', '#ff8a1a', '#ffd400', '#5cff6b', '#22d3ee', '#a78bfa', '#ff3d8b'];

  const paintArt = () => {
    const key = `${Math.round(k.w)}x${Math.round(k.h)}-${k.pal.dark}`;
    if (art && key === artKey) return art;
    const W = Math.max(1, Math.round(k.w));
    const H = Math.max(1, Math.round(k.h));
    art = document.createElement('canvas');
    art.width = W * 2;
    art.height = H;
    const g = art.getContext('2d')!;
    const cols = k.pal.dark ? LIGHT_STRIP : DARK_STRIP;
    const lin = g.createLinearGradient(0, 0, W * 2, H * 0.8);
    for (let rep = 0; rep < 2; rep++)
      cols.forEach((c, i) => lin.addColorStop(Math.min(1, (rep + i / (cols.length - 1)) / 2), c));
    g.fillStyle = lin;
    g.fillRect(0, 0, W * 2, H);
    // a few soft blobs of a contrasting colour, repeated so the drift loops seamlessly
    for (let i = 0; i < 6; i++) {
      const bx = (i / 6) * W + 40;
      const by = H * (0.25 + (0.5 * ((i * 37) % 10)) / 10);
      const c = cols[(i * 3 + 2) % (cols.length - 1)];
      for (const off of [0, W]) {
        const rg = g.createRadialGradient(bx + off, by, 0, bx + off, by, 120);
        rg.addColorStop(0, c);
        rg.addColorStop(1, c + '00');
        g.fillStyle = rg;
        g.fillRect(bx + off - 120, by - 120, 240, 240);
      }
    }
    artKey = key;
    return art;
  };

  const hole = (c: CanvasRenderingContext2D, cx: number, cy: number, r: number, a: number) => {
    if (r < 1 || a <= 0) return;
    const rg = c.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, `rgba(0,0,0,${a})`);
    rg.addColorStop(0.78, `rgba(0,0,0,${a})`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = rg;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fill();
  };

  return {
    step(dt) {
      t += dt;
      const p = k.ptr;
      if (p.inside && x < -200) {
        x = p.x;
        y = p.y;
      }
      const ax = (p.x - x) * 380 - vx * 30;
      const ay = (p.y - y) * 380 - vy * 30;
      vx += ax * dt;
      vy += ay * dt;
      x += vx * dt;
      y += vy * dt;
      shown += ((p.inside ? 1 : 0) - shown) * Math.min(1, dt * 7);
      const speed = Math.hypot(vx, vy);
      trailIn -= dt;
      if (p.inside && speed > 50 && trailIn <= 0) {
        trailIn = 0.02;
        trail.push({ x, y, life: 1, r: clamp(28 + speed / 40, 28, 60) });
      }
      for (const d of trail) d.life -= dt * 1.4;
      while (trail.length && trail[0].life <= 0) trail.shift();
      for (const w of waves) w.t += dt;
      while (waves.length && waves[0].t > 0.9) waves.shift();
    },
    draw(c) {
      // 1. draw the "holes": where they are, the colour shows through
      for (const d of trail) hole(c, d.x, d.y, d.r * d.life, d.life * 0.9);
      hole(c, x, y, 78 * shown, shown);
      for (const w of waves) {
        const p = w.t / 0.9;
        c.strokeStyle = `rgba(0,0,0,${1 - p})`;
        c.lineWidth = 16 * (1 - p) + 2;
        c.beginPath();
        c.arc(w.x, w.y, 70 + p * 260, 0, Math.PI * 2);
        c.stroke();
      }
      // 2. fill the holes with the drifting colours
      const img = paintArt();
      const W = img.width / 2;
      const off = (t * 36) % W;
      c.globalCompositeOperation = 'source-in';
      c.drawImage(img, -off, 0, img.width, img.height);
      c.globalCompositeOperation = 'source-over';
    },
    down(px, py) {
      waves.push({ x: px, y: py, t: 0 });
      return false;
    },
  };
};

// ---------------------------------------------------------------- a little pet that follows the cursor
const pet = (k: Ctx): Toy => {
  let x = (k.area.x0 + k.area.x1) / 2;
  let lift = 0;
  let vy = 0;
  let vx = 0;
  let face = 1;
  let hopIn = 0;
  let squash = 0;
  let happy = 0;
  let sleep = 0;
  let blinkIn = 2;
  let blink = 0;
  let t = 0;
  const hearts: { x: number; y: number; life: number }[] = [];
  const W = 38;
  const H = 30;
  const body = () => ({ cx: x, cy: k.area.y1 - H - 6 - lift });

  return {
    step(dt) {
      t += dt;
      const { x0, x1 } = k.area;
      const p = k.ptr;
      const awake = p.inside && k.now - p.lastMove < 6000;
      sleep += ((awake ? 0 : 1) - sleep) * Math.min(1, dt * (awake ? 6 : 0.8));
      const { cx, cy } = body();
      const near = p.inside && Math.hypot(p.x - cx, p.y - cy) < 110;
      happy += ((near ? 1 : 0) - happy) * Math.min(1, dt * 6);

      const target = awake ? clamp(p.x, x0 + W + 4, x1 - W - 4) : x;
      const dist = target - x;
      if (Math.abs(dist) > 4) face = Math.sign(dist);
      const grounded = lift <= 0;
      hopIn -= dt;
      if (grounded && Math.abs(dist) > 60 && hopIn <= 0 && sleep < 0.5) {
        vy = 330;
        vx = Math.sign(dist) * Math.min(260, Math.abs(dist) * 2.2);
        hopIn = 0.32;
        squash = -0.15;
      }
      if (!grounded || vy > 0) {
        lift += vy * dt;
        vy -= 1500 * dt;
        x += vx * dt;
        if (lift <= 0) {
          lift = 0;
          vy = 0;
          vx = 0;
          squash = 0.22;
        }
      }
      x = clamp(x, x0 + W + 4, x1 - W - 4);
      squash *= Math.pow(0.002, dt);

      blinkIn -= dt;
      if (blinkIn <= 0) {
        blink = 0.13;
        blinkIn = rand(2, 5);
      }
      blink = Math.max(0, blink - dt);

      if (happy > 0.8 && Math.random() < dt * 1.5) hearts.push({ x: cx + rand(-20, 20), y: cy - H, life: 1 });
      for (const h of hearts) {
        h.life -= dt * 0.8;
        h.y -= dt * 40;
      }
      while (hearts.length && hearts[0].life <= 0) hearts.shift();
    },
    draw(c) {
      const { cx, cy } = body();
      const ink = rgb(k.pal.ink);
      const breathe = Math.sin(t * (sleep > 0.5 ? 1.6 : 3)) * 0.03;
      const sx = 1 + squash + breathe;
      const sy = 1 - squash - breathe;
      const floor = k.area.y1 - 4;

      // shadow
      c.fillStyle = rgb(k.pal.ink, 0.12);
      c.beginPath();
      c.ellipse(cx, floor, W * (0.9 - lift / 300), 5, 0, 0, Math.PI * 2);
      c.fill();

      c.save();
      c.translate(cx, cy + H);
      c.scale(sx, sy);
      c.translate(0, -H);
      c.lineWidth = 2.5;
      c.strokeStyle = ink;

      // feet
      c.fillStyle = rgb(k.pal.pop);
      for (const f of [-1, 1]) {
        c.beginPath();
        c.ellipse(f * 16, H - 1, 9, 6, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      // sprout
      c.beginPath();
      c.moveTo(0, -H + 2);
      c.quadraticCurveTo(2, -H - 10, 0, -H - 16);
      c.stroke();
      c.fillStyle = rgb(k.pal.fills[1]);
      c.beginPath();
      c.ellipse(7, -H - 17, 8, 4.5, -0.5 + Math.sin(t * 2) * 0.15, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // body
      c.fillStyle = rgb(k.pal.pop);
      c.beginPath();
      c.ellipse(0, 0, W, H, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // cheeks
      if (happy > 0.05) {
        c.fillStyle = `rgba(255,170,190,${0.8 * happy})`;
        for (const f of [-1, 1]) {
          c.beginPath();
          c.ellipse(f * 22, 8, 6, 3.5, 0, 0, Math.PI * 2);
          c.fill();
        }
      }
      // eyes
      const p = k.ptr;
      const look = p.inside ? Math.atan2(p.y - cy, p.x - cx) : face > 0 ? 0 : Math.PI;
      const lookD = p.inside ? Math.min(3.5, Math.hypot(p.x - cx, p.y - cy) / 30) : 2;
      for (const e of [-1, 1]) {
        const ex = e * 12 + face * 3;
        const ey = -4;
        if (sleep > 0.6 || blink > 0) {
          c.beginPath();
          c.moveTo(ex - 6, ey + 1);
          c.quadraticCurveTo(ex, ey + 5, ex + 6, ey + 1);
          c.stroke();
        } else if (happy > 0.6) {
          c.beginPath();
          c.moveTo(ex - 6, ey + 3);
          c.quadraticCurveTo(ex, ey - 6, ex + 6, ey + 3);
          c.stroke();
        } else {
          c.fillStyle = '#fff';
          c.beginPath();
          c.ellipse(ex, ey, 7.5, 8.5, 0, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.fillStyle = '#0c1e35';
          c.beginPath();
          c.arc(ex + Math.cos(look) * lookD, ey + Math.sin(look) * lookD, 3.8, 0, Math.PI * 2);
          c.fill();
        }
      }
      // mouth
      c.beginPath();
      if (happy > 0.5) {
        c.moveTo(face * 3 - 6, 9);
        c.quadraticCurveTo(face * 3, 17, face * 3 + 6, 9);
      } else {
        c.moveTo(face * 3 - 3, 11);
        c.quadraticCurveTo(face * 3, 13, face * 3 + 3, 11);
      }
      c.stroke();
      c.restore();

      // z's
      if (sleep > 0.6) {
        c.fillStyle = rgb(k.pal.ink, sleep * 0.8);
        c.font = '700 14px system-ui, sans-serif';
        const zt = (t * 0.6) % 1;
        c.globalAlpha = 1 - zt;
        c.fillText('z', cx + W * 0.6 + zt * 14, cy - H - zt * 26);
        c.fillText('z', cx + W * 0.9 + zt * 10, cy - H - 12 - zt * 20);
        c.globalAlpha = 1;
      }
      // hearts
      for (const h of hearts) {
        c.fillStyle = rgb(k.pal.pop, h.life);
        const s = 6;
        c.beginPath();
        c.moveTo(h.x, h.y + s * 0.9);
        c.bezierCurveTo(h.x - s * 1.6, h.y - s * 0.2, h.x - s * 0.6, h.y - s * 1.3, h.x, h.y - s * 0.4);
        c.bezierCurveTo(h.x + s * 0.6, h.y - s * 1.3, h.x + s * 1.6, h.y - s * 0.2, h.x, h.y + s * 0.9);
        c.fill();
      }
    },
    down(px, py) {
      const { cx, cy } = body();
      if (Math.hypot(px - cx, py - cy) > W + 8) return false;
      if (lift <= 0) {
        vy = 520;
        vx = 0;
        squash = -0.2;
      }
      for (let i = 0; i < 4; i++) hearts.push({ x: cx + rand(-26, 26), y: cy - H - rand(0, 12), life: 1 });
      return true;
    },
    cursor(px, py) {
      const { cx, cy } = body();
      return Math.hypot(px - cx, py - cy) < W + 8 ? 'pointer' : '';
    },
  };
};

// ---------------------------------------------------------------- bubbles that pop when touched
const bubbles = (k: Ctx): Toy => {
  type Bub = { x: number; y: number; r: number; vy: number; ph: number; c: number };
  const list: Bub[] = [];
  const bits: { x: number; y: number; vx: number; vy: number; life: number; c: RGB }[] = [];
  let spawnIn = 0;
  const add = (x: number, y: number, r = rand(9, 24)) =>
    list.push({ x, y, r, vy: rand(28, 60), ph: rand(0, 6.3), c: Math.floor(rand(0, k.pal.fills.length)) });
  const pop = (b: Bub) => {
    list.splice(list.indexOf(b), 1);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      bits.push({ x: b.x, y: b.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 1, c: k.pal.main });
    }
  };
  return {
    step(dt) {
      const { x0, x1, y1 } = k.area;
      spawnIn -= dt;
      if (spawnIn <= 0 && list.length < 42) {
        spawnIn = rand(0.12, 0.3);
        add(rand(x0 + 24, x1 - 24), y1 + 20);
      }
      for (const b of [...list]) {
        b.ph += dt * 2;
        b.y -= b.vy * dt;
        b.x += Math.sin(b.ph) * 18 * dt;
        if (b.y < -b.r) list.splice(list.indexOf(b), 1);
        else if (k.ptr.inside && Math.hypot(k.ptr.x - b.x, k.ptr.y - b.y) < b.r + 4) pop(b);
      }
      for (const p of bits) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.02, dt);
        p.vy *= Math.pow(0.02, dt);
        p.life -= dt * 2.5;
      }
      while (bits.length && bits[0].life <= 0) bits.shift();
    },
    draw(c) {
      for (const b of list) {
        c.fillStyle = rgb(k.pal.fills[b.c], 0.55);
        c.strokeStyle = rgb(k.pal.main, 0.9);
        c.lineWidth = 2;
        c.beginPath();
        c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.85)';
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(b.x, b.y, b.r * 0.62, Math.PI * 1.1, Math.PI * 1.45);
        c.stroke();
      }
      for (const p of bits) {
        c.fillStyle = rgb(p.c, p.life);
        c.beginPath();
        c.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        c.fill();
      }
    },
    down(x, y) {
      for (let i = 0; i < 3; i++) add(x + rand(-14, 14), y + rand(-6, 6), rand(8, 16));
      return false;
    },
  };
};

// ---------------------------------------------------------------- fireflies: drift over when you're still, scatter when you rush
const fireflies = (k: Ctx): Toy => {
  type F = { x: number; y: number; vx: number; vy: number; ph: number; wa: number };
  const list: F[] = [];
  let sprite: HTMLCanvasElement | null = null;
  let spriteFor = '';
  const glow = () => {
    const col = k.pal.dark ? ([255, 214, 90] as RGB) : k.pal.pop;
    const key = col.join();
    if (sprite && spriteFor === key) return sprite;
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = 48;
    const g = sprite.getContext('2d')!;
    const grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    grad.addColorStop(0, rgb(col, 1));
    grad.addColorStop(0.18, rgb(col, 0.95));
    grad.addColorStop(0.4, rgb(col, 0.35));
    grad.addColorStop(1, rgb(col, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, 48, 48);
    spriteFor = key;
    return sprite;
  };
  let t = 0;
  return {
    step(dt) {
      t += dt;
      const { x0, x1, y0, y1 } = k.area;
      if (!list.length)
        for (let i = 0; i < 18; i++)
          list.push({
            x: rand(x0, x1),
            y: rand(y0 + 10, y1 - 10),
            vx: 0,
            vy: 0,
            ph: rand(0, 6.3),
            wa: rand(0, 6.3),
          });
      const p = k.ptr;
      const pSpeed = Math.hypot(p.vx, p.vy);
      for (const f of list) {
        f.wa += rand(-2, 2) * dt;
        let ax = Math.cos(f.wa) * 60;
        let ay = Math.sin(f.wa) * 60;
        if (p.inside) {
          const dx = p.x - f.x;
          const dy = p.y - f.y;
          const d = Math.hypot(dx, dy) || 1;
          if (pSpeed > 700 && d < 160) {
            ax -= (dx / d) * 2600;
            ay -= (dy / d) * 2600;
          } else if (d < 320) {
            const pull = d > 46 ? 260 : -200;
            ax += (dx / d) * pull - (dy / d) * 120;
            ay += (dy / d) * pull + (dx / d) * 120;
          }
        }
        if (f.x < x0 + 10) ax += 300;
        if (f.x > x1 - 10) ax -= 300;
        if (f.y < y0 + 10) ay += 300;
        if (f.y > y1 - 10) ay -= 300;
        f.vx = (f.vx + ax * dt) * Math.pow(0.25, dt);
        f.vy = (f.vy + ay * dt) * Math.pow(0.25, dt);
        const sp = Math.hypot(f.vx, f.vy);
        if (sp > 420) {
          f.vx *= 420 / sp;
          f.vy *= 420 / sp;
        }
        f.x += f.vx * dt;
        f.y += f.vy * dt;
      }
    },
    draw(c) {
      const s = glow();
      for (const f of list) {
        const a = 0.55 + 0.45 * Math.sin(t * 3 + f.ph);
        c.globalAlpha = a;
        c.drawImage(s, f.x - 24, f.y - 24);
      }
      c.globalAlpha = 1;
    },
  };
};

// ---------------------------------------------------------------- click to splat paint that runs down
const paint = (k: Ctx): Toy => {
  type Drip = { dx: number; w: number; len: number; max: number; v: number };
  type Splat = {
    x: number;
    y: number;
    r: number;
    pts: number[];
    c: RGB;
    drips: Drip[];
    drops: { x: number; y: number; r: number }[];
    age: number;
  };
  const list: Splat[] = [];
  let ci = 0;
  let first = 1.2;
  const splat = (x: number, y: number) => {
    const r = rand(16, 30);
    const pts = Array.from({ length: 22 }, () => rand(0.8, 1.2));
    const cols = [k.pal.pop, k.pal.main, ...k.pal.fills];
    const c = cols[ci++ % cols.length];
    const drips: Drip[] = Array.from({ length: Math.floor(rand(2, 5)) }, () => ({
      dx: rand(-r * 0.7, r * 0.7),
      w: rand(4, 9),
      len: 0,
      max: Math.max(0, k.area.y1 - y - r * 0.3) * rand(0.3, 1),
      v: rand(40, 110),
    }));
    const drops = Array.from({ length: Math.floor(rand(3, 7)) }, () => {
      const a = rand(0, Math.PI * 2);
      const d = r * rand(1.3, 2.2);
      return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: rand(2, 5) };
    });
    list.push({ x, y, r, pts, c, drips, drops, age: 0 });
    if (list.length > 9) list.shift();
  };
  return {
    step(dt) {
      if (first > 0) {
        first -= dt;
        if (first <= 0) {
          const { x0, x1, y0, y1 } = k.area;
          splat(x0 + (x1 - x0) * 0.55, y0 + (y1 - y0) * 0.35);
        }
      }
      for (const s of list) {
        s.age += dt;
        for (const d of s.drips) {
          if (d.len < d.max) {
            d.len = Math.min(d.max, d.len + d.v * dt);
            d.v *= Math.pow(0.55, dt);
            if (d.v < 6) d.max = d.len;
          }
        }
      }
    },
    draw(c) {
      for (const s of list) {
        c.fillStyle = rgb(s.c);
        c.beginPath();
        const n = s.pts.length;
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * Math.PI * 2;
          const rr = s.r * s.pts[i % n] * Math.min(1, s.age * 8);
          const px = s.x + Math.cos(a) * rr;
          const py = s.y + Math.sin(a) * rr;
          if (i === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.fill();
        for (const d of s.drips) {
          if (d.len <= 1) continue;
          c.beginPath();
          c.roundRect(s.x + d.dx - d.w / 2, s.y, d.w, d.len, d.w / 2);
          c.fill();
          c.beginPath();
          c.arc(s.x + d.dx, s.y + d.len, d.w * 0.75, 0, Math.PI * 2);
          c.fill();
        }
        const grow = Math.min(1, s.age * 6);
        for (const p of s.drops) {
          c.beginPath();
          c.arc(s.x + p.x * grow, s.y + p.y * grow, p.r, 0, Math.PI * 2);
          c.fill();
        }
      }
    },
    down(x, y) {
      const { x0, x1, y0, y1 } = k.area;
      if (x < x0 || x > x1 || y < y0 || y > y1) return false;
      splat(x, y);
      return true;
    },
    cursor(x, y) {
      const { x0, x1, y0, y1 } = k.area;
      return x >= x0 && x <= x1 && y >= y0 && y <= y1 ? 'crosshair' : '';
    },
    idle() {
      return first <= 0 && list.every((s) => s.age > 0.3 && s.drips.every((d) => d.len >= d.max));
    },
  };
};

const toys: Record<ToyName, (k: Ctx) => Toy> = { shapes, ring, pet, bubbles, fireflies, paint };

// ---------------------------------------------------------------- shared plumbing

let probe: CanvasRenderingContext2D | null = null;
function toRGB(css: string): RGB {
  probe ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = '#000';
  probe.fillStyle = css;
  probe.fillRect(0, 0, 1, 1);
  const d = probe.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2]];
}
function readPalette(): Pal {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string) => toRGB(s.getPropertyValue(n).trim() || '#888');
  return {
    dark: document.documentElement.dataset.theme === 'dark',
    ink: v('--dark'),
    pop: v('--pop'),
    main: v('--main'),
    surface: v('--surface'),
    fills: ['--sky', '--lime', '--peach', '--lilac', '--butter'].map(v),
  };
}

function textRight(host: HTMLElement, hostRect: DOMRect) {
  let right = 0;
  const range = document.createRange();
  host.querySelectorAll<HTMLElement>('.head-text > *, .back').forEach((el) => {
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    if (r.width) right = Math.max(right, r.right - hostRect.left);
  });
  return right;
}

function setup(cv: HTMLCanvasElement) {
  const host = cv.parentElement as HTMLElement;
  const make = toys[cv.dataset.toy as ToyName];
  if (!make) return;
  const c = cv.getContext('2d')!;
  const k: Ctx = {
    area: { x0: 0, x1: 0, y0: 0, y1: 0 },
    w: 0,
    h: 0,
    pal: readPalette(),
    ptr: { x: -999, y: -999, vx: 0, vy: 0, inside: false, lastMove: 0 },
    now: performance.now(),
  };
  let toy: Toy | null = null;
  let enabled = false;
  let onScreen = false;
  let raf = 0;
  let last = 0;

  const measure = () => {
    const hr = host.getBoundingClientRect();
    k.w = hr.width;
    k.h = hr.height;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(k.w * dpr);
    cv.height = Math.round(k.h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    const head = host.querySelector<HTMLElement>('.head');
    const spot = host.querySelector<HTMLElement>('.spot');
    const x0 = textRight(host, hr) + 40;
    const x1 = spot ? spot.getBoundingClientRect().left - hr.left - 28 : hr.width - 40;
    let y1 = hr.height - 2;
    let after = head?.nextElementSibling as HTMLElement | null;
    if (after) y1 = after.getBoundingClientRect().top - hr.top - 12;
    k.area = { x0, x1, y0: 0, y1 };
    enabled = innerWidth >= 768 && x1 - x0 >= 150 && y1 >= 110;
    cv.hidden = !enabled;
    if (enabled && !toy) toy = make(k);
    kick();
  };

  const frame = (now: number) => {
    raf = 0;
    if (!toy || !enabled || !onScreen || document.hidden) return;
    const dt = Math.min(0.033, (now - (last || now)) / 1000) || 0.016;
    last = now;
    k.now = now;
    toy.step(dt);
    c.clearRect(0, 0, k.w, k.h);
    toy.draw(c);
    k.ptr.vx *= 0.8;
    k.ptr.vy *= 0.8;
    if (toy.idle?.() && !k.ptr.inside) {
      last = 0;
      return;
    }
    raf = requestAnimationFrame(frame);
  };
  function kick() {
    if (!raf && toy && enabled && onScreen && !document.hidden) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  }

  const local = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  let lastT = 0;
  addEventListener(
    'pointermove',
    (e) => {
      if (!enabled || !onScreen) return;
      const [x, y] = local(e);
      const inside = x >= 0 && y >= 0 && x <= k.w && y <= k.h;
      const now = performance.now();
      const dt = Math.max(1, now - lastT) / 1000;
      if (k.ptr.inside && inside) {
        k.ptr.vx = (x - k.ptr.x) / dt;
        k.ptr.vy = (y - k.ptr.y) / dt;
      }
      lastT = now;
      k.ptr.x = x;
      k.ptr.y = y;
      k.ptr.inside = inside;
      k.ptr.lastMove = now;
      if (inside && toy?.cursor) host.style.cursor = toy.cursor(x, y);
      if (inside) kick();
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => (k.ptr.inside = false));
  host.addEventListener('pointerdown', (e) => {
    if (!enabled || !toy || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('a, button, input, textarea, select, summary')) return;
    const [x, y] = local(e);
    if (toy.down?.(x, y)) e.preventDefault();
    kick();
  });
  addEventListener('pointerup', () => {
    toy?.up?.();
    kick();
  });

  new IntersectionObserver(([en]) => {
    onScreen = en.isIntersecting;
    kick();
  }).observe(host);
  document.addEventListener('visibilitychange', kick);
  new ResizeObserver(() => measure()).observe(host);
  new MutationObserver(() => {
    k.pal = readPalette();
    kick();
    if (toy && !raf && enabled) {
      c.clearRect(0, 0, k.w, k.h);
      toy.draw(c);
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  document.fonts?.ready.then(measure);
}

export function startToys() {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || calm) return;
  const go = () => document.querySelectorAll<HTMLCanvasElement>('canvas[data-toy]').forEach(setup);
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 1500 });
  else setTimeout(go, 300);
}
