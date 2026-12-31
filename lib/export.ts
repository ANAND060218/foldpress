import { profile, sheet, type Book, type Paper } from "./book";
import { pageSVG } from "./art";
import { download } from "./storage";
import { screen, type Finish } from "./ink";
const faceCache = new Map<string, Promise<string>>();
async function embedFaces(b: Book, i: number) {
  const names = new Set(
    b.pages[i].layers
      .filter((l) => !l.hidden && (l.kind === "text" || l.kind === "bubble"))
      .map((l) => l.font),
  );
  if (!names.size) return "";
  const faces: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    if (sheet.href && new URL(sheet.href).origin !== location.origin) continue;
    for (const rule of Array.from(sheet.cssRules)) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const font = rule.style.fontFamily.replace(/["']/g, "");
      if (!Array.from(names).some((n) => n === font)) continue;
      const src = rule.style
        .getPropertyValue("src")
        .match(/url\(["']?([^"')]+)/)?.[1];
      if (!src) continue;
      const url = new URL(src, sheet.href || location.href);
      if (url.origin !== location.origin || !url.pathname.endsWith(".woff2"))
        continue;
      if (!faceCache.has(url.href))
        faceCache.set(
          url.href,
          fetch(url)
            .then((r) => r.blob())
            .then(
              (blob) =>
                new Promise<string>((resolve, reject) => {
                  const reader = new FileReader();
                  reader.onload = () => resolve(String(reader.result));
                  reader.onerror = reject;
                  reader.readAsDataURL(blob);
                }),
            ),
        );
      const data = await faceCache.get(url.href);
      faces.push(
        "@font-face{font-family:'" +
          font +
          "';font-weight:" +
          rule.style.fontWeight +
          ";src:url(" +
          data +
          ")}",
      );
    }
  }
  await Promise.all(
    Array.from(names, (face) => document.fonts.load('24px "' + face + '"')),
  );
  return faces.length ? "<style>" + faces.join("") + "</style>" : "";
}
export async function raster(
  b: Book,
  i: number,
  scale = 2,
  finish: Finish = "color",
) {
  const faces = await embedFaces(b, i);
  const img = new Image(),
    url = URL.createObjectURL(
      new Blob([pageSVG(b, i).replace(">", () => ">" + faces)], {
        type: "image/svg+xml",
      }),
    );
  try {
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 420 * scale;
    c.height = 594 * scale;
    const ctx = c.getContext("2d")!;
    if (finish === "mono") ctx.filter = "grayscale(100%)";
    ctx.drawImage(img, 0, 0, c.width, c.height);
    if (finish === "riso") {
      const data = ctx.getImageData(0, 0, c.width, c.height);
      screen(data.data, c.width, scale);
      ctx.putImageData(data, 0, 0);
    }
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function exportBook(
  b: Book,
  paper: Paper | "Reading" | "Story",
  finish: Finish = "color",
  guides = true,
  link = "",
) {
  if (paper === "Story") {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffefd0";
    ctx.fillRect(0, 0, 1080, 1920);
    ctx.drawImage(await raster(b, 0, 3, finish), 60, 214, 960, 1358);
    ctx.fillStyle = "#1c3335";
    ctx.textAlign = "center";
    ctx.font = "bold 35px serif";
    ctx.fillText("FoldPress   /   Pocket stories", 540, 120);
    if (link) {
      const code = new Image();
      code.src = await (
        await import("qrcode")
      ).toDataURL(link, { width: 240, margin: 4, errorCorrectionLevel: "M" });
      await code.decode();
      ctx.drawImage(code, 780, 1614, 240, 240);
      ctx.textAlign = "left";
      ctx.font = "bold 50px serif";
      ctx.fillText(b.title, 60, 1690, 674);
      ctx.font = "31px sans-serif";
      ctx.fillText(b.author, 60, 1750, 674);
      ctx.font = "bold 26px sans-serif";
      ctx.fillText("SCAN TO READ   →", 60, 1830);
    } else {
      ctx.font = "60px serif";
      ctx.fillText(b.title, 540, 1720, 930);
      ctx.font = "32px sans-serif";
      ctx.fillText(b.author, 540, 1805, 950);
    }
    const png = await new Promise<Blob | null>((done) => canvas.toBlob(done));
    if (!png) throw Error("PNG could not be encoded.");
    download(png, b.title + "-story.png");
    return;
  }
  const { jsPDF } = await import("jspdf");
  const qr = link
    ? await (
        await import("qrcode")
      ).toDataURL(link, { width: 520, margin: 4, errorCorrectionLevel: "M" })
    : null;
  const reading = paper === "Reading";
  const [w, h] = reading ? [74.25, 105] : profile[paper];
  const pdf = new jsPDF({
    unit: "mm",
    orientation: reading ? "portrait" : "landscape",
    format: [w, h],
    compress: true,
  });
  for (let j = 0; j < 8; j++) {
    const c = await raster(b, reading ? j : sheet[j] - 1, 3, finish);
    if (reading) {
      if (j) pdf.addPage([w, h], "portrait");
      pdf.addImage(c.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, w, h);
    } else {
      const tile = document.createElement("canvas");
      tile.width = c.width;
      tile.height = c.height;
      const ctx = tile.getContext("2d")!;
      if (j < 4) {
        ctx.translate(c.width, c.height);
        ctx.rotate(Math.PI);
      }
      ctx.drawImage(c, 0, 0);
      pdf.addImage(
        tile.toDataURL("image/jpeg", 0.95),
        "JPEG",
        ((j % 4) * w) / 4,
        j < 4 ? 0 : h / 2,
        w / 4,
        h / 2,
      );
    }
  }
  if (qr) {
    const x = reading ? w : w * 0.25,
      y = reading ? h : h * 0.5;
    pdf.addImage(qr, "PNG", (reading ? 0 : w / 2) + x - 29, h - 30, 23, 23);
  }
  if (guides && !reading) {
    pdf.setLineWidth(0.1);
    pdf.setDrawColor(80);
    pdf.setLineDashPattern([0.4, 1], 0);
    for (let i = 1; i < 4; i++) pdf.line((i * w) / 4, 0, (i * w) / 4, h);
    pdf.line(0, h / 2, w, h / 2);
    pdf.setLineWidth(0.34);
    pdf.setLineDashPattern([2, 0.8], 0);
    pdf.line(w / 4, h / 2, (3 * w) / 4, h / 2);
    pdf.setLineDashPattern([], 0);
    for (const x of [w / 4, (3 * w) / 4]) pdf.line(x, h / 2 - 2, x, h / 2 + 2);
    pdf.setFontSize(6);
    pdf.text("CUT BETWEEN MARKS ONLY", w * 0.375, h / 2 + 3, {
      align: "center",
    });
  }
  pdf.setProperties({ title: b.title, author: b.author });
  download(pdf.output("blob"), b.title + "-" + paper + ".pdf");
}
