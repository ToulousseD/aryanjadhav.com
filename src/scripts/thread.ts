/**
 * Home page doodle thread: one hand-drawn line that draws itself down the page as you scroll,
 * in long, easy curves:
 *   down the margin from "Hi" → under the buttons → one big circle round the photo → down
 *   the margin → a big loop in the space before "My work" → down the right edge beside the
 *   cards → a second big loop under them → down the margin → one circle round the paper
 *   plane → and finally an underline under "Say hi".
 * It only travels through gaps and margins, so it never crosses text. Scrolling back up
 * un-draws it; a dot marks the pen tip.
 *
 * Wide screens only (the route needs the desktop layout). With reduced motion it is
 * drawn in full straight away.
 */

const SVG = 'http://www.w3.org/2000/svg';

type P = [number, number];
type Box = { l: number; r: number; t: number; b: number; cx: number; cy: number; w: number; h: number };

// Catmull-Rom through the points, as cubic Béziers: a smooth, pen-like curve.
function smooth(pts: P[]) {
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

// A tiny seeded random, so the wobble is the same on every visit.
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function box(el: Element | null, words = false): Box | null {
  if (!el) return null;
  let r: DOMRect;
  if (words) {
    const range = document.createRange();
    range.selectNodeContents(el);
    r = range.getBoundingClientRect();
  } else r = el.getBoundingClientRect();
  if (!r.width && !r.height) return null;
  const l = r.left + scrollX;
  const t = r.top + scrollY;
  return {
    l,
    t,
    r: l + r.width,
    b: t + r.height,
    w: r.width,
    h: r.height,
    cx: l + r.width / 2,
    cy: t + r.height / 2,
  };
}

export function startThread() {
  const wide = matchMedia('(min-width: 64rem)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('doodle-thread');
  Object.assign(svg.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    pointerEvents: 'none',
    zIndex: '5',
    overflow: 'visible',
  });
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'var(--pop)');
  path.setAttribute('stroke-width', '3');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  const tip = document.createElementNS(SVG, 'circle');
  tip.setAttribute('r', '5');
  tip.setAttribute('fill', 'var(--pop)');
  svg.append(path, tip);

  let total = 0;
  let samples: { len: number; y: number }[] = [];
  let drawn = 0;
  let target = 0;
  let raf = 0;
  let on = false;

  const build = () => {
    const q = (s: string) => document.querySelector(s);
    const hello = box(q('.hero .hello'), true);
    const footHead = box(q('.site-footer .heading'), true);
    if (!hello || !footHead || !wide.matches) {
      svg.remove();
      on = false;
      return;
    }
    if (!svg.isConnected) document.body.append(svg);
    on = true;
    const docW = document.documentElement.clientWidth;
    const docH = document.documentElement.scrollHeight;
    svg.setAttribute('width', String(docW));
    svg.setAttribute('height', String(docH));
    svg.setAttribute('viewBox', `0 0 ${docW} ${docH}`);

    const rnd = seeded(11);
    const L = hello.l; // content's left edge
    const wrapEl = q('.hero');
    const wrapBox = box(wrapEl);
    const padR = wrapEl ? parseFloat(getComputedStyle(wrapEl).paddingRight) || L : L;
    const R = wrapBox ? wrapBox.r - padR : docW - L; // content's right edge
    const gxL = Math.max(14, L / 2); // left margin lane
    const gxR = Math.min(docW - 14, (R + docW) / 2); // right margin lane
    const lane = Math.max(6, Math.min(L, docW - R) / 2 - 6); // how far the line may wobble in a margin

    const pts: P[] = [];
    const at = () => pts[pts.length - 1];
    // A slightly wobbly run from the pen to (x, y). amp is kept small so it stays in its gap.
    const go = (x: number, y: number, amp = 5, step = 44) => {
      const [x0, y0] = at();
      const dx = x - x0;
      const dy = y - y0;
      const d = Math.hypot(dx, dy);
      const n = Math.max(1, Math.round(d / step));
      const nx = -dy / (d || 1);
      const ny = dx / (d || 1);
      const ph = rnd() * 6;
      for (let s = 1; s <= n; s++) {
        const f = s / n;
        const w = s === n ? 0 : Math.sin(ph + s * 1.7) * amp * Math.sin(Math.PI * f);
        pts.push([x0 + dx * f + nx * w, y0 + dy * f + ny * w]);
      }
    };
    // Round an object: an ellipse with radii a, b from angle `from`, turning `sweep` radians
    // (positive = clockwise on screen). `drift` lets the loop slide a little, like a real pen.
    const orbit = (
      cx: number,
      cy: number,
      a: number,
      b: number,
      from: number,
      sweep: number,
      drift: P = [0, 0],
    ) => {
      const n = Math.max(10, Math.round((Math.abs(sweep) * Math.max(a, b)) / 14));
      for (let s = 0; s <= n; s++) {
        const f = s / n;
        const th = from + sweep * f;
        pts.push([cx + Math.cos(th) * a + drift[0] * f, cy + Math.sin(th) * b + drift[1] * f]);
      }
    };

    // Gentle runs: few points, so the curve between them is long and smooth.
    const run = (x: number, y: number) => go(x, y, 2, 140);
    const margin = (x: number, y: number) => go(x, y, Math.min(4, lane), 140);

    // 1. Start beside "Hi" and drift down the margin to the buttons.
    pts.push([gxL, hello.cy]);
    const actions = box(q('.hero .actions'));
    const hero = box(q('.hero'));
    const portrait = box(q('.hero .portrait'));
    if (actions && hero && portrait) {
      margin(gxL, actions.cy);
      // 2. One long curve out under the buttons to the bottom of the photo, one big circle
      //    round it, then off its bottom-left, down into the gap under the hero.
      const a = portrait.w / 2 + 34;
      const b = portrait.h / 2 + 34;
      const underY = Math.min(actions.b + 40, hero.b - 20);
      pts.push([actions.l + actions.w * 0.6, underY]);
      orbit(portrait.cx, portrait.cy, a, b, Math.PI / 2, Math.PI * 2.25, [0, 10]);
      const lowY = Math.max(at()[1] + 30, hero.b - 30);
      run(at()[0] - 30, lowY);
      run(gxL, lowY + 10);
    }

    // 3. Down the margin past "What I'm curious about", then a big loop in the open space
    //    before "My work", and on to the right edge.
    const list = box(q('.interest-list'));
    const work = box(q('.selected .section-head'));
    const cards = box(q('.selected .cards'));
    if (list) margin(gxL, list.b - 10);
    if (list && work) {
      const gapT = list.b;
      const gapB = work.t;
      const r = Math.min(60, (gapB - gapT) / 2 - 8);
      const cy = (gapT + gapB) / 2;
      if (r > 22) {
        const cx = docW * 0.45;
        run(cx - r * 1.6, cy + r * 0.4);
        orbit(cx, cy, r * 1.25, r, Math.PI * 0.85, Math.PI * 2.3, [10, 0]);
        run(gxR, cy + r * 0.5);
      } else run(gxR, cy);
    }

    // 4. Down the right edge beside the cards (never between them), then a second big loop
    //    in the space under them, and back to the left margin by "Other projects".
    const more = box(q('#more-heading'), true);
    if (cards) {
      margin(gxR, cards.cy);
      margin(gxR, cards.b + 20);
      if (more) {
        const gapT = cards.b;
        const gapB = more.t;
        const r = Math.min(64, (gapB - gapT) / 2 - 10);
        const cy = (gapT + gapB) / 2;
        if (r > 22) {
          const cx = docW * 0.58;
          run(cx + r * 1.6, cy - r * 0.2);
          orbit(cx, cy, r * 1.3, r, 0, Math.PI * 2.4, [-12, 0]);
          run(gxL, more.cy);
        } else run(gxL, more.cy);
      }
    }

    // 5. Down the margin past the other projects.
    const moreList = box(q('.more-list'));
    if (moreList) margin(gxL, moreList.b);

    // 6. Into the footer, across the top to the paper plane, one big circle round it, back,
    //    and finish as an underline under "Say hi".
    const foot = box(q('.site-footer'));
    const plane = box(q('.site-footer .plane'));
    if (foot && plane) {
      const bandY = foot.t + Math.max(18, (footHead.t - foot.t) * 0.45);
      margin(gxL, bandY);
      const r = Math.max(plane.w, plane.h) / 2 + 18;
      run(plane.cx - r * 1.1, bandY);
      orbit(plane.cx, plane.cy, r, r * 0.85, Math.PI, Math.PI * 2.5, [-6, 0]);
      run(at()[0] - 40, bandY + 10);
      run(gxL, bandY + 12);
    }
    margin(gxL, footHead.cy);
    const uy = footHead.b + 6;
    go(footHead.l + 4, uy - 2, 0, 40);
    const x1 = footHead.r + 10;
    const n = Math.max(4, Math.round((x1 - footHead.l) / 30));
    for (let s = 1; s <= n; s++)
      pts.push([footHead.l + ((x1 - footHead.l) * s) / n, uy + Math.sin(s * 1.3) * 2.5]);
    pts.push([x1 + 10, uy - 10]);

    path.setAttribute('d', smooth(pts));
    total = path.getTotalLength();
    path.style.strokeDasharray = `${total} ${total}`;
    // Sample the path: for each length, the furthest-down point reached so far.
    samples = [];
    let maxY = -Infinity;
    const N = 900;
    for (let i = 0; i <= N; i++) {
      const len = (total * i) / N;
      maxY = Math.max(maxY, path.getPointAtLength(len).y);
      samples.push({ len, y: maxY });
    }
    update(true);
  };

  // How far the pen should be, from how far down the page you are: a little below the
  // middle of the screen, so the line is drawn where you look.
  const goal = () => {
    if (reduce) return total;
    const max = document.documentElement.scrollHeight - innerHeight;
    // Near the bottom, it speeds up so it always finishes at "Say hi".
    const nearEnd = Math.min(1, Math.max(0, (scrollY - (max - innerHeight * 0.8)) / (innerHeight * 0.8)));
    const penY = scrollY + innerHeight * (0.6 + 0.6 * nearEnd);
    if (!samples.length) return 0;
    if (penY >= samples[samples.length - 1].y) return total;
    let lo = 0;
    let hi = samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].y < penY) lo = mid + 1;
      else hi = mid;
    }
    return samples[lo].len;
  };

  const paint = () => {
    path.style.strokeDashoffset = String(total - drawn);
    const showTip = drawn > 2 && drawn < total - 2;
    tip.style.display = showTip ? '' : 'none';
    if (showTip) {
      const p = path.getPointAtLength(drawn);
      tip.setAttribute('cx', p.x.toFixed(1));
      tip.setAttribute('cy', p.y.toFixed(1));
    }
  };

  // The pen eases toward its goal: 6% of the way each frame (at least 6px), so it glides
  // along behind the scroll rather than jumping.
  const tick = () => {
    raf = 0;
    const diff = target - drawn;
    const stepBy = Math.sign(diff) * Math.max(Math.abs(diff) * 0.06, 6);
    drawn = Math.abs(stepBy) >= Math.abs(diff) ? target : drawn + stepBy;
    paint();
    if (drawn !== target) raf = requestAnimationFrame(tick);
  };

  function update(jump = false) {
    if (!on) return;
    target = goal();
    if (jump) {
      drawn = target;
      paint();
      return;
    }
    if (!raf) raf = requestAnimationFrame(tick);
  }

  addEventListener('scroll', () => update(), { passive: true });
  let t = 0;
  const rebuild = () => {
    clearTimeout(t);
    t = window.setTimeout(build, 120);
  };
  new ResizeObserver(rebuild).observe(document.body);
  wide.addEventListener('change', rebuild);
  document.fonts?.ready.then(build);
  addEventListener('load', build);
  build();
}
