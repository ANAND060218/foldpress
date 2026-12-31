import { bookSchema, createBook, empty, layer } from "./book";
import { screen } from "./ink";
import { wrap } from "./art";

export const finishes = ["Photo", "Comic", "Newsprint", "Two inks"] as const;
export type Look = (typeof finishes)[number];
export interface Frame {
  photo: number;
  zoom: number;
  x: number;
  y: number;
  caption: string;
  alt: string;
}

export function storyboard(n: number): Frame[] {
  if (!Number.isInteger(n) || n < 1 || n > 8)
    throw Error("Select one to eight pictures.");
  const sequence = Array.from({ length: 8 }, (_, i) => Math.floor((i * n) / 8));
  return sequence.map((photo, i) => {
    const j = i - sequence.indexOf(photo);
    return {
      photo,
      zoom: [100, 145, 180, 115, 155, 200, 125, 100][j],
      x: [50, 27, 73, 44, 80, 32, 58, 50][j],
      y: [50, 42, 52, 40, 69, 56, 37, 50][j],
      caption: "",
      alt: "",
    };
  });
}

export function crop(width: number, height: number, f: Frame) {
  const aspect = 344 / 304;
  const w = (Math.min(width, height * aspect) * 100) / f.zoom,
    h = w / aspect;
  return [((width - w) * f.x) / 100, ((height - h) * f.y) / 100, w, h] as const;
}

// Keep decoded originals in memory only. Export the visible area, never the hidden crop.
export async function decodePhoto(file: File) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 12e6)
    throw Error("Use a JPEG, PNG or WebP up to 12 MB each.");
  const raw = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(raw.width, raw.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(raw.width * scale));
    canvas.height = Math.max(1, Math.round(raw.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff7e2";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(raw, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    raw.close();
  }
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
// Quantize tones and ink high-contrast contours. No model or web service is used.
export function comicPixels(d: Uint8ClampedArray, width: number, look: Look) {
  if (look === "Photo") return;
  if (look === "Two inks") return screen(d, width, width / 344);
  const luma = new Uint8Array(d.length / 4);
  for (let j = 0; j < luma.length; j++)
    luma[j] = 0.24 * d[4 * j] + 0.64 * d[4 * j + 1] + 0.12 * d[4 * j + 2];
  const mono = look === "Newsprint";
  for (let j = 0; j < luma.length; j++) {
    const x = j % width,
      y = Math.floor(j / width),
      i = j * 4;
    const k = luma[j];
    const grad =
      Math.abs(
        (x === 0 ? k : luma[j - 1]) - (x === width - 1 ? k : luma[j + 1]),
      ) + Math.abs((luma[j - width] ?? k) - (luma[j + width] ?? k));
    const edge = clamp((grad - 24) / 46);
    const dot = Math.cos((x + y) * 0.83) + Math.cos((x - y) * 0.83);
    const shade = mono
      ? clamp((k - 126 + dot * 49) / 16 + 0.5)
      : Math.round(clamp((k - 14) / 218) * 5) / 5;
    for (let c = 0; c < 3; c++) {
      const ink = mono ? 21 : [15, 36, 49][c],
        paper = mono ? 246 : [255, 242, 209][c];
      const tone =
        ink + (paper - ink) * shade + (mono ? 0 : (d[i + c] - k) * 1.22);
      d[i + c] = tone * (1 - edge) + ink * edge;
    }
  }
}
export function develop(photo: HTMLCanvasElement, f: Frame, look: Look) {
  const out = document.createElement("canvas");
  out.width = 688;
  out.height = 608;
  const ctx = out.getContext("2d")!;
  ctx.drawImage(
    photo,
    ...crop(photo.width, photo.height, f),
    0,
    0,
    out.width,
    out.height,
  );
  if (look !== "Photo") {
    const pixels = ctx.getImageData(0, 0, out.width, out.height);
    comicPixels(pixels.data, out.width, look);
    ctx.putImageData(pixels, 0, 0);
  }
  for (const quality of [0.88, 0.74, 0.59, 0.42]) {
    let url = out.toDataURL("image/webp", quality);
    if (!url.startsWith("data:image/webp;"))
      url = out.toDataURL("image/jpeg", quality);
    if (url.length <= 439000) return url;
  }
  throw Error("Too much detail in this frame. Try another crop or finish.");
}
export function photoBook(
  title: string,
  by: string,
  frames: Frame[],
  images: string[],
) {
  const b = createBook(title.trim() || "My photo story", by.trim(), 0);
  b.connected = false;
  b.pages = frames.map((f, i) => {
    const text = f.caption;
    let size = 28;
    while (size > 15 && wrap(text, 346, size).length * size * 1.17 > 102)
      size--;
    return {
      ...empty(),
      layout: 8,
      by: b.author,
      alt: f.alt,
      text,
      size,
      paper: "#fff9e9",
      layers: [
        layer("rect", {
          x: 34,
          y: 73,
          w: 352,
          h: 312,
          fill: true,
          size: 2,
          color: "#142e32",
        }),
        layer("photo", { src: images[i], x: 38, y: 77, w: 344, h: 304 }),
      ],
    };
  });
  return bookSchema.parse(b);
}
