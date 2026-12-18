/**
 * Every page's footer: a little show in the empty space beside "Say hi", starring both mascots.
 * They take turns at: chasing each other, a cartoon scuffle in a dust cloud,
 * a happy bounce, and a nap (the bird asleep on the orange's head). Click either for hearts.
 *
 * The bird joins when it flies down into the footer (see bird.ts) and leaves when you scroll
 * away; if it's switched off, the orange gets the stage to itself and just potters about.
 * Runs only while the footer is on screen; off for reduced motion and on narrow screens.
 */
import { drawBird, drawOrange, drawHeart, drawZzz, type Eyes } from './mascots';
import { birdIsOn } from './bird';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const INK = '#eef2f8'; // the footer is always dark, so outlines are light
const OS = 0.85; // orange scale
const BS = 0.95; // bird scale
const O_TOP = (5 + 60) * OS; // ground to top of the orange's body

type SceneName = 'greet' | 'chase' | 'fight' | 'happy' | 'sleep' | 'solo';

export function startStage() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const wrap = document.querySelector<HTMLElement>('.site-footer > .wrap');
  if (!wrap) return;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.dataset.mascotStage = '';
  Object.assign(cv.style, { position: 'absolute', pointerEvents: 'none', zIndex: '1' });
  wrap.append(cv);
  const c = cv.getContext('2d')!;

  let w = 0;
  let h = 0;
  let ground = 0;
  let ok = false;
  const measure = () => {
    const wr = wrap.getBoundingClientRect();
    const cs = getComputedStyle(wrap);
    const innerR = wr.width - parseFloat(cs.paddingRight);
    let left = 0;
    const range = document.createRange();
    for (const sel of ['.heading', '.lead', '.email', '.copy', '.links li', '.small']) {
      wrap.querySelectorAll(sel).forEach((el) => {
        range.selectNodeContents(el);
        const r = sel === '.copy' ? el.getBoundingClientRect() : range.getBoundingClientRect();
        if (r.width) left = Math.max(left, r.right - wr.left);
      });
    }
    // The plane sits at the top of the footer (it slides in when revealed, so use its size,
    // not where it is on screen right now).
    const plane = wrap.querySelector('.plane')?.getBoundingClientRect();
    const top = plane ? plane.height + 4 : 0;
    left += 36;
    w = innerR - left;
    h = wr.height - top;
    ok = w >= 200 && h >= 140;
    cv.hidden = !ok;
    if (!ok) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    Object.assign(cv.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    ground = h - 44; // clear of the Bird switch in the corner
    O.x = Math.min(Math.max(O.x || w * 0.4, 40), w - 40);
  };

  // ---- actors
  const O = {
    x: 0,
    lift: 0,
    hopV: 0,
    face: 1,
    squash: 0,
    walk: 0,
    eyes: 'open' as Eyes,
    mouth: 'small' as 'smile' | 'small' | 'o' | 'grit',
    blush: 0,
    jitter: 0,
  };
  const B = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    face: -1,
    flap: 0,
    perched: true,
    eyes: 'open' as Eyes,
    blush: 0,
    lift: 0,
    hopV: 0,
    squash: 0,
    jitter: 0,
  };
  let birdOn = birdIsOn();
  let birdHere = !fine && birdOn;
  const hearts: { x: number; y: number; vx: number; life: number }[] = [];
  const puffs: { x: number; y: number; r: number; life: number; kind: 0 | 1 | 2; vx: number; vy: number }[] =
    [];

  const heartsAt = (x: number, y: number, n: number) => {
    for (let i = 0; i < n; i++)
      hearts.push({ x: x + rand(-14, 14), y: y - rand(0, 10), vx: rand(-18, 18), life: 1 });
  };

  // ---- movement helpers
  let dt = 0.016;
  const PACE = 1.25; // how fast the scenes cycle
  const QUICK = 1.2; // how fast they move
  const oWalk = (tx: number, speed = 70) => {
    const d = tx - O.x;
    if (Math.abs(d) < 3) return true;
    O.face = Math.sign(d);
    O.x += Math.sign(d) * Math.min(Math.abs(d), speed * QUICK * dt);
    O.walk += dt * ((speed * QUICK) / 7);
    return false;
  };
  const oHop = (v = 320) => {
    if (O.lift <= 0 && O.hopV <= 0) O.hopV = v;
  };
  const bFly = (tx: number, ty: number, top = 260) => {
    B.perched = false;
    const dx = tx - B.x;
    const dy = ty - B.y;
    const d = Math.hypot(dx, dy) || 1;
    const sp = Math.min(top * QUICK, d * 3);
    const k = Math.min(1, dt * 4);
    B.vx += ((dx / d) * sp - B.vx) * k;
    B.vy += ((dy / d) * sp - B.vy) * k;
    B.x += B.vx * dt;
    B.y += B.vy * dt;
    B.flap += dt * 16;
    if (Math.abs(B.vx) > 15) B.face = Math.sign(B.vx);
    return d;
  };
  const bLandAt = (tx: number, ty: number) => {
    if (B.perched && Math.abs(B.x - tx) < 2 && Math.abs(B.y - ty) < 2) return true;
    if (bFly(tx, ty, 240) < 4) {
      B.x = tx;
      B.y = ty;
      B.vx = B.vy = 0;
      B.perched = true;
      B.squash = 0.2;
      return true;
    }
    return false;
  };
  const bHop = (v = 260) => {
    if (B.perched && B.lift <= 0 && B.hopV <= 0) B.hopV = v;
  };
  const headY = () => ground - O.lift - O_TOP + 3;

  // ---- scenes
  let scene: SceneName = birdHere ? 'happy' : 'solo';
  let st = 0; // time in scene
  let bag: SceneName[] = [];
  const nextScene = () => {
    if (!birdHere) return go('solo');
    if (!bag.length)
      bag = (['chase', 'fight', 'happy', 'sleep'] as SceneName[]).sort(() => Math.random() - 0.5);
    go(bag.pop()!);
  };
  const go = (s: SceneName) => {
    scene = s;
    st = 0;
    O.eyes = 'open';
    O.mouth = 'small';
    B.eyes = 'open';
    soloTarget = O.x;
    soloRest = 0;
  };
  let soloTarget = 0;
  let soloRest = 0;
  let dustFor = 0;

  const scenes: Record<SceneName, () => boolean> = {
    // bird just arrived: lands beside the orange, both bounce and beam
    greet() {
      const side = B.x > O.x ? 1 : -1;
      O.face = side;
      if (bLandAt(O.x + side * 62, ground)) {
        B.face = -side;
        O.eyes = B.eyes = 'happy';
        O.mouth = 'smile';
        if (st % 0.6 < dt * PACE) {
          oHop(280);
          bHop(220);
        }
        if (Math.random() < dt * 4) heartsAt((O.x + B.x) / 2, ground - 60, 1);
      }
      return st > 3.2;
    },
    // first the orange chases the bird, then the bird chases the orange
    chase() {
      const half = st < 4;
      const fly = w * 0.5 + Math.sin(st * 1.3) * (w * 0.42);
      if (half) {
        bFly(fly, ground - 28 - Math.abs(Math.sin(st * 4)) * 26, 300);
        B.eyes = 'happy';
        O.mouth = 'o';
        oWalk(B.x - B.face * 30, 120);
        if (O.lift <= 0 && Math.random() < dt * 3) oHop(260);
      } else {
        const away = B.x > O.x ? 40 : w - 40;
        oWalk(away, 130);
        O.mouth = 'o';
        if (O.lift <= 0 && Math.random() < dt * 4) oHop(240);
        bFly(O.x - O.face * 46, headY() - 24 + Math.sin(st * 6) * 8, 280);
        B.eyes = 'open';
        if (Math.abs(O.x - away) < 6) O.face = -O.face;
      }
      return st > 8;
    },
    // face off, scuffle in a dust cloud, then make up
    fight() {
      const mid = Math.min(Math.max(O.x, 90), w - 90);
      if (st < 1.6) {
        oWalk(mid - 28, 90);
        if (bLandAt(mid + 30, ground)) B.face = -1;
        O.face = 1;
        O.eyes = B.eyes = 'angry';
        O.mouth = 'grit';
        if (st > 1.1) O.jitter = B.jitter = 2;
      } else if (st < 4.2) {
        dustFor = 0.2;
        O.jitter = B.jitter = 5;
        if (Math.random() < dt * 14)
          puffs.push({
            x: mid + rand(-30, 30),
            y: ground - rand(20, 60),
            r: rand(10, 20),
            life: 1,
            kind: Math.random() < 0.5 ? 1 : 2,
            vx: rand(-120, 120),
            vy: rand(-160, -60),
          });
      } else {
        O.jitter = B.jitter = 0;
        O.eyes = B.eyes = st < 5 ? 'closed' : 'happy';
        O.mouth = st < 5 ? 'o' : 'smile';
        if (st > 5.2 && Math.random() < dt * 3) heartsAt(mid, ground - 60, 1);
      }
      return st > 6.4;
    },
    // a happy bounce, the bird looping round the orange
    happy() {
      O.eyes = B.eyes = 'happy';
      O.mouth = 'smile';
      if (O.lift <= 0 && st % 0.55 < dt * PACE) oHop(340);
      const a = st * 3;
      bFly(O.x + Math.cos(a) * 64, ground - 55 + Math.sin(a) * 26, 340);
      return st > 5.5;
    },
    // nap: the orange sits, the bird settles on its head; both doze
    sleep() {
      const spot = w * 0.55;
      if (oWalk(spot, 60)) {
        O.eyes = st > 2 ? 'closed' : 'open';
        if (bLandAt(O.x - 4, headY())) {
          B.face = O.face;
          B.eyes = st > 3 ? 'closed' : 'open';
        }
      }
      return st > 10;
    },
    // no bird: the orange potters about, rests and naps
    solo() {
      if (soloRest > 0) {
        soloRest -= dt;
        O.eyes = soloRest < 3 ? 'closed' : 'open';
        if (soloRest <= 0) soloTarget = rand(40, w - 40);
      } else if (oWalk(soloTarget, 50)) {
        O.eyes = 'open';
        soloRest = rand(3, 7);
      }
      if (birdHere) return true;
      return false;
    },
  };

  // ---- the bird joins and leaves
  addEventListener('mascot:bird-arrive', (e) => {
    const d = (e as CustomEvent).detail as { x: number; y: number; face: number };
    B.x = d.x;
    B.y = d.y;
    B.face = d.face;
    B.vx = B.vy = 0;
    B.perched = false;
    birdHere = birdOn;
    if (birdHere) go('greet');
    wake();
  });
  addEventListener('mascot:bird-leave', () => {
    birdHere = false;
    go('solo');
  });
  addEventListener('mascot:bird-toggle', (e) => {
    birdOn = (e as CustomEvent).detail.on;
    birdHere = birdOn && !fine;
    if (birdHere) {
      B.x = w + 40;
      B.y = 20;
      go('greet');
    } else go('solo');
  });
  if (birdHere) {
    B.x = w * 0.7;
    B.y = 0;
  }

  // Click either of them for hearts and a hop.
  addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !ok) return;
    const r = cv.getBoundingClientRect();
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    if (Math.hypot(mx - O.x, my - (ground - O.lift - O_TOP / 2)) < 38) {
      heartsAt(O.x, ground - O_TOP - 8, 5);
      oHop(320);
      O.blush = 1.5;
      wake();
    } else if (birdHere && Math.hypot(mx - B.x, my - (B.y - B.lift - 20)) < 26) {
      heartsAt(B.x, B.y - 44, 5);
      bHop(240);
      B.blush = 1.5;
      wake();
    }
  });

  // ---- loop
  let t = 0;
  let blink = 0;
  let blinkIn = 2;
  function step() {
    t += dt;
    st += dt * PACE;
    if (scenes[scene]()) nextScene();

    // the orange's hops
    if (O.lift > 0 || O.hopV > 0) {
      O.lift += O.hopV * dt;
      O.hopV -= 1400 * dt;
      if (O.lift <= 0) {
        O.lift = 0;
        O.hopV = 0;
        O.squash = 0.2;
      }
    }
    // the bird's hops (when standing)
    if (B.perched && (B.lift > 0 || B.hopV > 0)) {
      B.lift += B.hopV * dt;
      B.hopV -= 1200 * dt;
      if (B.lift <= 0) {
        B.lift = 0;
        B.hopV = 0;
        B.squash = 0.18;
      }
    }
    // a bird asleep on the orange's head rides along with it
    if (scene === 'sleep' && B.perched && Math.abs(B.x - (O.x - 4)) < 3) B.y = headY();
    O.squash *= Math.pow(0.003, dt);
    B.squash *= Math.pow(0.003, dt);
    O.blush = Math.max(0, O.blush - dt * 0.5);
    B.blush = Math.max(0, B.blush - dt * 0.5);
    O.x = Math.min(Math.max(O.x, 34), w - 34);
    blinkIn -= dt;
    if (blinkIn <= 0) {
      blink = 0.13;
      blinkIn = rand(2, 5);
    }
    blink = Math.max(0, blink - dt);
    dustFor = Math.max(0, dustFor - dt);
    for (const p of hearts) {
      p.life -= dt * 0.7;
      p.y -= dt * 40;
      p.x += p.vx * dt;
    }
    while (hearts.length && hearts[0].life <= 0) hearts.shift();
    for (const p of puffs) {
      p.life -= dt * 1.6;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
    }
    while (puffs.length && puffs[0].life <= 0) puffs.shift();
  }

  function star(x: number, y: number, r: number, a: number) {
    c.fillStyle = `rgba(255,210,63,${a})`;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const th = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      c.lineTo(x + Math.cos(th) * rr, y + Math.sin(th) * rr);
    }
    c.fill();
  }

  function draw() {
    c.clearRect(0, 0, w, h);
    const blinkEyes = (e: Eyes): Eyes => (blink > 0 && e === 'open' ? 'closed' : e);
    const j = () => rand(-1, 1);
    // shadows
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath();
    c.ellipse(O.x, ground + 2, 32 * OS * (1 - O.lift / 200), 5, 0, 0, Math.PI * 2);
    c.fill();
    const asleepO = O.eyes === 'closed' && (scene === 'sleep' || scene === 'solo');
    drawOrange(
      c,
      O.x + j() * O.jitter,
      ground - O.lift + j() * O.jitter,
      {
        face: O.face,
        squash: O.squash,
        breathe: Math.sin(t * (asleepO ? 1.6 : 3)) * 0.03,
        eyes: blinkEyes(O.eyes),
        mouth: O.mouth,
        blush: O.blush,
        walk: O.lift <= 0 ? O.walk : 0,
        leaf: Math.sin(t * 2) * 0.15,
        ink: INK,
      },
      OS,
    );
    if (asleepO) drawZzz(c, O.x + 24, ground - O_TOP - 6, t, INK, 13);
    if (birdHere) {
      const asleepB = B.eyes === 'closed' && scene === 'sleep';
      drawBird(
        c,
        B.x + j() * B.jitter,
        B.y - B.lift + j() * B.jitter,
        {
          face: B.face,
          squash: B.squash,
          breathe: Math.sin(t * 3) * 0.03,
          flap: B.perched ? null : B.flap,
          eyes: blinkEyes(B.eyes),
          blush: B.blush,
          ink: INK,
        },
        BS,
      );
      if (asleepB) drawZzz(c, B.x + 12, B.y - 46, t + 0.4, INK, 11);
    }
    // the scuffle's dust cloud, with stars and bits flying out
    if (dustFor > 0) {
      const mid = (O.x + B.x) / 2;
      c.fillStyle = 'rgba(238,242,248,0.92)';
      c.strokeStyle = INK;
      c.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + t * 6;
        const cx = mid + Math.cos(a) * 28 + j() * 3;
        const cy = ground - 34 + Math.sin(a) * 16 + j() * 3;
        c.beginPath();
        c.arc(cx, cy, 22 + Math.sin(t * 20 + i) * 3, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = 'rgba(120,130,150,0.9)';
      c.font = '800 16px system-ui, sans-serif';
      c.fillText('#!', mid - 10 + j() * 3, ground - 36 + j() * 3);
    }
    for (const p of puffs) {
      if (p.kind === 1) star(p.x, p.y, p.r * 0.6, p.life);
      else {
        c.fillStyle = `rgba(238,242,248,${p.life * 0.8})`;
        c.beginPath();
        c.arc(p.x, p.y, p.r * 0.5, 0, Math.PI * 2);
        c.fill();
      }
    }
    for (const p of hearts) drawHeart(c, p.x, p.y, p.life, 6);
  }

  let raf = 0;
  let last = 0;
  let onScreen = false;
  const frame = (now: number) => {
    raf = 0;
    if (!onScreen || !ok || document.hidden) return;
    dt = Math.min(0.033, (now - (last || now)) / 1000) || 0.016;
    last = now;
    step();
    draw();
    raf = requestAnimationFrame(frame);
  };
  function wake() {
    if (!raf && onScreen && ok && !document.hidden) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  }
  new IntersectionObserver(([en]) => {
    onScreen = en.isIntersecting;
    wake();
  }).observe(cv);
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(measure).observe(wrap);
  document.fonts?.ready.then(measure);
  measure();
}
