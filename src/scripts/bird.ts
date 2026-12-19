/**
 * The bird mascot, on every page.
 *
 * - On the home page ([data-bird-perch], the photo) it sits on top of the photo whenever that's
 *   in view and goes to sleep. Scroll the photo away and it flies slowly after the cursor,
 *   perching on its tip when it rests; scroll back and it flies home again.
 * - On every other page it keeps still: it sits on a word or a line (see roost.ts) and dozes.
 *   When that spot scrolls off the screen, it flies in and settles somewhere new.
 * - When the footer stage ([data-mascot-stage]) comes into view, it flies down into it and hands
 *   over to the scene there (events: mascot:bird-arrive / mascot:bird-leave, and
 *   mascot:bird-toggle for the switch).
 * - Click it for hearts. A switch in the corner hides it, and the choice is remembered.
 *
 * Cheap: one small canvas moved with a transform. Off for reduced motion; on touch screens
 * it only appears in its home.
 */
import { findRoost, type Roost } from './roost';
import { drawBird, drawHeart, drawZzz, readInk, type Eyes } from './mascots';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const SIZE = 140;
const OX = 70;
const OY = 92;

export function birdIsOn() {
  try {
    return localStorage.getItem('bird') !== 'off';
  } catch {
    return true;
  }
}

