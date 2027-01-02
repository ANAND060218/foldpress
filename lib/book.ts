import { library } from "./studio";
import { z } from "zod";
export const W = 420,
  H = 594;
export const sheet = [5, 4, 3, 2, 6, 7, 8, 1];
export const profile = { A4: [297, 210], Letter: [279.4, 215.9] };
export type Paper = keyof typeof profile;
export function toSheet(n: number, x: number, y: number, p: Paper = "A4") {
  const i = sheet.indexOf(n),
    [w, h] = profile[p];
  if (i < 0) throw Error("Unknown page");
  return [
    (((i % 4) + (i < 4 ? 1 - x / W : x / W)) * w) / 4,
    ((i < 4 ? 1 - y / H : 1 + y / H) * h) / 2,
  ];
}
export function anchors(n: number) {
  const starts = [
    [0, 336],
    [48, 0],
    [0, 290],
    [0, 310],
    [0, 317],
    [48, 0],
    [0, 314],
    [0, 302],
  ];
  const ends = [
    [372, 0],
    [420, 290],
    [420, 310],
    [420, 317],
    [372, 0],
    [420, 314],
    [420, 302],
    [420, 336],
  ];
  return [starts[n - 1], ends[n - 1]];
}
export function line(n: number, b: number, art = -1) {
  const [[x, y], [u, v]] = anchors(n);
  if (n === 2 && art === 1)
    return (
      "M48 0 C48 125 122 " +
      (b + 47) +
      " 186 " +
      b +
      " C250 " +
      (b - 68) +
      " 131 " +
      (b - 49) +
      " 183 " +
      (b + 9) +
      " S325 290 420 290"
    );
  if (n === 3 && art === 2)
    return (
      "M0 290 C82 290 118 " +
      (b - 48) +
      " 138 " +
      b +
      " C169 " +
      (b + 80) +
      " 50 " +
      (b + 32) +
      " 133 228 C75 " +
      (b + 42) +
      " 339 310 420 310"
    );
  if (n === 4 && art === 3)
    return (
      "M0 310 C80 310 119 " +
      b +
      " 150 263 C180 210 233 " +
      (b + 18) +
      " 265 263 S334 317 420 317"
    );
  if (n === 6 && art === 5)
    return (
      "M48 0 C48 191 175 188 177 296 C177 366 71 366 71 296 S165 " +
      (b - 70) +
      " 215 290 S320 314 420 314"
    );
  if (n === 1)
    return (
      "M0 336 C91 336 147 " + b + " 210 " + b + " C380 " + b + " 372 237 372 0"
    );
  const start = y === 0 ? "48 180" : "91 " + y;
  const end = v === 0 ? "372 185" : "325 " + v;
  return (
    "M" +
    x +
    " " +
    y +
    " C" +
    start +
    " 147 " +
    b +
    " 210 " +
    b +
    " C273 " +
    b +
    " " +
    end +
    " " +
    u +
    " " +
    v
  );
}
export const themes = [
  ["#ffe1ac", "#152e35", "#ed4e29", "#50928c", "#efad53"],
  ["#efb5bd", "#233d31", "#ba371c", "#427a4c", "#ffda86"],
  ["#182845", "#ffe4ad", "#fa735b", "#51749d", "#e9b24e"],
  ["#e5e9b7", "#203c3c", "#df542b", "#639e85", "#e9c668"],
  ["#a8d9db", "#112e48", "#e94a32", "#3f7d9c", "#fff2dc"],
  ["#fff6e1", "#282722", "#55534c", "#909085", "#cdcbbd"],
];
export const covers = ["Hills", "Bloom", "Orbit", "Cat", "Tide", "Plain"];
export const motifs = [
  "House",
  "Chai",
  "Kite",
  "Tape",
  "Moon",
  "Bike",
  "Flower",
  "Light",
  "None",
  "Star",
  "Heart",
  "Leaf",
];
export const layouts = [
  "Cover",
  "Comic",
  "Poem",
  "Poster",
  "Blank",
  "Diptych",
  "Four panels",
  "Letter",
  "Photo",
];
const coord = z.number().finite().min(-2000).max(2000);
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/);
export const imageData = z
  .string()
  .max(620000)
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/);
export const styles = [
  "speech",
  "thought",
  "shout",
  "whisper",
  "cloud",
  "heart",
  "oval",
  "circle",
  "box",
  "banner",
  "sticky",
  "retro",
  "ribbon",
  "double",
  "typewriter",
  "sketch",
] as const;
export const typefaces = [
  "serif",
  "sans-serif",
  "cursive",
  "monospace",
  "Fraunces",
  "DM Sans",
  "Caveat",
  "IBM Plex Mono",
  "Bangers",
  "Space Grotesk",
] as const;
export const stamps = [
  "speed",
  "sun",
  "cloud",
  "spark",
  "postmark",
  "mountains",
  "city",
  "waves",
  "rain",
  "trees",
  "heart",
  "burst",
  "halftone",
  "tape",
  "frame",
  "pin",
  "sparkline",
  "callout",
  "divider",
  "bolt",
  "moon",
  "film",
  "boom",
  "pop",
  "zip",
  "leaf",
  "ticket",
  "compass",
] as const;
export const nodeSchema = z
  .object({
    id: z.string().max(80),
    kind: z.enum([
      "pen",
      "text",
      "bubble",
      "rect",
      "oval",
      "photo",
      "arrow",
      "star",
    ]),
    x: coord,
    y: coord,
    w: coord,
    h: coord,
    angle: z.number().min(-360).max(360),
    color,
    alpha: z.number().min(0).max(1),
    size: z.number().min(1).max(160),
    font: z.enum(typefaces),
    text: z.string().max(400),
    path: z
      .string()
      .max(60000)
      .regex(/^[MLQ0-9., -]*$/),
    src: imageData.optional(),
    locked: z.boolean(),
    hidden: z.boolean(),
    bold: z.boolean(),
    fill: z.boolean(),
    style: z.enum(styles).optional(),
    stamp: z.enum(stamps).optional(),
    asset: z
      .string()
      .refine((s) => library.includes(s))
      .optional(),
    skin: color.optional(),
    hair: color.optional(),
    accent: color.optional(),
    face: z.enum(["Happy", "Laugh", "Wow", "Sad"]).optional(),
    pose: z.enum(["Stand", "Wave", "Run", "Cheer"]).optional(),
    shade: z.number().int().min(-65).max(65).optional(),
    inks: z.record(z.string().regex(/^[0-9]{1,3}$/), color).optional(),
    role: z.string().max(25).optional(),
    italic: z.boolean().optional(),
    flipX: z.boolean().optional(),
    flipY: z.boolean().optional(),
    shadow: z.boolean().optional(),
    align: z.enum(["left", "center", "right"]).optional(),
    leading: z.number().min(0.7).max(3).optional(),
    tracking: z.number().min(-2).max(10).optional(),
    background: color.optional(),
    border: color.optional(),
    weight: z.number().min(0).max(18).optional(),
    dash: z.enum(["solid", "dashed", "dotted"]).optional(),
    tailX: coord.optional(),
    tailY: coord.optional(),
  })
  .strict();
