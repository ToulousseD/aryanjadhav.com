/**
 * Home page bird: a little orange bird with a deeper orange wing and a cream belly, cousin of the header pet, that lives on the whole home page.
 * It flies slowly after the cursor, perches on it when the cursor rests, flutters off when the
 * cursor moves, and dozes if left alone. Click it for hearts.
 *
 * Cheap to run: it is drawn on one small canvas that is moved with a transform, so the page
 * itself never repaints. Off on touch screens and when the visitor asks for less motion,
 * and paused while the tab is hidden.
 */

type RGB = [number, number, number];
const rgb = (c: RGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

const SIZE = 140; // canvas box, CSS px
const OX = 70; // where the bird's feet sit inside the box
const OY = 92;

function readInk(): RGB {
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.fillStyle = '#0c1e35';
  probe.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--dark').trim() || '#0c1e35';
  probe.fillRect(0, 0, 1, 1);
  const d = probe.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2]];
}

export function startBird() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const cv = document.createElement('canvas');
  cv.className = 'home-bird';
  cv.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = SIZE * dpr;
  cv.height = SIZE * dpr;
  Object.assign(cv.style, {
    position: 'fixed',
    left: '0',
    top: '0',
    width: `${SIZE}px`,
    height: `${SIZE}px`,
    pointerEvents: 'none',
    zIndex: '60',
    willChange: 'transform',
  });
  document.body.append(cv);

  // On/off switch in the bottom corner. The choice is remembered.
  let on = true;
  try {
    on = localStorage.getItem('bird') !== 'off';
  } catch {}
  const sw = document.createElement('button');
  sw.type = 'button';
  sw.className = 'bird-switch';
  sw.setAttribute('role', 'switch');
  sw.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 7h.01"/><path d="M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20"/><path d="m20 7 2 .5-2 .5"/><path d="M10 18v3"/><path d="M14 17.75V21"/><path d="M7 18a6 6 0 0 0 3.84-10.61"/></svg><span class="bird-switch-label"></span><span class="bird-switch-track" aria-hidden="true"><span></span></span>';
  const label = sw.querySelector<HTMLElement>('.bird-switch-label')!;
  const syncSwitch = () => {
    sw.setAttribute('aria-checked', String(on));
    label.textContent = 'Bird';
    sw.title = on ? 'Hide the bird' : 'Bring the bird back';
    cv.style.display = on ? '' : 'none';
  };
  sw.addEventListener('click', () => {
    on = !on;
    try {
      localStorage.setItem('bird', on ? 'on' : 'off');
    } catch {}
    if (on) {
      // fly back in from the top right
      x = innerWidth + 60;
      y = 120;
      vx = vy = 0;
      mode = 'fly';
      hearts.length = 0;
    }
    syncSwitch();
    wake();
  });
  document.body.append(sw);
  const c = cv.getContext('2d')!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);

  let ink = readInk();
  new MutationObserver(() => (ink = readInk())).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  // Bird state. Position is the feet, in viewport px. It starts off-screen, top right.
  let x = innerWidth + 60;
  let y = 120;
  let vx = 0;
  let vy = 0;
  let face = -1;
  let mode: 'fly' | 'perch' | 'flee' = 'fly';
  let fleeFor = 0;
  let perchedFor = 0;
  let t = 0;
  let flap = 0;
  let blinkIn = 2;
  let blink = 0;
  let happy = 0;
  let squash = 0;
  let hop = 0;
  let hopV = 0;
  const hearts: { x: number; y: number; vx: number; life: number }[] = [];

  // Pointer
  let px = -1;
  let py = -1;
  let seen = false;
  let lastMove = 0;
  let perchX = 0;
  let perchY = 0;

  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      px = e.clientX;
      py = e.clientY;
      lastMove = performance.now();
      seen = true;
      if (mode === 'perch' && Math.hypot(px - perchX, py - perchY) > 6) {
        // Startled: off it goes, up and away from the way the cursor moved.
        mode = 'flee';
        fleeFor = rand(0.6, 0.9);
        const away = Math.random() < 0.5 ? -1 : 1;
        vx = away * rand(280, 420);
        vy = -rand(320, 460);
        face = Math.sign(vx);
        perchedFor = 0;
      }
      wake();
    },
    { passive: true },
  );
  addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !on) return;
    const hx = x;
    const hy = y - hop - 16;
    if (Math.hypot(e.clientX - hx, e.clientY - hy) > 24) return;
    happy = 1.6;
    if (hop <= 0) hopV = 240;
    squash = -0.15;
    for (let i = 0; i < 5; i++)
      hearts.push({ x: OX + rand(-18, 18), y: OY - 34 - rand(0, 10), vx: rand(-20, 20), life: 1 });
    wake();
  });

  let raf = 0;
  let last = 0;
  function wake() {
    if (!raf && on && !document.hidden) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  }
  document.addEventListener('visibilitychange', wake);

  function step(dt: number, now: number) {
    t += dt;
    const still = now - lastMove > 650;

    if (mode === 'flee') {
      fleeFor -= dt;
      vx *= Math.pow(0.4, dt);
      vy = vy * Math.pow(0.4, dt) + 120 * dt;
      if (fleeFor <= 0) mode = 'fly';
    } else if (mode === 'fly' && seen) {
      // Slowly follow. While the cursor moves, hover a little above and beside it;
      // once it rests, come in and land on its tip.
      const tx = still ? px : px - face * 46;
      const ty = still ? py : py - 44;
      const dx = tx - x;
      const dy = ty - y;
      const d = Math.hypot(dx, dy) || 1;
      const speed = Math.min(230, d * 2.2);
      const k = Math.min(1, dt * 2.6);
      vx += ((dx / d) * speed - vx) * k;
      vy += ((dy / d) * speed - vy) * k;
      if (Math.abs(vx) > 12) face = Math.sign(vx);
      if (still && d < 10) {
        mode = 'perch';
        perchX = px;
        perchY = py;
        vx = vy = 0;
        squash = 0.22;
      }
    }

    if (mode === 'perch') {
      x += (px - x) * Math.min(1, dt * 20);
      y += (py - y) * Math.min(1, dt * 20);
      perchedFor += dt;
    } else {
      x += vx * dt;
      y += vy * dt;
      flap += dt * (mode === 'flee' ? 26 : 16);
    }

    if (hop > 0 || hopV > 0) {
      hop += hopV * dt;
      hopV -= 1100 * dt;
      if (hop <= 0) {
        hop = 0;
        hopV = 0;
        squash = 0.18;
      }
    }
    squash *= Math.pow(0.003, dt);
    happy = Math.max(0, happy - dt * 0.6);

    blinkIn -= dt;
    if (blinkIn <= 0) {
      blink = 0.13;
      blinkIn = rand(1.8, 4.5);
    }
    blink = Math.max(0, blink - dt);

    if (happy > 0.9 && Math.random() < dt * 3)
      hearts.push({ x: OX + rand(-14, 14), y: OY - 36, vx: rand(-15, 15), life: 1 });
    for (const h of hearts) {
      h.life -= dt * 0.75;
      h.y -= dt * 42;
      h.x += h.vx * dt;
    }
    while (hearts.length && hearts[0].life <= 0) hearts.shift();
  }

  function heart(hx: number, hy: number, a: number) {
    const s = 5.5;
    c.fillStyle = `rgba(255,79,43,${a})`;
    c.beginPath();
    c.moveTo(hx, hy + s * 0.9);
    c.bezierCurveTo(hx - s * 1.6, hy - s * 0.2, hx - s * 0.6, hy - s * 1.3, hx, hy - s * 0.4);
    c.bezierCurveTo(hx + s * 0.6, hy - s * 1.3, hx + s * 1.6, hy - s * 0.2, hx, hy + s * 0.9);
    c.fill();
  }

  function draw() {
    c.clearRect(0, 0, SIZE, SIZE);
    const line = rgb(ink);
    const perched = mode === 'perch';
    const asleep = perched && perchedFor > 9;
    const breathe = Math.sin(t * (asleep ? 1.8 : 3.2)) * 0.035;
    const bob = perched ? 0 : Math.sin(flap * 0.5) * 2;

    c.save();
    c.translate(OX, OY - hop + bob);
    c.scale(face * (1 + squash + breathe), 1 - squash - breathe);
    c.lineWidth = 2.2;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = line;

    // feet, gripping the cursor when perched, tucked when flying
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

    const by = -22; // body centre
    // tail
    c.fillStyle = '#d9480f';
    c.beginPath();
    c.moveTo(-14, by + 2);
    c.lineTo(-29, by - 6);
    c.lineTo(-27, by + 4);
    c.lineTo(-30, by + 10);
    c.closePath();
    c.fill();
    c.stroke();
    // body: orange, with a cream belly
    c.fillStyle = '#ff7a1a';
    c.beginPath();
    c.ellipse(0, by, 19, 16, 0, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = '#ffe3a3';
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
    // wing: deeper orange, folded when perched, flapping when flying
    c.fillStyle = '#d9480f';
    c.save();
    c.translate(-3, by - 1);
    const a = perched ? 0.15 : -0.9 + Math.sin(flap) * 1.1;
    c.rotate(a);
    c.beginPath();
    c.ellipse(-6, 0, 11, 7, -0.2, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.restore();
    // cheek
    const blush = Math.min(1, happy);
    c.fillStyle = `rgba(255,140,160,${0.35 + 0.55 * blush})`;
    c.beginPath();
    c.ellipse(9, by + 5, 4.5, 2.8, 0, 0, Math.PI * 2);
    c.fill();
    // beak
    c.fillStyle = '#ffd23f';
    c.beginPath();
    c.moveTo(16, by - 4);
    c.lineTo(26, by);
    c.lineTo(16, by + 3);
    c.closePath();
    c.fill();
    c.stroke();
    // eye
    const ex = 8;
    const ey = by - 5;
    if (asleep || blink > 0) {
      c.beginPath();
      c.moveTo(ex - 4, ey);
      c.quadraticCurveTo(ex, ey + 4, ex + 4, ey);
      c.stroke();
    } else if (happy > 0.4) {
      c.beginPath();
      c.moveTo(ex - 4, ey + 2);
      c.quadraticCurveTo(ex, ey - 5, ex + 4, ey + 2);
      c.stroke();
    } else {
      c.fillStyle = '#fff';
      c.beginPath();
      c.ellipse(ex, ey, 5, 5.5, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = '#0c1e35';
      c.beginPath();
      c.arc(ex + 1.5, ey + (perched ? 0.5 : -0.5), 2.6, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    if (asleep) {
      c.fillStyle = line;
      c.font = '700 12px system-ui, sans-serif';
      const zt = (t * 0.55) % 1;
      c.globalAlpha = 1 - zt;
      c.fillText('z', OX + face * 14 + zt * 12, OY - 44 - zt * 22);
      c.fillText('z', OX + face * 22 + zt * 8, OY - 54 - zt * 18);
      c.globalAlpha = 1;
    }
    for (const h of hearts) heart(h.x, h.y, h.life);
  }

  function frame(now: number) {
    raf = 0;
    if (document.hidden || !on) return;
    const dt = Math.min(0.033, (now - (last || now)) / 1000) || 0.016;
    last = now;
    step(dt, now);
    cv.style.transform = `translate3d(${(x - OX).toFixed(1)}px, ${(y - OY).toFixed(1)}px, 0)`;
    draw();
    raf = requestAnimationFrame(frame);
  }
  syncSwitch();
  wake();
}