export function startBird() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const perchEl = document.querySelector<HTMLElement>('[data-bird-perch]');
  if (!fine && !perchEl) return;

  const cv = document.createElement('canvas');
  cv.className = 'mascot-bird';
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
  const c = cv.getContext('2d')!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);

  let ink = readInk();
  let lightInk = readInk('--light'); // for sitting on an inverted (dark) page header
  new MutationObserver(() => {
    ink = readInk();
    lightInk = readInk('--light');
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  // ---- state. Position is the feet, in viewport px.
  type Mode =
    | 'fly' // after the cursor (home page only, like perch and flee)
    | 'perch'
    | 'flee'
    | 'home' // flying home to the photo
    | 'nest' // sitting on it
    | 'toRoost' // other pages: flying to a spot on the page
    | 'roost' // sitting on it
    | 'lost' // its spot scrolled away: waiting for the page to settle
    | 'stage' // flying down to the footer
    | 'away' // in the footer show
    | 'gone';
  let mode: Mode = 'gone';
  let x = innerWidth + 60;
  let y = 120;
  let vx = 0;
  let vy = 0;
  let face = -1;
  let fleeFor = 0;
  let still = 0; // seconds sitting in one place
  let t = 0;
  let flap = 0;
  let blinkIn = 2;
  let blink = 0;
  let happy = 0;
  let squash = 0;
  let hop = 0;
  let hopV = 0;
  const hearts: { x: number; y: number; vx: number; life: number }[] = [];

  let px = -1;
  let py = -1;
  let seen = false;
  let lastMove = 0;
  let perchX = 0;
  let perchY = 0;

  // Sitting on the page (every page but home)
  const roosts = !perchEl;
  let roost: Roost | null = null;
  let roostEl: Element | null = null;
  let onDark = false;
  let lastScroll = 0;
  let lostAt = 0;
  let pickedAt = 0;
  let ready = false;
  if (roosts) {
    const begin = () =>
      setTimeout(() => {
        ready = true;
        wake();
      }, 400);
    document.fonts ? document.fonts.ready.then(begin) : begin();
  }

  // ---- the switch
  let on = birdIsOn();
  const sw = document.createElement('button');
  sw.type = 'button';
  sw.className = 'bird-switch';
  sw.setAttribute('role', 'switch');
  sw.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 7h.01"/><path d="M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20"/><path d="m20 7 2 .5-2 .5"/><path d="M10 18v3"/><path d="M14 17.75V21"/><path d="M7 18a6 6 0 0 0 3.84-10.61"/></svg><span class="bird-switch-label">Bird</span><span class="bird-switch-track" aria-hidden="true"><span></span></span>';
  const syncSwitch = () => {
    sw.setAttribute('aria-checked', String(on));
    sw.title = on ? 'Hide the bird' : 'Bring the bird back';
    cv.style.display = on ? '' : 'none';
  };
  sw.addEventListener('click', () => {
    on = !on;
    try {
      localStorage.setItem('bird', on ? 'on' : 'off');
    } catch {}
    dispatchEvent(new CustomEvent('mascot:bird-toggle', { detail: { on } }));
    if (on) {
      x = innerWidth + 60;
      y = 120;
      vx = vy = 0;
      mode = roosts ? 'lost' : 'gone'; // elsewhere it flies in to a new spot
      hearts.length = 0;
    }
    syncSwitch();
    wake();
  });
  document.body.append(sw);

  // ---- where home is: on top of the photo, a little left of centre, right on its curved edge
  const homePoint = () => {
    if (!perchEl) return null;
    const r = perchEl.getBoundingClientRect();
    if (!r.width) return null;
    const a = r.width / 2;
    const b = r.height / 2;
    const hx = r.left + a - r.width * 0.12;
    const k = (hx - (r.left + a)) / a;
    const hy = r.top + b - b * Math.sqrt(1 - k * k) + 3;
    const visible = hy > 30 && hy < innerHeight - 30 && r.bottom > 0;
    return { x: hx, y: hy, visible };
  };
  const stagePoint = () => {
    const el = document.querySelector<HTMLElement>('[data-mascot-stage]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width) return null;
    const visible = r.top < innerHeight - 90 && r.bottom > 120;
    return { x: r.left + r.width * 0.35, y: r.top + r.height * 0.45, visible, rect: r };
  };

  // ---- input
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      px = e.clientX;
      py = e.clientY;
      lastMove = performance.now();
      seen = true;
      if (mode === 'perch' && Math.hypot(px - perchX, py - perchY) > 6) {
        mode = 'flee';
        fleeFor = rand(0.6, 0.9);
        const away = Math.random() < 0.5 ? -1 : 1;
        vx = away * rand(280, 420);
        vy = -rand(320, 460);
        face = Math.sign(vx);
        still = 0;
      }
      wake();
    },
    { passive: true },
  );
  addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !on || mode === 'gone' || mode === 'away') return;
    if (Math.hypot(e.clientX - x, e.clientY - (y - hop - 16)) > 26) return;
    happy = 2.2;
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
  addEventListener(
    'scroll',
    () => {
      lastScroll = performance.now();
      wake();
    },
    { passive: true },
  );
  addEventListener('resize', () => {
    lastScroll = performance.now();
    if (mode === 'roost' || mode === 'toRoost') lose(lastScroll);
    wake();
  });

  const lose = (now: number) => {
    mode = 'lost';
    lostAt = now;
    vx = vy = 0;
  };
  /** Choose a free spot on screen; if the page is too full, the Bird switch will do. */
  const pickRoost = () => {
    pickedAt = performance.now();
    roost = findRoost(roostEl) ?? {
      el: sw,
      point: () => {
        const r = sw.getBoundingClientRect();
        return { x: r.left + r.width * 0.35, y: r.top + 1 };
      },
    };
    roostEl = roost.el;
    onDark = !!roostEl.closest('.invert');
  };
  const roostPoint = () => {
    const p = roost?.point();
    const inView = p && p.y > 8 && p.y < innerHeight - 2 && p.x > 0 && p.x < innerWidth;
    return inView ? p : null;
  };
  /** Other pages: sit still, and only move house when the spot has scrolled away. */
  const keepHouse = (now: number) => {
    const settled = now - lastScroll > 250;
    if (mode === 'gone') {
      if (!ready) return;
      pickRoost();
      const p = roostPoint();
      if (!p) return;
      mode = 'roost';
      x = p.x;
      y = p.y;
      still = 0;
    } else if (mode === 'stage') lose(now);
    else if (mode === 'roost' || mode === 'toRoost') {
      // gone off screen, or only on the switch for want of room and the page has moved since
      if (!roostPoint() || (roostEl === sw && settled && lastScroll > pickedAt)) lose(now);
    } else if (mode === 'lost' && ready && (settled || now - lostAt > 1500)) {
      pickRoost();
      if (x < 0 || x > innerWidth || y < 12 || y > innerHeight) {
        // come in from the nearer side of the screen
        const tx = roostPoint()?.x ?? innerWidth;
        x = tx < innerWidth / 2 ? -40 : innerWidth + 40;
        y = Math.min(innerHeight * 0.7, Math.max(innerHeight * 0.2, y));
      }
      vx = vy = 0;
      mode = 'toRoost';
    }
  };

  const flyTo = (tx: number, ty: number, top: number, dt: number) => {
    const dx = tx - x;
    const dy = ty - y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = Math.min(top, d * 2.6);
    const k = Math.min(1, dt * 3);
    vx += ((dx / d) * speed - vx) * k;
    vy += ((dy / d) * speed - vy) * k;
    if (Math.abs(vx) > 12) face = Math.sign(vx);
    return d;
  };

  function step(dt: number, now: number) {
    t += dt;
    const home = homePoint();
    const stage = fine ? stagePoint() : null;

    // Decide where the bird belongs right now.
    if (home?.visible) {
      if (mode !== 'nest' && mode !== 'home') {
        if (mode === 'gone') {
          // first sight (or just switched on): already sitting there
          mode = 'nest';
          x = home.x;
          y = home.y;
          still = 0;
        } else {
          if (mode === 'away') dispatchEvent(new CustomEvent('mascot:bird-leave'));
          mode = 'home';
        }
      }
    } else if (stage?.visible) {
      if (mode !== 'stage' && mode !== 'away') {
        if (mode === 'gone' || mode === 'nest') {
          x = stage.x + 200;
          y = stage.y - 260;
        }
        mode = 'stage';
      }
    } else if (roosts) {
      if (mode === 'away' && stage) {
        dispatchEvent(new CustomEvent('mascot:bird-leave'));
        x = stage.x;
        y = stage.y;
        lose(now);
      }
      keepHouse(now);
    } else if (mode === 'nest' || mode === 'home' || mode === 'stage' || mode === 'away' || mode === 'gone') {
      if (!fine) mode = 'gone';
      else {
        if (mode === 'away' && stage) {
          dispatchEvent(new CustomEvent('mascot:bird-leave'));
          x = Math.min(innerWidth - 40, Math.max(40, stage.x));
          y = Math.min(innerHeight - 20, stage.y);
        } else if ((mode === 'nest' || mode === 'gone') && home) {
          // comes flying in from where home was, now off screen
          x = home.x;
          y = home.y < 0 ? -30 : innerHeight + 30;
        }
        mode = 'fly';
        vx = vy = 0;
      }
    }

    const stillCursor = now - lastMove > 650;
    switch (mode) {
      case 'flee':
        fleeFor -= dt;
        vx *= Math.pow(0.4, dt);
        vy = vy * Math.pow(0.4, dt) + 120 * dt;
        if (fleeFor <= 0) mode = 'fly';
        break;
      case 'fly':
        if (seen) {
          const d = flyTo(stillCursor ? px : px - face * 46, stillCursor ? py : py - 44, 230, dt);
          if (stillCursor && d < 10) {
            mode = 'perch';
            perchX = px;
            perchY = py;
            vx = vy = 0;
            squash = 0.22;
            still = 0;
          }
        }
        break;
      case 'home':
        if (home && flyTo(home.x, home.y, 420, dt) < 6) {
          mode = 'nest';
          vx = vy = 0;
          squash = 0.22;
          still = 0;
        }
        break;
      case 'toRoost': {
        const p = roostPoint();
        if (p && flyTo(p.x, p.y, 420, dt) < 6) {
          mode = 'roost';
          vx = vy = 0;
          squash = 0.22;
          still = 0;
        }
        break;
      }
      case 'stage':
        if (stage && flyTo(stage.x, stage.y, 420, dt) < 18) {
          mode = 'away';
          vx = vy = 0;
          const r = stage.rect;
          dispatchEvent(
            new CustomEvent('mascot:bird-arrive', { detail: { x: x - r.left, y: y - r.top, face } }),
          );
        }
        break;
    }

    if (mode === 'perch') {
      x += (px - x) * Math.min(1, dt * 20);
      y += (py - y) * Math.min(1, dt * 20);
      still += dt;
    } else if (mode === 'nest' && home) {
      x = home.x;
      y = home.y;
      still += dt;
    } else if (mode === 'roost') {
      const p = roostPoint();
      if (p) {
        x = p.x;
        y = p.y;
      }
      still += dt;
    } else if (mode !== 'away' && mode !== 'gone') {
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

  function draw() {
    c.clearRect(0, 0, SIZE, SIZE);
    if (mode === 'away' || mode === 'gone') return;
    const sitting = mode === 'perch' || mode === 'nest' || mode === 'roost';
    const line = onDark && mode === 'roost' ? lightInk : ink;
    // At home it nods off quickly; on the cursor it takes a while.
    const asleep = sitting && happy < 0.3 && still > (mode === 'nest' ? 1.5 : mode === 'roost' ? 4 : 9);
    const eyes: Eyes = asleep || blink > 0 ? 'closed' : happy > 0.4 ? 'happy' : 'open';
    const breathe = Math.sin(t * (asleep ? 1.8 : 3.2)) * 0.035;
    const bob = sitting ? 0 : Math.sin(flap * 0.5) * 2;
    drawBird(c, OX, OY - hop + bob, {
      face,
      squash,
      breathe,
      flap: sitting ? null : flap,
      eyes,
      blush: happy,
      ink: line,
    });
    if (asleep) drawZzz(c, OX + face * 14, OY - 44, t, line);
    for (const h of hearts) drawHeart(c, h.x, h.y, h.life);
  }

  function frame(now: number) {
    raf = 0;
    if (document.hidden || !on) return;
    const dt = Math.min(0.033, (now - (last || now)) / 1000) || 0.016;
    last = now;
    step(dt, now);
    cv.style.transform = `translate3d(${(x - OX).toFixed(1)}px, ${(y - OY).toFixed(1)}px, 0)`;
    draw();
    // Rest the loop when there's nothing to draw (bird off screen on a touch screen).
    // Scrolling wakes it again.
    if (mode === 'gone' && !hearts.length) return;
    raf = requestAnimationFrame(frame);
  }
  syncSwitch();
  wake();
}
