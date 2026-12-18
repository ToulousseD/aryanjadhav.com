/**
 * Hand-drawn line doodles, redrawn as single strokes from the doodle sheet
 * (doodles-gemini-preview.png) so they can draw themselves in on page load.
 * Each is a 64 × 64 drawing made only of strokes; colour and weight come from CSS.
 * To swap one for your own SVG, replace its markup here and keep the name.
 */
export const doodles = {
  'two-clocks': `
    <circle cx="17" cy="34" r="13"/>
    <path d="M17 34V25M17 34l6 4M17 22.5v2M17 43.5v2M5.5 34h2M26.5 34h2"/>
    <circle cx="47" cy="34" r="13"/>
    <path d="M47 34v-9M47 34l-7-3M47 22.5v2M47 43.5v2M35.5 34h2M56.5 34h2"/>`,
  'tick-box': `
    <path d="M44 28v20c0 2-1 3-3 3H15c-2 0-3-1-3-3V22c0-2 1-3 3-3h20"/>
    <path d="M19 33l9 9L55 11"/>`,
  museum: `
    <path d="M8 22 32 9l24 13z"/>
    <path d="M10 26h44M15 29v17M24 29v17M40 29v17M49 29v17"/>
    <path d="M29 46v-9h6v9M8 47h48M5 52h54"/>`,
  'line-chart': `
    <path d="M10 8v46h48M6 13l4-5 4 5M53 50l5 4-5 4"/>
    <path d="M15 44l9-11 9 5 9-14 9-9M45 14h7v7"/>
    <circle cx="24" cy="33" r="2"/><circle cx="33" cy="38" r="2"/><circle cx="42" cy="24" r="2"/>`,
  'question-bubble': `
    <path d="M32 10C17 10 7 18 7 29c0 7 4 12 10 15l-3 10 12-8c2 1 4 1 6 1 15 0 25-8 25-18S47 10 32 10z"/>
    <path d="M26 24c0-5 4-7 7-7 4 0 6 3 6 6 0 4-6 5-6 10"/>
    <circle cx="33" cy="39.5" r="1.4"/>`,
  'balance-scale': `
    <circle cx="32" cy="9" r="2.5"/>
    <path d="M32 12v40M22 53h20M11 18h42"/>
    <path d="M14 18 7 34M14 18l7 16M4 34c3 7 15 7 19 0z"/>
    <path d="M50 18l-7 16M50 18l7 16M41 34c3 7 15 7 19 0z"/>`,
  lightbulb: `
    <path d="M24 39c-7-4-9-11-7-17 2-7 8-11 15-11s13 4 15 11c2 6 0 13-7 17v5H24z"/>
    <path d="M25 48h14M27 52h10M28 38l1-9 3 4 3-4 1 9"/>
    <path d="M32 2v4M11 11l3 3M53 11l-3 3M4 27h4M56 27h4"/>`,
  cursor: `<path d="M15 8v38l10-9 7 16 7-3-7-16h13z"/>`,
  'paper-plane': `
    <path d="M6 29 58 10 45 50l-14-12z"/>
    <path d="M58 10 31 38l-2 12 7-8"/>
    <path d="M3 54c6-1 12-4 16-8"/>`,
  pencil: `
    <path d="M13 51l4-12 29-29 8 8-29 29z"/>
    <path d="M17 39l8 8M41 15l8 8M13 51l7-3"/>`,
  magnifier: `
    <circle cx="27" cy="27" r="17"/>
    <path d="M40 40l15 15M18 21c2-4 5-6 9-6"/>`,
  wrench: `<path d="M45 8c-7-2-14 4-12 12L11 42c-3 3-3 7 0 10s7 3 10 0l22-22c8 2 14-5 12-12l-7 6-6-2-2-6z"/>`,
  ticket: `
    <path d="M8 21 52 11l2 8c-4 1-5 7-1 9l2 7-44 10-2-8c4-1 5-7 1-9z"/>
    <path d="M44 14l1 5M45.6 23l1 5M47.2 32l1 5"/>`,
  'hand-waving': `
    <path d="M22 57c-6-7-10-15-10-22 0-3 3-4 5-2l4 6-3-22c0-4 5-4 6 0l2 14V10c0-4 5-4 5 0l1 19 2-17c1-4 6-3 5 1l-1 19 4-13c1-4 6-3 5 1l-4 21c-2 8-5 13-9 16"/>
    <path d="M52 10c3 3 3 7 1 10M57 7c4 5 4 11 1 15M9 14c-3 3-3 7-1 10"/>`,
  envelope: `<path d="M8 16h48v32H8z"/><path d="M8 16l24 18 24-18"/>`,
  dhol: `
    <path d="M14 18c10-4 26-4 36 0 4 10 4 20 0 30-10 4-26 4-36 0-4-10-4-20 0-30z"/>
    <ellipse cx="14" cy="33" rx="4" ry="15"/>
    <path d="M18 19l8 28 8-28 8 28 6-26"/>
    <path d="M18 59l12-4M36 59l14-6"/>`,
  microphone: `
    <circle cx="44" cy="18" r="10"/>
    <path d="M38 12l12 12M36 18l8 8M42 10l10 10"/>
    <path d="M37 25 14 50c-2 2-2 5 1 6 2 2 4 1 6-1l21-25"/>
    <path d="M14 56c-4 3-8 2-6 6"/>`,
  books: `
    <path d="M8 44h44v10H8zM12 33h42v10H12zM9 22h40v10H9z"/>
    <path d="M16 44v10M46 33v10M15 22v10"/>`,
  warning: `
    <path d="M32 8l26 46H6z"/>
    <path d="M32 24v14"/><circle cx="32" cy="45" r="1.4"/>`,
  'fork-road': `
    <path d="M32 58V40c0-10-10-16-22-22M32 40c0-10 10-16 22-22"/>
    <path d="M10 26c6 3 11 6 14 10M54 26c-6 3-11 6-14 10"/>`,
  wheelchair: `
    <circle cx="33" cy="11" r="4"/>
    <path d="M33 17v15h11l4 14 4-2M33 24h9"/>
    <path d="M25 28c-8 3-11 13-6 20 5 7 16 8 21 1"/>`,
  'coffee-cup': `
    <path d="M12 26h32v14c0 10-6 14-16 14s-16-4-16-14z"/>
    <path d="M44 30c8 0 10 8 2 12M22 18c-2-4 2-6 0-10M30 18c-2-4 2-6 0-10"/>`,
  sparkle: `<path d="M32 10c1 12 6 21 22 22-16 1-21 10-22 22-1-12-6-21-22-22 16-1 21-10 22-22z"/>`,
  squiggle: `<path d="M4 34c6-12 12 12 18 0s12 12 18 0 12 12 18 0"/>`,
} as const;

export type DoodleName = keyof typeof doodles;
