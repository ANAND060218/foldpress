import { assetArt } from "./studio";
import {
  anchors,
  themes,
  line,
  layouts,
  type Book,
  type Layer,
  type Page,
} from "./book";
export const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function path(d: string, fill: string, more = "") {
  return '<path d="' + d + '" fill="' + fill + '" ' + more + "/>";
}
const circle = (x: number, y: number, r: number, c: string) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>';
const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  more = "",
) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="' +
  c +
  '" ' +
  more +
  "/>";
const loop = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join("");
const group = (t: string, body: string) =>
  '<g transform="' + t + '">' + body + "</g>";
const stroke = (d: string, c: string, w = 2) =>
  path(
    d,
    "none",
    'stroke="' +
      c +
      '" stroke-width="' +
      w +
      '" stroke-linecap="round" stroke-linejoin="round"',
  );
function text(
  x: number,
  y: number,
  s: string,
  c: string,
  size: number,
  font = "serif",
  weight = 400,
  anchor = "start",
  spacing = 0,
) {
  return (
    '<text x="' +
    x +
    '" y="' +
    y +
    '" fill="' +
    c +
    '" font-size="' +
    size +
    '" font-family="' +
    font +
    '" font-weight="' +
    weight +
    '" text-anchor="' +
    anchor +
    '" letter-spacing="' +
    spacing +
    '">' +
    esc(s) +
    "</text>"
  );
}
export function wrap(
  s: string,
  width: number,
  size: number,
  font = "serif",
  bold = false,
  tracking = 0,
) {
  let ctx: CanvasRenderingContext2D | null = null;
  if (typeof document !== "undefined") {
    ctx = document.createElement("canvas").getContext("2d");
    if (ctx) ctx.font = (bold ? "bold " : "") + size + "px " + font;
  }
  const measure = (str: string) =>
    (ctx ? ctx.measureText(str).width : str.length * size * 0.54) +
    tracking * str.length;
  return s.split("\n").flatMap((para) => {
    const a: string[] = [];
    let l = "";
    for (const word of para.split(/\s+/)) {
      if (l && measure(l + " " + word) > width) {
        a.push(l);
        l = "";
      }
      for (const ch of (l ? " " : "") + word) {
        if (measure(l + ch) > width) {
          a.push(l);
          l = "";
        }
        l += ch;
      }
    }
    a.push(l);
    return a;
  });
}
const birds = (x: number, y: number, c: string) =>
  group(
    "translate(" + x + " " + y + ")",
    stroke(
      "M0 0q9-2 15 6q1-10 12-12m10 17q7-2 10 4q3-8 9-9M-23 20q8 0 11 5q2-8 11-9",
      c,
      2.4,
    ),
  );
const star = (x: number, y: number, r: number, c: string) =>
  group(
    "translate(" + x + " " + y + ") scale(" + r / 10 + ")",
    path("M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12", c),
  );
