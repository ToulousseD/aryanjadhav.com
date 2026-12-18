/**
 * Home page: the orange mascot paces along the top lines of "What I'm curious about".
 * It walks for a while, hops over the gaps between the lines, turns round at the ends,
 * then sits and rests (and nods off). It ignores the cursor: the only way to interact is
 * to click it, which gets a happy hop and hearts.
 *
 * One small canvas over that strip, run only while it's on screen. Off for reduced motion.
 */
import { drawOrange, drawHeart, drawZzz, readInk, type Eyes } from './mascots';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const S = 0.72; // drawn at 72% of full size
const HALF = 38 * S; // half its width
const ABOVE = 110; // canvas height above the line

export function startPacer() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const section = document.querySelector<HTMLElement>('.interests');
  const items = [...document.querySelectorAll<HTMLElement>('.interest-list > li')];
  if (!section || !items.length) return;
  if (getComputedStyle(section).position === 'static') section.style.position = 'relative';

  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.className = 'mascot-pacer';
  Object.assign(cv.style, { position: 'absolute', left: '0', pointerEvents: 'none', zIndex: '4' });
  section.append(cv);
  const c = cv.getContext('2d')!;
  let ink = readInk();
  new MutationObserver(() => (ink = readInk())).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  // The walkable lines (section coordinates) and the line height.
  let segs: [number, number][] = [];
  let ground = 0;
  let W = 0;
  const measure = () => {
    const sr = section.getBoundingClientRect();
    const first = items[0].getBoundingClientRect();
    const row = items.map((li) => li.getBoundingClientRect()).filter((r) => Math.abs(r.top - first.top) < 3);
    ground = first.top - sr.top;
    W = sr.width;
    segs = row.map((r) => [r.left - sr.left, r.right - sr.left] as [number, number]);
    // keep clear of the "What I'm curious about" label above the first line
    const kicker = section.querySelector('#interests-heading');
    if (kicker && segs.length) {
      const range = document.createRange();
      range.selectNodeContents(kicker);
      const kr = range.getBoundingClientRect();
      if (kr.bottom > first.top - ABOVE) segs[0][0] = Math.max(segs[0][0], kr.right - sr.left + 24);
    }
    segs = segs.filter(([a, b]) => b - a > HALF * 3);
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.style.top = `${ground - ABOVE}px`;
    cv.style.width = `${W}px`;
    cv.style.height = `${ABOVE + 8}px`;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round((ABOVE + 8) * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (segs.length) {
      const [a, b] = segs[Math.min(seg, segs.length - 1)];
      seg = Math.min(seg, segs.length - 1);
      x = Math.min(b - HALF, Math.max(a + HALF, x || (a + b) / 2));
    }
  };

  // ---- state (x along the line, in canvas = section coordinates; lift above the line)
  let seg = 0;
  let x = 0;
  let dir = 1;
  let mode: 'walk' | 'rest' | 'jump' = 'rest';
  let modeFor = rand(1, 2);
  let restFor = 0;
  let jumpFrom = 0;
  let jumpTo = 0;
  let jumpT = 0;
  let lift = 0;
  let hopV = 0;
  let walk = 0;
  let squash = 0;
  let happy = 0;
  let blink = 0;
  let blinkIn = 2;
  let t = 0;
  const hearts: { x: number; y: number; life: number }[] = [];

  const SPEED = 46;
  const JUMP = 0.55; // seconds in the air

  function step(dt: number) {
    t += dt;
    if (!segs.length) return;
    const [a, b] = segs[seg];
    modeFor -= dt;

    if (mode === 'walk') {
      x += dir * SPEED * dt;
      walk += dt * 9;
      const end = dir > 0 ? b - HALF : a + HALF;
      if ((dir > 0 && x >= end) || (dir < 0 && x <= end)) {
        x = end;
        const next = seg + dir;
        if (next >= 0 && next < segs.length) {
          // hop over the gap to the next line
          mode = 'jump';
          jumpFrom = x;
          jumpTo = dir > 0 ? segs[next][0] + HALF : segs[next][1] - HALF;
          jumpT = 0;
          seg = next;
          squash = 0.15;
        } else dir = -dir; // end of the row: turn round
      }
      if (modeFor <= 0 && mode === 'walk') {
        mode = 'rest';
        modeFor = rand(3, 6);
        restFor = 0;
      }
    } else if (mode === 'jump') {
      jumpT += dt / JUMP;
      const f = Math.min(1, jumpT);
      x = jumpFrom + (jumpTo - jumpFrom) * f;
      lift = Math.sin(Math.PI * f) * 30;
      if (f >= 1) {
        lift = 0;
        mode = 'walk';
        squash = 0.22;
      }
    } else {
      restFor += dt;
      if (modeFor <= 0) {
        mode = 'walk';
        modeFor = rand(4, 8);
        if (Math.random() < 0.4) dir = -dir;
      }
    }

    // a click hop (on top of whatever it's doing)
    if (mode !== 'jump' && (lift > 0 || hopV > 0)) {
      lift += hopV * dt;
      hopV -= 1300 * dt;
      if (lift <= 0) {
        lift = 0;
        hopV = 0;
        squash = 0.2;
      }
    }
    squash *= Math.pow(0.003, dt);
    happy = Math.max(0, happy - dt * 0.5);
    blinkIn -= dt;
    if (blinkIn <= 0) {
      blink = 0.13;
      blinkIn = rand(2, 5);
    }
    blink = Math.max(0, blink - dt);
    if (happy > 0.9 && Math.random() < dt * 2.5)
      hearts.push({ x: x + rand(-16, 16), y: ABOVE - 50, life: 1 });
    for (const h of hearts) {
      h.life -= dt * 0.8;
      h.y -= dt * 38;
    }
    while (hearts.length && hearts[0].life <= 0) hearts.shift();
  }

  function draw() {
    c.clearRect(0, 0, W, ABOVE + 8);
    if (!segs.length) return;
    const asleep = mode === 'rest' && restFor > 2.5 && happy < 0.3;
    const eyes: Eyes = asleep || blink > 0 ? 'closed' : happy > 0.4 ? 'happy' : 'open';
    const breathe = Math.sin(t * (asleep ? 1.6 : 3)) * 0.03;
    drawOrange(
      c,
      x,
      ABOVE - lift,
      {
        face: dir,
        squash,
        breathe,
        eyes,
        mouth: happy > 0.4 ? 'smile' : mode === 'jump' ? 'o' : 'small',
        blush: happy,
        look: [dir * 3, mode === 'walk' ? 1 : 0],
        walk: mode === 'walk' ? walk : 0,
        leaf: Math.sin(t * 2) * 0.15,
        ink,
      },
      S,
    );
    if (asleep) drawZzz(c, x + HALF * 0.7, ABOVE - 58, t, ink, 11);
    for (const h of hearts) drawHeart(c, h.x, h.y, h.life);
  }

  // Click it (and only that) for a happy hop and hearts.
  addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !segs.length) return;
    const r = cv.getBoundingClientRect();
    const cx = x + r.left;
    const cy = r.top + ABOVE - lift - 28 * S - 10;
    if (Math.hypot(e.clientX - cx, e.clientY - cy) > HALF + 10) return;
    happy = 2;
    if (mode !== 'jump' && lift <= 0) hopV = 300;
    for (let i = 0; i < 5; i++) hearts.push({ x: x + rand(-20, 20), y: ABOVE - 46 - rand(0, 10), life: 1 });
    if (mode === 'rest') restFor = 0;
  });

  let raf = 0;
  let last = 0;
  let onScreen = false;
  const frame = (now: number) => {
    raf = 0;
    if (!onScreen || document.hidden) return;
    const dt = Math.min(0.033, (now - (last || now)) / 1000) || 0.016;
    last = now;
    step(dt);
    draw();
    raf = requestAnimationFrame(frame);
  };
  const wake = () => {
    if (!raf && onScreen && !document.hidden) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };
  new IntersectionObserver(([en]) => {
    onScreen = en.isIntersecting;
    wake();
  }).observe(cv);
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(measure).observe(section);
  document.fonts?.ready.then(measure);
  measure();
}
