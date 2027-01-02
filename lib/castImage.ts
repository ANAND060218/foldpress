import { drawLayer } from "./art";
import { type Layer, layer } from "./book";
import { comicPixels } from "./photoComic";
import { type Finish, limit, thumbnailLimit } from "./cast";
function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
function shrink(source: HTMLCanvasElement, side: number) {
  const s = Math.min(1, side / Math.max(source.width, source.height)),
    out = canvas(source.width * s, source.height * s);
  const g = out.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(source, 0, 0, out.width, out.height);
  return out;
}
function compress(c: HTMLCanvasElement, size: number) {
  for (const scale of [1, 0.78, 0.54]) {
    const source =
      scale === 1 ? c : shrink(c, scale * Math.max(c.width, c.height));
    for (const q of [0.88, 0.7, 0.51]) {
      const url = source.toDataURL("image/webp", q);
      if (url.startsWith("data:image/") && url.length <= size) return url;
    }
  }
  throw Error("Try a smaller image or a simpler finish.");
}
export function popArt(d: Uint8ClampedArray, w: number) {
  const palette = [
    [34, 28, 65],
    [218, 51, 95],
    [244, 114, 57],
    [251, 196, 64],
    [117, 231, 206],
    [255, 247, 201],
  ];
  for (let i = 0; i < d.length; i += 4) {
    const value = 0.25 * d[i] + 0.61 * d[i + 1] + 0.14 * d[i + 2];
    const x = (i / 4) % w,
      y = Math.floor(i / 4 / w),
      dot = ((x % 7) - 3) ** 2 + ((y % 7) - 3) ** 2;
    const color =
      palette[dot < 3 && value < 170 ? 0 : Math.min(5, Math.floor(value / 43))];
    d[i] = color[0];
    d[i + 1] = color[1];
    d[i + 2] = color[2];
  }
}
export async function makePreset(l: Layer, finish: Finish) {
  const vector = l.kind !== "photo";
  if (vector && finish === "Original" && l.kind !== "pen")
    return { item: { ...l, src: undefined, hidden: false, locked: false } };
  const img = new Image();
  let w = l.kind === "pen" ? 420 : Math.max(1, l.w),
    h = l.kind === "pen" ? 594 : Math.max(1, l.h);
  if (vector) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="' +
      Math.max(1, Math.round((640 * h) / w)) +
      '" viewBox="-8 -8 ' +
      (w + 16) +
      " " +
      (h + 16) +
      '">' +
      drawLayer({ ...l, x: 0, y: 0, hidden: false, angle: 0 }) +
      "</svg>";
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  } else {
    if (!l.src) throw Error("Choose a photo first.");
    img.src = l.src;
  }
  await img.decode();
  if (!vector) {
    w = img.naturalWidth;
    h = img.naturalHeight;
  }
  const zoom = Math.min(vector ? 5 : 1, 640 / Math.max(w, h));
  let c = canvas(w * zoom, h * zoom);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, c.width, c.height);
  if (finish === "White Sticker Border") {
    const pad = Math.max(2, Math.round(0.024 * Math.max(c.width, c.height))),
      out = canvas(c.width + 2 * pad, c.height + 2 * pad),
      ctx = out.getContext("2d")!;
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI) / 24;
      ctx.drawImage(c, pad + pad * Math.cos(a), pad + pad * Math.sin(a));
    }
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(c, pad, pad);
    c = out;
  } else if (finish !== "Original") {
    const pixels = g.getImageData(0, 0, c.width, c.height);
    if (finish === "Pop-Art") popArt(pixels.data, c.width);
    else
      comicPixels(
        pixels.data,
        c.width,
        finish === "Sketch" ? "Pencil" : "Comic",
      );
    g.putImageData(pixels, 0, 0);
  }
  return {
    item: layer("photo", {
      src: compress(c, limit),
      w: c.width,
      h: c.height,
      text: "",
    }),
    thumb: compress(shrink(c, 112), thumbnailLimit),
  };
}
