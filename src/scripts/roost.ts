/**
 * Finds places for the bird to sit on ordinary pages: on top of a word, or on a line or edge
 * (a picture, a table, a card, a border). A spot only counts if the bird fits there without
 * covering any text, and it stays attached to the page, so it scrolls along with its words.
 *
 * Only runs when the bird needs a new place, never per frame.
 */

export type Roost = {
  el: Element;
  /** Where the bird's feet go, in viewport px; null if the spot is gone. */
  point: () => { x: number; y: number } | null;
};

type Box = { l: number; r: number; t: number; b: number };

const HALF_W = 27; // room the bird needs either side of its feet
const TALL = 50; // and above them
const SKIP = 'nav, button, .toc, [aria-hidden="true"], [data-no-roost]';
const TEXT = 'h1, h2, h3, h4, p, li, dt, dd, blockquote, figcaption';
const EDGES = 'hr, img, table, figure, aside, section, article, li, ul, div, a';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const shuffle = <T>(list: T[]) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};
const boxOf = (r: DOMRect): Box => ({ l: r.left, r: r.right, t: r.top, b: r.bottom });
const onScreen = (r: DOMRect) => r.width > 4 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
const shown = (el: Element) =>
  el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true;

let pen: CanvasRenderingContext2D | null = null;

/** Everything on screen the bird must not cover: lines of text, pictures and controls. */
function obstacles(): Box[] {
  const out: Box[] = [];
  const range = document.createRange();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const near = new Map<Element, boolean>();
  while (walk.nextNode()) {
    const node = walk.currentNode;
    const el = node.parentElement;
    if (!el || !node.nodeValue?.trim()) continue;
    if (!near.has(el)) near.set(el, onScreen(el.getBoundingClientRect()));
    if (!near.get(el)) continue;
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) if (onScreen(r)) out.push(boxOf(r));
  }
  for (const el of document.querySelectorAll('img, video, button, input, main svg')) {
    const r = el.getBoundingClientRect();
    if (onScreen(r) && r.width > 24) out.push(boxOf(r));
  }
  return out;
}

const fits = (p: { x: number; y: number }, blocks: Box[]) => {
  if (p.y < 76 || p.y > innerHeight - 70) return false;
  if (p.x < HALF_W + 8 || p.x > document.documentElement.clientWidth - HALF_W - 8) return false;
  return !blocks.some(
    (b) =>
      (b.t + b.b) / 2 < p.y && // below its feet is what it is sitting on
      b.r > p.x - HALF_W &&
      b.l < p.x + HALF_W &&
      b.b > p.y - TALL &&
      b.t < p.y - 4,
  );
};

/** On top of a letter in the first line of el. */
function onText(el: Element, blocks: Box[]): Roost | null {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node: Node | null = null;
  while (walk.nextNode()) {
    if (walk.currentNode.nodeValue?.trim()) {
      node = walk.currentNode;
      break;
    }
  }
  const holder = node?.parentElement;
  if (!node || !holder || holder.closest(SKIP) || !shown(holder)) return null;
  const text = node.nodeValue!;
  const range = document.createRange();
  range.selectNodeContents(node);
  const line = range.getClientRects()[0];
  if (!line || !onScreen(line) || line.width < 40) return null;

  const cs = getComputedStyle(holder);
  pen ??= document.createElement('canvas').getContext('2d')!;
  pen.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;

  for (let tries = 0; tries < 14; tries++) {
    const i = Math.floor(Math.random() * text.length);
    if (!text[i].trim()) continue;
    const spot = document.createRange();
    spot.setStart(node, i);
    spot.setEnd(node, i + 1);
    const r = spot.getBoundingClientRect();
    if (!r.width || Math.abs(r.top - line.top) > 2) continue;
    // Rest the feet on the tops of the letters, not on the taller line box around them.
    let around = text.slice(Math.max(0, i - 1), i + 2);
    if (cs.textTransform === 'uppercase') around = around.toUpperCase();
    const m = pen.measureText(around);
    const drop = Math.max(0, m.fontBoundingBoxAscent - m.actualBoundingBoxAscent) + 1;
    const point = () => {
      const q = spot.getBoundingClientRect();
      return q.width ? { x: q.left + q.width / 2, y: q.top + drop } : null;
    };
    if (fits(point()!, blocks)) return { el, point };
  }
  return null;
}

/** On the top edge of a picture or table, or on a drawn line. */
function onEdge(el: Element, blocks: Box[]): Roost | null {
  const r = el.getBoundingClientRect();
  if (r.width < 120 || r.top < 76 || r.top > innerHeight - 70) return null;
  if (el.closest(SKIP) || !shown(el)) return null;
  if (!el.matches('img, hr')) {
    const cs = getComputedStyle(el);
    const clear = /^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.borderTopColor);
    if (!parseFloat(cs.borderTopWidth) || cs.borderTopStyle === 'none' || clear) return null;
  }
  for (let tries = 0; tries < 6; tries++) {
    const f = rand(0.1, 0.9);
    const point = () => {
      const q = el.getBoundingClientRect();
      return q.width ? { x: q.left + q.width * f, y: q.top + 1 } : null;
    };
    if (fits(point()!, blocks)) return { el, point };
  }
  return null;
}

/** A random free spot on screen, different from the last one if possible. */
export function findRoost(last: Element | null): Roost | null {
  const blocks = obstacles();
  const all = (sel: string) => [...document.querySelectorAll(`main :is(${sel})`)].filter((el) => el !== last);
  const visible = (el: Element) => onScreen(el.getBoundingClientRect());
  const texts = shuffle(all(TEXT).filter(visible)).map((el) => () => onText(el, blocks));
  const edges = shuffle(all(EDGES).filter(visible)).map((el) => () => onEdge(el, blocks));
  for (const list of Math.random() < 0.6 ? [texts, edges] : [edges, texts])
    for (const find of list) {
      const spot = find();
      if (spot) return spot;
    }
  return null;
}