export type Layer = z.infer<typeof nodeSchema>;
export const audioData = z
  .string()
  .max(220000)
  .regex(
    /^data:audio\/(webm|mp4|ogg)(;codecs=[a-zA-Z0-9.-]+)?;base64,[A-Za-z0-9+/=]+$/,
  );
export const pageSchema = z
  .object({
    text: z.string().max(500),
    by: z.string().max(32),
    alt: z.string().max(400),
    art: z.number().int().min(0).max(11),
    layout: z.number().int().min(0).max(8),
    bend: z.number().min(105).max(430),
    layers: z.array(nodeSchema).max(200),
    size: z.number().min(12).max(50),
    font: z.enum(["serif", "sans-serif", "cursive", "monospace"]),
    paper: color.optional(),
    voice: audioData.optional(),
    voiceover: z.string().max(400).optional(),
    tracks: z
      .partialRecord(
        z.enum(["en", "hi", "te", "ta", "es", "fr", "de", "pt", "ja", "ko"]),
        z
          .object({
            title: z.string().max(64).optional(),
            text: z.string().max(500).optional(),
            alt: z.string().max(400).optional(),
            voiceover: z.string().max(400).optional(),
            layers: z
              .array(
                z
                  .object({ id: z.string().max(80), text: z.string().max(400) })
                  .strict(),
              )
              .max(200),
          })
          .strict(),
      )
      .optional(),
    thread: z
      .array(z.tuple([z.number().min(0).max(420), z.number().min(0).max(594)]))
      .min(1)
      .max(2600)
      .optional(),
    lineOnTop: z.boolean().optional(),
  })
  .strict();
export type Page = z.infer<typeof pageSchema>;
export const metaSchema = z
  .object({
    id: z.string().regex(/^[\w-]{1,70}$/),
    title: z.string().trim().min(1).max(64),
    author: z.string().max(36),
    theme: z.number().int().min(0).max(5),
    cover: z.number().int().min(0).max(5),
    relay: z.enum(["pass", "blind"]).optional(),
    connected: z.boolean(),
  })
  .strict();
