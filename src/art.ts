// Hand-drawn-ish SVG art, all inline so there is nothing to download.
const ink = "#3b2616";

export const compassRose = (size = 120) => `
<svg viewBox="-100 -100 200 200" width="${size}" height="${size}" aria-hidden="true">
  <g fill="none" stroke="${ink}" stroke-width="1.4">
    <circle r="86"/><circle r="80" stroke-width=".7"/><circle r="52" stroke-width=".7" stroke-dasharray="2 3"/>
    ${Array.from({ length: 32 }, (_, i) => { const a = (i * Math.PI) / 16, r1 = i % 4 === 0 ? 74 : 80, x1 = Math.sin(a), y1 = -Math.cos(a); return `<line x1="${x1 * r1}" y1="${y1 * r1}" x2="${x1 * 86}" y2="${y1 * 86}"/>`; }).join("")}
  </g>
  <g stroke="${ink}" stroke-width="1" stroke-linejoin="round">
    <path d="M0-92 L11-11 L92 0 L11 11 L0 92 L-11 11 L-92 0 L-11-11Z" fill="#f1e3bd"/>
    <path d="M0-92 L11-11 L0 0Z M92 0 L11 11 L0 0Z M0 92 L-11 11 L0 0Z M-92 0 L-11-11 L0 0Z" fill="${ink}"/>
    <path d="M0-60 L40-40 L60 0 L40 40 L0 60 L-40 40 L-60 0 L-40-40Z" fill="none" stroke-width=".8"/>
    <path d="M0-60 L8-8 L-8-8Z" fill="#9e2a1f"/>
  </g>
  <text y="-94" text-anchor="middle" font-family="Pirata One, serif" font-size="22" fill="${ink}" stroke="#f1e3bd" stroke-width="3" paint-order="stroke">N</text>
</svg>`;

export const ship = `
<svg viewBox="0 0 120 110" width="86" height="79" aria-hidden="true" fill="none" stroke="${ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
  <path d="M60 8 V82"/>
  <path d="M60 14 C86 22 92 44 86 62 L60 62Z" fill="#f1e3bd"/><path d="M60 18 C36 26 30 42 34 56 L60 56Z" fill="#f1e3bd"/>
  <path d="M60 8 L82 14 L60 20Z" fill="#9e2a1f"/>
  <path d="M14 78 C30 92 90 92 106 78 L98 66 H22Z" fill="#c8a56a"/><path d="M26 74 H94 M30 82 H90" stroke-width="1"/>
  <path d="M6 100 q8 -6 16 0 t16 0 t16 0 t16 0 t16 0 t16 0" stroke-width="1.6"/>
  <path d="M42 36 q18 8 32 0 M44 46 q16 6 28 0" stroke-width="1"/>
</svg>`;

export const serpent = `
<svg viewBox="0 0 160 90" width="120" height="68" aria-hidden="true" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M4 80 q10 -6 20 0 t20 0" stroke-width="1.5"/>
  <path d="M28 78 C26 40 52 40 54 64 C56 40 82 36 84 62 C86 36 112 30 114 56 C116 26 128 16 140 20" fill="none" stroke-width="3.4"/>
  <path d="M140 20 C150 14 156 20 152 26 C148 30 142 28 140 24Z" fill="#c8a56a"/><circle cx="148" cy="21" r="1.4" fill="${ink}"/>
  <path d="M152 26 l5 4 M152 26 l-1 6" stroke-width="1.2"/>
  <path d="M54 64 l-3 -8 l8 4 M84 62 l-3 -8 l8 4 M114 56 l-3 -8 l8 4" stroke-width="1.6"/>
  <path d="M60 82 q10 -6 20 0 t20 0 t20 0" stroke-width="1.5"/>
</svg>`;

export const icons: Record<string, string> = {
  anchor: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="6" r="3"/><path d="M16 9v19M10 14h12M5 19c0 6 5 9 11 9s11-3 11-9M5 19l-2 3M27 19l2 3"/></svg>`,
  wave: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2 11q4-5 7 0t7 0 7 0 7 0M2 18q4-5 7 0t7 0 7 0 7 0M2 25q4-5 7 0t7 0 7 0 7 0"/></svg>`,
  bay: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h26v6c-8 0-6 14-13 14S11 12 3 12Z"/></svg>`,
  strait: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h10c0 8-3 10-3 12s3 6 3 12H3ZM29 4H19c0 8 3 10 3 12s-3 6-3 12h10Z"/></svg>`,
  lake: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 15c0-6 6-9 12-8s10 5 9 10-7 8-13 7-8-4-8-9Z"/><path d="M11 15q3-3 5 0t5 0"/></svg>`,
  river: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 3c8 3-2 8 4 12s-4 8 2 14M26 3c-6 4 4 9-2 12s4 7-2 14" stroke-width="2.2"/></svg>`,
  region: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M4 8l9-3 8 3 7-2v18l-7 2-8-3-9 3Z M13 5v18M21 8v18"/></svg>`,
  city: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M4 28V14h7v14M11 28V7h9v21M20 28V16h8v12M3 28h26M14 11h3M14 16h3M14 21h3"/></svg>`,
  flag: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M7 29V4M7 6h18l-4 5 4 5H7"/></svg>`,
  spy: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20 22 8l3 6L6 26ZM22 8l5-3 2 4-4 3M9 18l4 6"/></svg>`,
  back: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 10 16l10 10"/></svg>`,
  sound: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h5l7-6v20l-7-6H5ZM22 11c2 3 2 7 0 10M25 8c4 5 4 11 0 16"/></svg>`,
  mute: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h5l7-6v20l-7-6H5ZM23 12l6 8M29 12l-6 8"/></svg>`,
  skull: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3c-6 0-10 4-10 10 0 4 2 6 4 7v4h12v-4c2-1 4-3 4-7 0-6-4-10-10-10Z"/><circle cx="12" cy="14" r="2.4" fill="currentColor"/><circle cx="20" cy="14" r="2.4" fill="currentColor"/><path d="M16 17l-1.4 3h2.8ZM13 24v3M16 24v3M19 24v3"/></svg>`,
  heart: `<svg viewBox="0 0 32 32"><path d="M16 28S4 20 4 11a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 9-12 17-12 17Z" fill="currentColor"/></svg>`,
  gear: `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="16" r="4.5"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3"/></svg>`,
};

export const xMark = `<svg viewBox="0 0 60 60" width="64" height="64"><g stroke="#9e2a1f" stroke-width="9" stroke-linecap="round" fill="none"><path class="x1" d="M10 11 49 50"/><path class="x2" d="M50 9 11 49"/></g><g stroke="#3b2616" stroke-width="2" stroke-linecap="round" fill="none" opacity=".55"><path d="M10 11 49 50M50 9 11 49"/></g></svg>`;