function bloom(x: number, y: number, r: number, a: string, b: string, n = 9) {
  return group(
    "translate(" + x + " " + y + ") scale(" + r / 50 + ")",
    loop(
      n,
      (i) =>
        '<ellipse cy="-27" rx="12" ry="27" transform="rotate(' +
        (360 * i) / n +
        ')" fill="' +
        a +
        '"/>',
    ) + circle(0, 0, 14, b),
  );
}
function street(c: string[]) {
  const [bg, ink, red, teal, gold] = c,
    cream = "#fff1c9";
  const clouds = path(
    "M-6 258q45-30 60-17q10-47 64-20q22-12 42 17h38l19 6H-6ZM256 294q16-11 43-13q12-23 32-17q20-45 46-26q21-23 53-25v84Z",
    cream,
  );
  const far =
    path(
      "M0 348L59 318L78 324L137 298L151 304L188 283L215 301L237 295L275 307L301 274L329 299L340 285L421 257V520H0Z",
      "#eda35c",
    ) + path("M0 338L88 322L194 370L264 340L313 355L420 285V510H0Z", teal);
  const houses = loop(25, (i) => {
    let x = i * 19 - 18,
      y = 373 + Math.floor(Math.sin(i * 451) * 21) - Math.abs(i - 12) * 3;
    return group(
      "translate(" + x + " " + y + ") scale(" + ((i % 3) * 0.18 + 1) + ")",
      box(0, 0, 27, 55, i % 2 ? gold : bg) +
        path("M-4 0L8-11H20L31 0Z", ink) +
        box(4, 4, 5, 11, teal) +
        box(14, 4, 7, 11, teal) +
        box(1, 21, 26, 2, ink),
    );
  });
  const tree = (x: number, y: number, r: number) =>
    group(
      "translate(" + x + " " + y + ") scale(" + r + ")",
      box(-3, 0, 7, 80, ink) +
        loop(24, (i) =>
          circle(
            Math.sin(i * 67) * 36,
            Math.cos(i * 39) * 29,
            13 + (i % 6),
            ink,
          ),
        ),
    );
  const pole = (x: number, y: number, s: number) =>
    group(
      "translate(" + x + " " + y + ") scale(" + s + ")",
      path("M-3 0h6l4 242h-15Z", ink) +
        box(-38, 20, 76, 5, ink) +
        box(-25, 41, 50, 4, ink) +
        loop(4, (i) => box(i * 20 - 33, 12, 5, 9, ink)),
    );
  return (
    box(0, 0, 420, 594, bg) +
    circle(279, 294, 105, red) +
    clouds +
    far +
    houses +
    path("M0 371Q94 436 218 404L420 385V600H0Z", ink) +
    path(
      "M173 600Q154 489 288 445Q344 422 215 403Q369 408 340 449Q232 528 328 602Z",
      gold,
    ) +
    path(
      "M221 601Q183 499 314 446Q356 418 219 404Q337 420 303 441Q131 509 181 600Z",
      cream,
    ) +
    tree(33, 320, 1.35) +
    tree(408, 349, 1.1) +
    pole(87, 212, 0.98) +
    pole(168, 319, 0.44) +
    stroke(
      "M-4 197Q54 245 61 229Q102 311 154 328M-4 174Q68 260 116 229Q124 298 184 328M-3 217Q51 257 87 252Q116 323 168 339",
      ink,
      1.6,
    ) +
    birds(181, 216, ink) +
    group(
      "translate(239 454)",
      circle(0, -19, 7, ink) +
        path(
          "M-4-13L-11-4L-8 9L-5 10L-8 31L-3 31L0 12L6 28L10 28L6 7L9-5L5-13Z",
          ink,
        ) +
        box(-8, -9, 13, 17, red, 'rx="4"') +
        stroke("M-9 31h7M6 28h7", ink, 3),
    ) +
    loop(92, (i) => {
      const x = (i * 41) % 424,
        y = 459 + ((i * 29) % 139);
      if (x > 136 && x < 349) return "";
      return (
        stroke(
          "M" + x + " " + y + "l" + ((i % 9) - 4) + " -" + (4 + (i % 14)),
          i % 4 ? teal : gold,
          1.7,
        ) + (i % 4 ? "" : circle(x, y - 14, 3.5, red))
      );
    })
  );
}
export function scene(i: number, t: number) {
  const c = themes[t],
    [bg, ink, red, teal, gold] = c;
  if (i === 0) return street(c);
  let v = box(0, 0, 420, 594, bg);
  if (i === 1)
    v += loop(26, (j) => {
      const x = ((j * 139) % 490) - 31,
        y = 265 + ((j * 73) % 354);
      return (
        stroke("M" + x + " " + y + " q-42 129 50 361", teal, 6) +
        bloom(
          x,
          y,
          38 + (j % 5) * 8,
          [red, teal, gold, "#fff1d4"][j % 4],
          ink,
          j % 2 ? 7 : 12,
        )
      );
    });
  if (i === 2)
    v +=
      loop(57, (j) =>
        star((j * 93) % 420, (j * 239) % 595, (j % 10) + 2, j % 2 ? ink : teal),
      ) +
      circle(195, 341, 119, gold) +
      circle(257, 295, 99, bg) +
      path("M0 450Q106 396 225 459T426 400V598H0Z", teal) +
      path("M0 504Q188 421 420 501V600H0Z", "#091d33");
  if (i === 3)
    v +=
      circle(198, 357, 168, gold) +
      path("M51 630V241L143 301Q198 288 245 301L350 226V630Z", ink) +
      loop(2, (j) =>
        group(
          "translate(" + (141 + j * 122) + " 382)",
          circle(0, 0, 37, bg) + circle(9, 0, 22, ink) + circle(12, -6, 5, bg),
        ),
      ) +
      path("M188 422h30l-15 18Z", red) +
      stroke("M203 438q-9 31-30 9M203 438q9 31 30 9", bg, 3) +
      loop(3, (j) =>
        stroke(
          "M4 " +
            (412 + j * 27) +
            "L105 " +
            (431 + j * 9) +
            " M307 " +
            (431 + j * 9) +
            "L416 " +
            (412 + j * 27),
          teal,
          3,
        ),
      );
  if (i === 4)
    v +=
      circle(210, 328, 109, red) +
      birds(86, 247, ink) +
      loop(10, (j) =>
        group(
          "translate(0 " + (346 + 28 * j) + ")",
          path(
            "M-10 0Q71-50 166 0T330 0T531 0V90H-10Z",
            [gold, teal, ink][j % 3],
          ),
        ),
      );
  if (i === 5)
    v +=
      circle(210, 365, 143, red) +
      loop(14, (j) =>
        group(
          "rotate(" + j * 25.71 + " 210 365)",
          stroke("M210 358V179", ink, 6),
        ),
      );
  return v;
}
export function coverArt(b: Book) {
  const [, ink] = themes[b.theme];
  const font = "Georgia,serif";
  let size = 70,
    rows = wrap(b.title, 333, size, font, true);
  while ((rows.length > 2 || rows.some((l) => l.length > 13)) && size > 27) {
    size -= 2;
    rows = wrap(b.title, 330, size, font, true);
  }
  const title = rows
    .map((s, i) =>
      text(
        210,
        52 + size * 0.9 + i * size * 0.91,
        s,
        ink,
        size,
        font,
        700,
        "middle",
        -1.9,
      ),
    )
    .join("");
  return (
    scene(b.cover, b.theme) +
    text(
      210,
      39,
      "F O L D P R E S S      /      0 1",
      ink,
      12,
      "monospace",
      700,
      "middle",
    ) +
    title
  );
}
function motif(id: number, c: string[]) {
  const [bg, k, r, t, g] = c;
  const wheel = (x: number) => circle(x, 38, 53, k) + circle(x, 38, 45, bg);
  const items = [
    path("M-108 110V-18L0-111L108-18V110Z", k) +
      box(-27, 19, 54, 91, g) +
      box(47, -12, 26, 26, r),
    path("M-91-20H76Q72 78-7 78T-91-20", k) +
      stroke("M71-9C143-32 136 46 53 40", k, 12) +
      box(-110, 79, 211, 8, k) +
      stroke("M-32-36q26-21 0-47t6-42M9-42q24-15 8-36", t, 6),
    path("M-77-30L7-131L93-31L21 79Z", k) +
      path("M-77-30L7-131L12-31Z", r) +
      stroke("M7-131L21 79M-77-30H93", bg, 4) +
      birds(-121, -99, k),
    box(-122, -80, 244, 143, k, 'rx="10"') +
      box(-100, -60, 200, 93, g) +
      stroke("M-81-34H78", k, 4) +
      circle(-55, 5, 20, k) +
      circle(55, 5, 20, k),
    circle(4, -5, 107, k) +
      circle(46, -33, 86, t) +
      star(-106, -97, 18, g) +
      star(108, 43, 15, r),
    wheel(-86) +
      wheel(86) +
      stroke(
        "M-86 38L-53-38L-8 38H-86M-53-38H59L-8 38M86 38L45-73H80M-53-38L-64-68H-87H-36",
        k,
        7,
      ),
    stroke("M0-25Q-38 28 12 124", t, 10) +
      path("M-6 88Q82 84 77 12Q5 23-6 88", t) +
      bloom(0, -51, 78, k, g),
    circle(0, -16, 75, g) +
      box(-36, 33, 72, 57, k) +
      star(0, -25, 37, bg) +
      loop(9, (j) =>
        group("rotate(" + j * 40 + ")", stroke("M0-109V-128", k, 6)),
      ),
    "",
    star(0, 0, 107, k),
    path("M0 103C-245-78-52-156 0-77C55-156 241-78 0 103Z", k),
    path("M-89 105Q-132-102 99-121Q136 70-89 105Z", t) +
      stroke("M-117 139L68-75", k, 9),
  ];
  return items[id];
}
function stampArt(kind: NonNullable<Layer["stamp"]>, c: string): string {
  const rays = (n: number, r: number, len: number) =>
    loop(n, (i) =>
      group(
        "rotate(" + (i * 360) / n + " 50 50)",
        stroke("M50 " + (50 - r) + "v-" + len * (i % 2 ? 0.7 : 1), c, 1.8),
      ),
    );
  switch (kind) {
    case "heart":
      return path("M50 93Q-18 40 14 16Q34 0 50 24Q66 0 86 16Q118 40 50 93", c);
    case "burst":
      return path(
        "M4 27L34 31L38 1L53 24L77 6L71 35L98 32L80 53L98 75L64 69L55 99L39 76L7 92L20 61L1 56L22 44Z",
        c,
      );
    case "halftone":
      return loop(100, (i) =>
        circle(
          (i % 10) * 10 + 5,
          Math.floor(i / 10) * 10 + 5,
          4.5 - i * 0.038,
          c,
        ),
      );
    case "tape":
      return (
        path("M1 19L99 8L95 25L99 34L94 45L98 61L3 80L8 63L2 50L8 37Z", c) +
        loop(9, (i) => stroke("M" + (i * 9 + 12) + " 35l5 19", "#fff8e5", 2))
      );
    case "frame":
      return (
        box(3, 3, 94, 94, "none", 'stroke="' + c + '" stroke-width="5"') +
        box(10, 10, 80, 80, "none", 'stroke="' + c + '"')
      );
    case "pin":
      return (
        path("M50 99Q18 61 18 35A32 32 0 1 1 82 35Q82 61 50 99", c) +
        circle(50, 34, 14, "#fffbeb")
      );
    case "sparkline":
      return stroke("M3 68H22L31 48L41 85L56 11L65 61L75 42L83 68H97", c, 6);
    case "callout":
      return path("M1 10H99V72H49L12 97L23 72H1Z", c);
    case "divider":
      return (
        stroke("M1 50H35M65 50H99", c, 4) + path("M50 28L63 50L50 72L37 50Z", c)
      );
    case "bolt":
      return path("M50 1H84L58 37H89L20 99L39 55H13Z", c);
    case "moon":
      return path("M78 5A47 47 0 1 0 95 77A54 54 0 0 1 78 5", c);
    case "film":
      return (
        box(0, 8, 100, 84, c) +
        box(6, 23, 88, 54, "#fff7df") +
        loop(
          7,
          (i) =>
            box(4 + i * 14, 11, 9, 8, "white") +
            box(4 + i * 14, 81, 9, 8, "white"),
        )
      );
    case "boom":
    case "pop":
    case "zip":
      return group(
        "rotate(-12 50 50)",
        (kind === "pop"
          ? circle(50, 50, 42, c)
          : kind === "boom"
            ? stampArt("burst", c)
            : path("M2 40L98 30V64L12 70", c)) +
          text(
            50,
            58,
            kind.toUpperCase() + "!",
            "#fffdf6",
            22,
            "sans-serif",
            800,
            "middle",
          ),
      );
    case "leaf":
      return (
        path("M7 86Q-7 10 93 5Q99 102 7 86", c) +
        stroke("M2 97L77 21", "white", 3)
      );
    case "ticket":
      return (
        path("M2 12H98V38A12 12 0 0 0 98 62V88H2V62A12 12 0 0 0 2 38Z", c) +
        loop(7, (i) => circle(68, 20 + i * 10, 2, "white"))
      );
    case "compass":
      return (
        circle(50, 50, 48, c) +
        circle(50, 50, 44, "white") +
        path("M68 10L56 56L32 90L44 44Z", c)
      );
    case "speed":
      return rays(42, 31, 18);
    case "sun":
      return rays(16, 33, 14) + circle(50, 50, 26, c);
    case "spark":
      return (
        path("M45 5 Q48 45 86 46 Q48 49 45 95 Q42 49 4 46 Q42 45 45 5", c) +
        star(81, 20, 13, c) +
        star(19, 77, 10, c)
      );
    case "cloud":
      return path(
        "M18 72C-3 72 0 41 22 41C17 10 66 10 64 36C77 28 87 39 85 50C103 51 98 72 84 72Z",
        c,
      );
    case "postmark":
      return (
        stroke(
          "M50 6a44 44 0 1 1-.01 0M50 11a39 39 0 1 1-.01 0M14 36H86M14 64H86",
          c,
          2,
        ) +
        star(50, 24, 8, c) +
        star(50, 77, 8, c) +
        text(50, 55, "AIR MAIL", c, 14, "monospace", 700, "middle")
      );
    case "mountains":
      return (
        path("M0 90L27 34L46 65L67 18L100 90Z", c) +
        path("M55 45L67 18L79 44L70 37L65 44L62 37Z", "#fff4da") +
        circle(30, 17, 9, c)
      );
    case "city":
      return (
        loop(8, (i) => {
          const y = [33, 51, 22, 15, 41, 27, 47, 36][i];
          return (
            box(12.5 * i, y, 13, 98 - y, c) +
            loop(4, (j) => box(4 + i * 12.5, y + 4 + j * 10, 3, 4, "#fff2cc"))
          );
        }) + stroke("M44 19V3", c, 2)
      );
    case "waves":
      return loop(6, (i) =>
        stroke(
          "M2 " + (14 + i * 14) + "q8 -14 16 0t16 0t16 0t16 0t16 0t16 0",
          c,
          3,
        ),
      );
    case "rain":
      return loop(35, (i) =>
        stroke(
          "M" +
            (9 + (i % 7) * 14) +
            " " +
            (6 + Math.floor(i / 7) * 19 + (i % 3) * 3) +
            "l-5 10",
          c,
          1.5,
        ),
      );
    case "trees":
      return loop(5, (i) =>
        group(
          "translate(" + i * 20 + " " + [28, 3, 39, 7, 22][i] + ")",
          path("M10 0L0 36H8V54H12V36H20Z", c),
        ),
      );
  }
}
type PoseFrame = { frame: number; talking: boolean; speaker?: string };
export function drawLayer(l: Layer, pose?: PoseFrame | number) {
  const anim = typeof pose === "object" ? pose : undefined;
  if (l.hidden) return "";
  const { w, h, color: c, size: z } = l;
  let s = "",
    style = 'stroke="' + c + '" stroke-width="' + Math.min(z, 15) + '"';
  if (l.weight !== undefined || l.border || l.dash)
    style =
      'stroke="' +
      (l.border || c) +
      '" stroke-width="' +
      (l.weight ?? Math.min(z, 15)) +
      '" stroke-dasharray="' +
      (l.dash === "dashed" ? "7 5" : l.dash === "dotted" ? "2 4" : "none") +
      '"';
  if (l.kind === "pen") s = stroke(l.path, c, z);
  if (l.kind === "rect")
    s = box(0, 0, w, h, l.fill ? l.background || c : "none", style);
  if (l.kind === "oval")
    s =
      '<ellipse cx="' +
      w / 2 +
      '" cy="' +
      h / 2 +
      '" rx="' +
      w / 2 +
      '" ry="' +
      h / 2 +
      '" fill="' +
      (l.fill ? l.background || c : "none") +
      '" ' +
      style +
      "/>";
  if (l.kind === "star")
    s = group(
      "scale(" + w / 100 + " " + h / 100 + ")",
      l.asset
        ? assetArt(l, anim?.frame, anim?.talking && anim.speaker === l.id)
        : l.stamp
          ? stampArt(l.stamp, c)
          : star(50, 50, 50, c),
    );
  if (l.kind === "arrow")
    s = stroke(
      "M0 0L" + w + " " + h + "l-31 -4M" + w + " " + h + "l-10 -28",
      c,
      z,
    );
  if (l.kind === "photo" && l.src)
    s =
      '<image href="' +
      l.src +
      '" width="' +
      w +
      '" height="' +
      h +
      '" preserveAspectRatio="xMidYMid slice"/>';
  if (l.kind === "photo" && !l.src)
    s =
      box(0, 0, w, h, "#d7e7dd", 'stroke="#35695d" stroke-dasharray="5 3"') +
      group(
        "translate(" +
          w * 0.275 +
          " " +
          h * 0.22 +
          ")scale(" +
          w * 0.0045 +
          " " +
          h * 0.005 +
          ")",
        stampArt("mountains", "#649486"),
      ) +
      text(
        w / 2,
        h * 0.86,
        "+ PHOTO",
        "#153831",
        Math.min(12, w / 8, h / 6),
        "monospace",
        700,
        "middle",
      );
  const edge = l.border || "#152e35",
    weight = l.weight ?? 3,
    bg =
      l.background ||
      (["sticky", "box"].includes(l.style || "") ? "#ffedab" : "#fffdf6");
  const pen =
    'stroke="' +
    edge +
    '" stroke-width="' +
    weight +
    '" stroke-linejoin="round" stroke-dasharray="' +
    (l.dash === "dotted"
      ? "2 4"
      : l.dash === "dashed" || (!l.dash && l.style === "whisper")
        ? "7 5"
        : "none") +
    '"';
  if (l.kind === "bubble") {
    const k = l.style || "speech",
      tx = l.tailX ?? 21,
      ty = l.tailY ?? h + 25;
    const tail = path(
      "M" +
        w * 0.22 +
        " " +
        (h - 3) +
        "L" +
        tx +
        " " +
        ty +
        "L" +
        w * 0.4 +
        " " +
        (h - 3),
      bg,
      pen,
    );
    s = box(0, 0, w, h, bg, pen + ' rx="' + Math.min(h / 2, 32) + '"');
    if (k === "speech" || k === "whisper") s += tail;
    if (k === "thought")
      s +=
        circle((w * 0.3 + tx) / 2, (h + ty) / 2, 8, edge) +
        circle((w * 0.3 + tx) / 2, (h + ty) / 2, 5, bg) +
        circle(tx, ty, 4, edge);
    if (k === "cloud")
      s =
        path(
          `M${w * 0.16} ${h * 0.72}` +
            ` C${-w * 0.04} ${h * 0.72},${-w * 0.04} ${h * 0.34},${w * 0.16} ${h * 0.34}` +
            ` C${w * 0.18} ${h * 0.04},${w * 0.42} ${-h * 0.04},${w * 0.5} ${h * 0.16}` +
            ` C${w * 0.58} ${-h * 0.04},${w * 0.84} ${h * 0.04},${w * 0.84} ${h * 0.34}` +
            ` C${w * 1.04} ${h * 0.34},${w * 1.04} ${h * 0.72},${w * 0.84} ${h * 0.72}` +
            ` C${w * 0.8} ${h * 1.02},${w * 0.58} ${h * 1.04},${w * 0.5} ${h * 0.88}` +
            ` C${w * 0.42} ${h * 1.04},${w * 0.2} ${h * 1.02},${w * 0.16} ${h * 0.72}Z`,
          bg,
          pen,
        ) +
        circle((w * 0.3 + tx) / 2, (h + ty) / 2, 7, bg) +
        circle((w * 0.3 + tx) / 2, (h + ty) / 2, 7, "none") +
        circle(tx, ty, 4, edge);
    if (k === "heart")
      s = path(
        `M${w * 0.5} ${h * 0.96}` +
          ` C${w * 0.12} ${h * 0.72},${-w * 0.05} ${h * 0.36},${w * 0.16} ${h * 0.14}` +
          ` C${w * 0.3} ${-h * 0.02},${w * 0.46} ${h * 0.08},${w * 0.5} ${h * 0.24}` +
          ` C${w * 0.54} ${h * 0.08},${w * 0.7} ${-h * 0.02},${w * 0.84} ${h * 0.14}` +
          ` C${w * 1.05} ${h * 0.36},${w * 0.88} ${h * 0.72},${w * 0.5} ${h * 0.96}Z`,
        bg,
        pen,
      );
    if (k === "oval")
      s =
        `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${bg}" ${pen}/>` +
        tail;
    if (k === "circle") {
      const r = Math.max(w, h) / 2;
      s =
        `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${r}" ry="${r}" fill="${bg}" ${pen}/>` +
        tail;
    }
    if (k === "shout")
      s =
        path(
          "M0 0L" +
            w * 0.33 +
            " 2l11 -18 15 16H" +
            w +
            "v" +
            h * 0.36 +
            "l16 8 -16 9V" +
            h +
            "H0V" +
            h * 0.54 +
            "l-14 -9 14 -9Z",
          bg,
          pen,
        ) + tail;
    if (k === "box") s = box(5, 5, w, h, edge) + box(0, 0, w, h, bg, pen);
    if (k === "banner") s = box(0, 0, w, h, bg, pen) + box(0, 0, 7, h, edge);
    if (k === "sticky")
      s =
        box(0, 0, w, h, bg, pen) +
        box(w * 0.32, -6, w * 0.36, 13, "#dd9e64", 'opacity=".79"');
    if (k === "retro")
      s =
        box(0, 0, w, h, bg, pen) +
        box(
          6,
          6,
          w - 12,
          h - 12,
          "none",
          'stroke="' + edge + '" stroke-width="3" stroke-dasharray="3 5"',
        );
    if (k === "ribbon")
      s =
        path(
          "M-20 9H" +
            (w + 20) +
            "l-13 " +
            h / 2 +
            " 13 " +
            h / 2 +
            "H-20l13 -" +
            h / 2 +
            "Z",
          edge,
        ) + box(0, 0, w, h, bg, pen);
    if (k === "double")
      s =
        box(0, 0, w, h, bg, pen + ' rx="8"') +
        box(6, 6, w - 12, h - 12, "none", 'stroke="' + edge + '" rx="5"');
    if (k === "typewriter")
      s =
        box(0, 0, w, h, bg, pen) +
        loop(6, (i) => circle(5, 6 + (i * (h - 12)) / 5, 2, edge)) +
        stroke("M11 " + (h - 6) + "H" + (w - 7), edge, 1);
    if (k === "sketch")
      s =
        path(
          "M1 3Q" +
            w * 0.65 +
            " -7 " +
            w +
            " 2L" +
            (w - 3) +
            " " +
            h +
            "Q" +
            w * 0.5 +
            " " +
            (h - 6) +
            " 0 " +
            h +
            "Z",
          bg,
          pen,
        ) + tail;
  }
  if (l.kind === "photo" && l.weight) s += box(0, 0, w, h, "none", pen);
  if (l.kind === "text" && l.background)
    s = box(0, 0, w, h, bg, l.weight ? pen : "");
  if (l.kind === "text" || l.kind === "bubble") {
    const face = l.style === "typewriter" ? "monospace" : l.font;
    const shapeStyle = l.kind === "bubble" ? l.style || "speech" : "";
    const padX =
      shapeStyle === "heart"
        ? Math.max(22, w * 0.2)
        : shapeStyle === "circle"
          ? Math.max(20, w * 0.16)
          : shapeStyle === "cloud"
            ? Math.max(20, w * 0.15)
            : shapeStyle === "oval"
              ? Math.max(18, w * 0.13)
              : 13;
    const padY =
      shapeStyle === "heart"
        ? Math.max(18, h * 0.24)
        : shapeStyle === "cloud" || shapeStyle === "oval"
          ? Math.max(12, h * 0.16)
          : shapeStyle === "circle"
            ? Math.max(14, h * 0.14)
            : 8;
    const innerW = Math.max(24, w - padX * 2);
    const innerH = Math.max(20, h - padY * 2);
    const leading = l.leading ?? 1.15;
    let fontSize = z;
    let lines = wrap(l.text, innerW, fontSize, face, l.bold, l.tracking);
    while (
      shapeStyle &&
      fontSize > 10 &&
      lines.length * fontSize * leading > innerH
    ) {
      fontSize = Math.max(10, fontSize - 1.5);
      lines = wrap(l.text, innerW, fontSize, face, l.bold, l.tracking);
    }
    const totalH = lines.length * fontSize * leading;
    const startY = shapeStyle ? Math.max(padY, (h - totalH) / 2) : 5;
    const align =
      l.align ||
      (["heart", "circle", "cloud", "oval"].includes(shapeStyle)
        ? "center"
        : "left");
    s +=
      '<g font-style="' +
      (l.italic ? "italic" : "normal") +
      '">' +
      lines
        .map((v, j) =>
          text(
            align === "center" ? w / 2 : align === "right" ? w - padX : padX,
            startY + fontSize * (0.9 + j * leading),
            v,
            c,
            fontSize,
            face,
            l.bold ? 700 : 400,
            align === "center" ? "middle" : align === "right" ? "end" : "start",
            l.tracking ?? 0,
          ),
        )
        .join("") +
      "</g>";
  }
  if (l.flipX || l.flipY)
    s = group(
      "translate(" +
        (l.flipX ? w : 0) +
        " " +
        (l.flipY ? h : 0) +
        ")scale(" +
        (l.flipX ? -1 : 1) +
        " " +
        (l.flipY ? -1 : 1) +
        ")",
      s,
    );
  if (l.shadow)
    s = '<g style="filter:drop-shadow(4px 5px 2px #12263055)">' + s + "</g>";
  return group(
    "translate(" +
      l.x +
      " " +
      l.y +
      ")rotate(" +
      l.angle +
      " " +
      w / 2 +
      " " +
      h / 2 +
      ")",
    '<g opacity="' +
      l.alpha +
      '" data-layer="' +
      l.id.replace(/[^a-zA-Z0-9-]/g, "") +
      '">' +
      s +
      "</g>",
  );
}
export function typeY(p: Page) {
  return [452, 425, 366, 408, 410, 430, 432, 157, 444][p.layout];
}
export function relayPath(n: number, points: [number, number][]) {
  const [a, b] = anchors(n);
  const first = points[0],
    last = points[points.length - 1],
    distance = (x: number[], y: number[]) =>
      Math.hypot(x[0] - y[0], x[1] - y[1]);
  const ordered =
    distance(first, a) + distance(last, b) >
    distance(last, a) + distance(first, b)
      ? points.slice().reverse()
      : points;
  return "M" + [a, ...ordered, b].map((pair) => pair.join(" ")).join("L");
}
export function connection(b: Book, index: number) {
  if (!b.connected) return "";
  const p = b.pages[index],
    c = themes[b.theme];
  return stroke(
    p.thread
      ? relayPath(index + 1, p.thread)
      : line(index + 1, p.bend, p.layout === 1 ? p.art : -1),
    b.theme === 0 ? "#ed4024" : c[2],
    7,
  );
}
export function pageSVG(
  b: Book,
  index: number,
  guide = false,
  skipInk = false,
  anim?: PoseFrame,
) {
  const p = b.pages[index],
    c = themes[b.theme],
    k = c[1],
    a = p.layout === 0;
  const art =
    p.layout === 2
      ? group("translate(210 199) scale(.72)", motif(p.art, c))
      : group("translate(210 258)", motif(p.art, c));
  let content = a
    ? coverArt(b)
    : box(0, 0, 420, 594, p.paper || (b.theme === 2 ? c[0] : "#fff8e8")) +
      text(
        b.connected && (index === 1 || index === 5) ? 76 : 35,
        52,
        String(index + 1).padStart(2, "0") +
          "    /    " +
          b.title.toUpperCase().slice(0, 28),
        k,
        12,
        "monospace",
        700,
        "start",
        0.7,
      ) +
      (p.layout === 1
        ? box(32, 76, 356, 297, c[0], 'stroke="' + k + '" stroke-width="3"')
        : p.layout === 3
          ? circle(210, 226, 166, c[4])
          : p.layout === 5 || p.layout === 6
            ? loop(p.layout === 5 ? 2 : 4, (j) =>
                box(
                  32 + (j % 2) * 182,
                  78 + Math.floor(j / 2) * 151,
                  172,
                  p.layout === 5 ? 295 : 141,
                  c[0],
                  'stroke="' + k + '" stroke-width="3"',
                ),
              )
            : "") +
      art;
  if (p.lineOnTop === false) content += connection(b, index);
  if (!a)
    content += wrap(p.text, 346, p.size, p.font)
      .map((v, j) =>
        text(
          p.layout === 2 ? 210 : 36,
          typeY(p) + j * p.size * 1.17,
          v,
          k,
          p.size,
          p.font,
          400,
          p.layout === 2 ? "middle" : "start",
        ),
      )
      .join("");
  if (!skipInk) content += p.layers.map((l) => drawLayer(l, anim)).join("");
  const by = p.by || (a ? b.author : "");
  if (by)
    content +=
      box(33, 532, Math.min(354, by.length * 8.8 + 22), 28, a ? c[0] : "none") +
      text(43, 551, by.toUpperCase(), k, 13, "monospace", 700, "start", 0.5);
  if (!skipInk && p.lineOnTop !== false) content += connection(b, index);
  if (guide)
    content += box(
      34,
      34,
      352,
      526,
      "none",
      'stroke="#af265c" stroke-width="1.5" stroke-dasharray="6 4"',
    );
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="594" viewBox="0 0 420 594" preserveAspectRatio="none">' +
    content +
    "</svg>"
  );
}
export function issues(b: Book) {
  const warnings: string[] = [];
  b.pages.forEach((p, i) => {
    const add = (s: string) => warnings.push("Page " + (i + 1) + " · " + s);
    if (!p.layout && p.text) add("Cover hides the caption. Use a text layer.");
    if (p.layout && p.art === 8 && !p.text && !p.layers.some((l) => !l.hidden))
      add("No content yet");
    if (
      p.layout &&
      typeY(p) +
        (wrap(p.text, 346, p.size, p.font).length - 1) * p.size * 1.17 >
        524
    )
      add("Caption exceeds print area");
    for (const l of p.layers.filter((l) => !l.hidden)) {
      if (
        l.kind !== "pen" &&
        (l.x < 20 || l.y < 20 || l.x + l.w > 400 || l.y + l.h > 574)
      )
        add("Layer near an edge");
      if (l.kind === "photo") {
        const a = (l.angle * Math.PI) / 180;
        const ex =
          (Math.abs(Math.cos(a) * l.w) + Math.abs(Math.sin(a) * l.h)) / 2;
        const ey =
          (Math.abs(Math.sin(a) * l.w) + Math.abs(Math.cos(a) * l.h)) / 2;
        if (
          Math.abs(l.x + l.w / 2 - 210) + ex > 193 ||
          Math.abs(l.y + l.h / 2 - 297) + ey > 280
        )
          add("Photo crosses the 3 mm safe area. Check the cut and crease.");
        if (!l.src) add("Fill the empty photo frame.");
        else if (!p.alt) add("Add an image description for readers");
      }
      if (
        ["text", "bubble"].includes(l.kind) &&
        wrap(l.text, l.w - 26, l.size, l.font, l.bold, l.tracking).length *
          l.size *
          (l.leading ?? 1.15) >
          l.h
      )
        add("Text exceeds its frame");
    }
  });
  return [...new Set(warnings)];
}
