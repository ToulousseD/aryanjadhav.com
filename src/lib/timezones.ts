/** Working-hours maths for the time-zone diagram. All hours are on the India (IST, UTC+5:30) clock. */
export const IST = 5.5;

export type Zone = { id: string; label: string; utc: number };

export const wrap = (h: number) => ((h % 24) + 24) % 24;

export const fmt = (h: number) => {
  const w = wrap(h);
  const hh = Math.floor(w);
  const mm = Math.round((w - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

/** A local working day [start, end) converted to IST, split where it crosses midnight. */
export function segments(start: number, end: number, utc: number): [number, number][] {
  const s = wrap(start - utc + IST);
  const e = s + (end - start);
  return e <= 24
    ? [[s, e]]
    : [
        [s, 24],
        [0, e - 24],
      ];
}

export function overlap(a: [number, number][], b: [number, number][]) {
  const out: [number, number][] = [];
  for (const [s1, e1] of a)
    for (const [s2, e2] of b) {
      const s = Math.max(s1, s2),
        e = Math.min(e1, e2);
      if (e > s) out.push([s, e]);
    }
  return out;
}

export const inside = (h: number, segs: [number, number][]) => segs.some(([s, e]) => h >= s && h < e);
