import type { Book } from "./book";
import { wrap } from "./art";
import { download } from "./storage";

export function videoType() {
  if (
    typeof MediaRecorder === "undefined" ||
    typeof HTMLCanvasElement === "undefined" ||
    !HTMLCanvasElement.prototype.captureStream
  )
    return "";
  return (
    [
      "video/mp4;codecs=avc1.42E01F",
      "video/webm;codecs=vp8",
      "video/webm",
      "video/mp4",
    ].find((t) => MediaRecorder.isTypeSupported(t)) || ""
  );
}

// Timed cuts on the finished crops. The video track is generated solely from the canvas.
export async function exportAnimatic(
  book: Book,
  seconds: number,
  signal: AbortSignal,
  progress: (i: number) => void,
) {
  const mimeType = videoType();
  if (!mimeType)
    throw Error(
      "This browser cannot record video. You can still play the frames and save the PDF.",
    );
  const photos = await Promise.all(
    book.pages.map(async (p) => {
      const image = new Image();
      image.src = p.layers.find((l) => l.kind === "photo")!.src!;
      await image.decode();
      return image;
    }),
  );
  signal.throwIfAborted();
  const c = document.createElement("canvas");
  c.width = 720;
  c.height = 1280;
  const g = c.getContext("2d")!;
  const stream = c.captureStream(24);
  let timer = 0;
  try {
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 4200000,
    });
    const chunks: Blob[] = [];
    const done = new Promise<void>((resolve, reject) => {
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () =>
        reject(Error("Video export failed. Try another browser."));
      recorder.onstop = () => resolve();
    });
    const captions = book.pages.map((page) => {
      let size = 50;
      while (size > 30 && wrap(page.text, 610, size).length * size * 1.16 > 268)
        size -= 2;
      return { size, lines: wrap(page.text, 610, size) };
    });
    let previous = -1;
    function paint(elapsed: number) {
      const i = Math.min(7, Math.floor(elapsed / seconds));
      if (i !== previous) {
        previous = i;
        progress(i + 1);
      }
      g.fillStyle = "#fff8e4";
      g.fillRect(0, 0, 720, 1280);
      g.fillStyle = "#122f32";
      g.font = "bold 23px monospace";
      g.fillText("FOLDPRESS   /   PHOTO COMIC", 40, 77);
      g.fillStyle = "#bc3d1e";
      g.fillText("0" + (i + 1) + " / 08", 567, 77);
      g.fillStyle = "#122f32";
      g.font = "bold 62px Georgia,serif";
      g.fillText(book.title, 36, 179, 645);
      g.fillRect(32, 231, 656, 581);
      g.drawImage(photos[i], 36, 235, 648, 573);
      const { size, lines } = captions[i];
      g.font = size + "px Georgia,serif";
      lines.forEach((s, j) =>
        g.fillText(s, 46, 856 + size + j * size * 1.16, 627),
      );
      g.font = "bold 23px monospace";
      g.fillText(book.author, 47, 1184, 625);
      for (let j = 0; j < 8; j++) {
        g.fillStyle = "#e2d7bf";
        g.fillRect(39 + j * 81, 1225, 75, 9);
        g.fillStyle = "#d94b25";
        g.fillRect(
          39 + j * 81,
          1225,
          75 * Math.min(1, Math.max(0, elapsed / seconds - j)),
          9,
        );
      }
    }
    const start = performance.now();
    recorder.start();
    paint(0);
    const stop = () => {
      if (recorder.state === "recording") recorder.stop();
    };
    signal.addEventListener("abort", stop, { once: true });
    timer = window.setInterval(() => {
      const elapsed = (performance.now() - start) / 1000;
      paint(elapsed);
      if (elapsed >= 8 * seconds) stop();
    }, 1000 / 24);
    try {
      await done;
    } finally {
      signal.removeEventListener("abort", stop);
    }
    if (signal.aborted) return;
    if (!chunks.length)
      throw Error("The video is empty. Keep this tab visible while exporting.");
    const ext = mimeType.includes("mp4") ? "mp4" : "webm";
    download(
      new Blob(chunks, { type: "video/" + ext }),
      "FoldPress-animatic." + ext,
    );
  } finally {
    clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
  }
}
