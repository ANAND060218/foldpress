import stock from "./stock.json";
import type { Layer } from "./book";
export const actors = [
  "Pip",
  "Zoya",
  "Ari",
  "Mira",
  "Otto",
  "Rae",
  "Finn",
  "Nila",
  "Jia",
  "Sol",
  "Lumi",
  "Dev",
] as const;
export const items: Record<string, { pack: string; svg: string }> = stock;
export const library = [...actors, ...Object.keys(items)];
export const packOf = (key: string) =>
  Object.hasOwn(items, key) ? items[key].pack : "Characters";
export const packs = [...new Set(library.map(packOf))];
export const isActor = (v: string) => actors.some((a) => a === v);
export const shades = [
  "#ef5947",
  "#32827e",
  "#6658ae",
  "#2969bb",
  "#d23b6b",
  "#18868f",
];
export function costume(asset: string): Partial<Layer> {
  const n = actors.findIndex((k) => k === asset);
  return n < 0
    ? { asset }
    : {
        asset,
        color: shades[n % 6],
        skin: ["#bb714b", "#f5ae75", "#955438", "#ffd399"][n % 4],
        hair: ["#292436", "#4c2928", "#9c492e", "#262331", "#edaa4a"][n % 5],
        accent: ["#ffd166", "#f6ab6c", "#98dfd5", "#fbceb0"][n % 4],
        pose: n % 3 === 0 ? "Wave" : "Stand",
        face: "Happy",
      };
}
const tones = (svg: string) => [
  ...new Set(
    Array.from(
      svg.matchAll(
        /(?:fill|stroke|stop-color)="(#[A-Fa-f0-9]{6}|#[A-Fa-f0-9]{3})"/g,
      ),
      (m) => m[1],
    ),
  ),
];
export function inks(asset: string) {
  return Object.hasOwn(items, asset) ? tones(items[asset].svg) : [];
}
export function hex(c: string) {
  return c.length === 4
    ? "#" +
        c
          .slice(1)
          .split("")
          .map((a) => a + a)
          .join("")
    : c;
}
function tone(src: string, shade: number) {
  const num = parseInt(hex(src).slice(1), 16);
  return (
    "#" +
    [16, 8, 0]
      .map((k) => {
        const v = (num >> k) & 255;
        return Math.round(v + ((shade > 0 ? 255 - v : v) * shade) / 100)
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
  );
}
export function assetArt(l: Layer, frame = 0, speaking = false) {
  const key = l.asset!;
  const d = l.shade ?? 0;
  if (!isActor(key)) {
    if (!Object.hasOwn(items, key)) return "";
    const svg = items[key].svg,
      colors = tones(svg);
    const paint = svg.replace(
      /((?:fill|stroke|stop-color)=")(#[a-fA-F0-9]{3,6})"/g,
      (_, a, c) => a + tone(l.inks?.[colors.indexOf(c)] || c, d) + '"',
    );
    // Isolate each icon's gradient references, including copies in the same document.
    return (
      '<image width="100" height="100" href="data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="384" height="384" viewBox="0 0 128 128">' +
          paint +
          "</svg>",
      ) +
      '"/>'
    );
  }
  const i = actors.findIndex((s) => s === key),
    [shirt, skin, hair, accent] = [
      l.color,
      l.skin || "#ffc880",
      l.hair || "#342640",
      l.accent || "#ffd56b",
    ].map((c) => tone(c, d));
  const line = "#242039",
    face = l.face,
    smile = face === "Sad" ? "M45 44q5-5 10 0" : "M45 41q5 6 10 0";
  const phase = Math.sin((frame * Math.PI) / 2),
    run = l.pose === "Run",
    wave = l.pose === "Wave",
    cheer = l.pose === "Cheer";
  const limbs = [-1, 1]
    .map((s) => {
      const x = 50 + 6 * s,
        a = run ? s * (24 + phase * 15) : s * phase * 5;
      return `<g transform="rotate(${-a} ${x} 70)"><path stroke="${line}" stroke-width="7" d="M${x} 70v17"/><path fill="${accent}" d="M${x - 4} 85h8l${s * 3} 2q5 5 0 6h-11z"/></g>`;
    })
    .join("");
  const arms = [-1, 1]
    .map((s) => {
      const x = 50 + s * 12,
        up = cheer || (wave && s === 1),
        angle =
          -s *
          (up ? 135 + phase * 25 : run ? 57 + s * phase * 38 : 24 + phase * 8);
      return `<g transform="rotate(${angle} ${x} 57)"><rect x="${x - 3.5}" y="55" width="7" height="18" rx="3.5" fill="${shirt}"/><circle cx="${x}" cy="75" r="4" fill="${skin}"/></g>`;
    })
    .join("");
  const head = [
    '<path d="M27 30Q22 5 47 8Q57 2 68 8L65 12Q77 15 72 33L61 20Q43 29 27 30"/>',
    '<circle cx="31" cy="14" r="10"/><circle cx="69" cy="14" r="10"/><path d="M26 33Q22 6 50 9T74 33L56 17Q45 30 26 33"/>',
    '<path d="M27 31Q23 6 48 9T73 31L62 20L56 26L50 19L43 25L39 20Z"/>',
    '<path d="M25 49V25Q26 6 49 7T75 28V50L67 46L66 24H34L33 46Z"/>',
    Array.from(
      { length: 7 },
      (_, k) =>
        `<circle cx="${27 + 7.65 * k}" cy="${23 - 10 * Math.sin((k * Math.PI) / 6)}" r="7"/>`,
    ).join(""),
    '<path d="M26 34Q18 8 42 10L63 4L60 9Q80 10 73 37L65 21L37 23Z"/>',
  ][i % 6];
  const extra =
    i === 2 || i === 7
      ? `<path fill="${accent}" d="M26 22Q29 2 49 6T72 22Z"/><path d="M45 22H79" stroke-width="4"/>`
      : i === 5 || i === 9
        ? `<path fill="${accent}" d="M35 18L30 4L45 11L51 2L58 12L71 5L66 18Z"/>`
        : i === 6 || i === 8
          ? `<g fill="none"><circle cx="40" cy="34" r="7"/><circle cx="60" cy="34" r="7"/><path d="M47 34h6"/></g>`
          : i === 10 || i === 11
            ? `<path fill="${accent}" d="M25 35Q14 7 47 5Q83 4 75 35L71 33Q76 8 48 10Q19 12 29 34ZM24 28h7v13h-7ZM69 28h7v13h-7Z"/>`
            : "";
  return `<g stroke="${line}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
 ${limbs}${arms}
 <path fill="${shirt}" d="M32 74L36 55Q50 42 64 55L68 74Z"/>
 <path fill="${accent}" d="M37 54Q50 59 63 54L55 63H45Z"/><path opacity=".23" stroke="none" fill="${line}" d="M34 71H66L67 74H33Z"/>
 <g transform="rotate(${phase * 3} 50 49)"><circle fill="${skin}" cx="28" cy="36" r="5"/><circle fill="${skin}" cx="72" cy="36" r="5"/>
 <rect fill="${skin}" x="28" y="12" width="44" height="39" rx="18"/>
 <g fill="${hair}">${head}</g>
 ${[40, 60].map((x) => (face === "Laugh" || frame === 3 ? `<path fill="none" d="M${x - 3} 35q3-5 6 0"/>` : `<ellipse cx="${x}" cy="34" rx="1.6" ry="2.3" fill="${line}"/>`)).join("")}
 <path stroke="#ea7759" opacity=".65" stroke-width="3" d="M34 39h4M62 39h4"/>
 ${speaking || face === "Wow" || face === "Laugh" ? `<ellipse cx="50" cy="43" rx="${face === "Wow" ? 3 : 5}" ry="${speaking ? 4 : 3}" fill="#b63453"/>` : `<path d="${smile}" fill="none"/>`}
 ${extra}</g></g>`;
}