export type Meta = z.infer<typeof metaSchema>;
export const bookSchema = metaSchema.extend({
  pages: z.array(pageSchema).length(8),
});
export type Book = z.infer<typeof bookSchema>;
export function meta(b: Book) {
  const { pages, ...rest } = b;
  return rest;
}
export const uuid = () => crypto.randomUUID();
export function layer(kind: Layer["kind"], props: Partial<Layer> = {}): Layer {
  return {
    id: uuid(),
    kind,
    x: 80,
    y: 145,
    w: 250,
    h: 115,
    angle: 0,
    color: "#172e38",
    alpha: 1,
    size: 26,
    font: "serif",
    text: "Your words",
    path: "",
    locked: false,
    hidden: false,
    bold: false,
    fill: false,
    ...props,
  };
}
export const empty = (): Page => ({
  text: "",
  by: "",
  alt: "",
  art: 8,
  layout: 4,
  bend: 245,
  layers: [],
  size: 27,
  font: "serif",
});
export function createBook(title: string, author: string, theme = 0): Book {
  const pages = Array.from({ length: 8 }, empty);
  pages[0].layout = 0;
  return {
    id: uuid(),
    title,
    author,
    theme,
    cover: theme,
    connected: true,
    pages,
  };
}
const titles = [
  "The Way Home",
  "Wild Things",
  "After Midnight",
  "Cat on a Tuesday",
  "Salt Water",
];
export const categories = ["Memoir", "Poetry", "Fiction", "Comics", "Travel"];
const stories = [
  [
    "One last chai.\nTwo paper cups.",
    "The kite came loose.\nI let go first.",
    "Side B still plays.\nSo I walk slower.",
    "The moon got on\nat the next stop.",
    "His old cycle\nstill pulls left.",
    "One jasmine bud made it all the way.",
    "Leave the light on.\nI’m almost there.",
  ],
  [
    "The city paved the field.",
    "A seed rode home inside my cuff.",
    "I emptied my sleeves over the balcony.",
    "We waited.",
    "Two green hands pushed past the dirt.",
    "They grew tall enough to wave at the sun.",
    "A field begins again.",
  ],
  [
    "At midnight, every light went out.",
    "The street became an ocean.",
    "A bell rang deep below the pavement.",
    "We looked up.",
    "The moon was a bright coin in the well.",
    "We each made one wish.",
    "Just like that, morning.",
  ],
  [
    "On Tuesday, a cat chose my doorstep.",
    "I offered tea. He declined.",
    "A bicycle? Too much work.",
    "Music? He turned it off.",
    "Flowers? He ate one.",
    "Then he chose my chair.",
    "I now sit on the doorstep.",
  ],
  [
    "We packed two wheels and a map.",
    "The shore was a thin line of ink.",
    "Past the last house we folded the map.",
    "The moon rose early.",
    "The first star arrived.",
    "Even the wind tasted of salt.",
    "Home can wait a little.",
  ],
];
export const samples: Book[] = stories.map((story, i) => ({
  id: ["home", "wild", "midnight", "tuesday", "salt"][i],
  title: titles[i],
  author: [
    "The FoldPress Collective",
    "Mira Sen",
    "Ari Das",
    "Dev Rao",
    "Uma Roy",
  ][i],
  theme: i,
  cover: i,
  connected: true,
  pages: Array.from({ length: 8 }, (_, j) => ({
    ...empty(),
    text: story[j - 1] || "",
    layout: j ? 1 : 0,
    by:
      j && !i
        ? ["", "Mira", "Dev", "Arun", "Sana", "Uma", "Yash", "The collective"][
            j
          ]
        : "",
    art: [
      [8, 1, 2, 3, 4, 5, 6, 7],
      [8, 0, 11, 6, 4, 11, 6, 6],
      [8, 7, 0, 5, 9, 4, 10, 7],
      [8, 0, 1, 5, 3, 6, 10, 0],
      [8, 5, 2, 0, 4, 9, 1, 7],
    ][i][j],
    bend: [270, 182, 290, 320, 215, 306, 251, 215][j],
  })),
}));
export function accessible(p: Page) {
  return [
    p.alt || (p.art !== 8 ? motifs[p.art] : ""),
    ...p.layers
      .filter((l) => !l.hidden && ["bubble", "text"].includes(l.kind))
      .map((l) => l.text),
    p.text,
  ]
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (/[.!?।]$/.test(s) ? s : s + "."))
    .join(" ");
}
export function cloneBook(book: Book): Book {
  return { ...structuredClone(book), id: uuid() };
}
