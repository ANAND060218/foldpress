import { isActor } from "./studio";
import { transition, type Transition } from "./transitions";
import { sceneEffect, speakingAt, type Effect, type Intensity } from "./motion";
import type { Book } from "./book";
import { wrap } from "./art";
import { raster } from "./export";
import { score, type Mood } from "./music";
import { download } from "./storage";
export const videoRatios = {
  "9:16": { label: "9:16 · Reels / Shorts", w: 720, h: 1280 },
  "1:1": { label: "1:1 · Square post", w: 1080, h: 1080 },
  "16:9": { label: "16:9 · YouTube / Landscape", w: 1280, h: 720 },
} as const;
export type VideoRatio = keyof typeof videoRatios;
export type ReelOptions = {
  ratio?: VideoRatio;
  motion?: boolean;
  effect?: Effect;
  intensity?: Intensity;
  useSample?: boolean;
  seconds: number;
  audio: boolean;
  mood?: Mood;
  volume?: number;
  duck?: boolean;
  preview?: (blob: Blob) => void;
  transition: Transition;
  link: string;
  subs: string[];
};
export function codec(sound: boolean) {
  if (
    typeof MediaRecorder === "undefined" ||
    typeof HTMLCanvasElement === "undefined" ||
    !HTMLCanvasElement.prototype.captureStream
  )
    return "";
  return (
    (sound
      ? ["video/webm;codecs=vp8,opus", "video/mp4;codecs=avc1.42E01F,mp4a.40.2"]
      : ["video/mp4;codecs=avc1.42E01F", "video/webm;codecs=vp8"]
    ).find((v) => MediaRecorder.isTypeSupported(v)) || ""
  );
}
export function timeline(seconds: number, clips: number[], subs: string[]) {
  let total = 0;
  const frames = clips.map((len, i) => {
    const start = total;
    total += Math.max(seconds, len + 0.55);
    return { start, end: total, words: subs[i]?.trim() || "" };
  });
  const stamp = (v: number) =>
    new Date(Math.round(v * 1000)).toISOString().slice(11, -1);
  const track =
    "WEBVTT\n\n" +
    frames
      .filter((f) => f.words)
      .map(
        (f) =>
          stamp(f.start) +
          " --> " +
          stamp(f.end) +
          "\n" +
          f.words
            .replace(/\s+/g, " ")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;"),
      )
      .join("\n\n") +
    "\n";
  return { frames, total, track };
}
export async function living(
  book: Book,
  opts: ReelOptions,
  signal: AbortSignal,
  report: (p: number) => void,
) {
  const clips = book.pages.map((p, i) =>
    opts.audio
      ? p.voice ||
        (opts.useSample !== false &&
        book.id === "home" &&
        location.hash === "#read/home"
          ? "/narration/home-" + (i + 1) + ".mp3"
          : "")
      : "",
  );
  const sound = clips.some(Boolean) || !!opts.mood;
  const mimeType = codec(sound);
  if (!mimeType)
    throw Error(
      sound
        ? "This browser cannot record narrated video. Deselect audio or use Chrome."
        : "Video not supported in this browser. Use the reading PDF or Chrome.",
    );
  const ratioKey: VideoRatio = opts.ratio || "9:16";
  const { w: W, h: H } = videoRatios[ratioKey];
  const isWide = ratioKey === "16:9";
  const headerH = isWide ? 60 : 88;
  const subH = isWide ? 118 : ratioKey === "1:1" ? 168 : 230;
  const availH = H - headerH - subH - 28;
  const maxPageW = isWide
    ? Math.min(460, (availH * 420) / 594)
    : Math.min(W - 80, (availH * 420) / 594);
  const subW = W - 80;
  const subFont = isWide ? 26 : 32;
  const ac = sound ? new AudioContext() : undefined;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!,
    stream = canvas.captureStream(24);
  let timer = 0;
  try {
    if (ac) await ac.resume();
    const audio = await Promise.all(
      clips.map(async (src) =>
        src && ac
          ? ac.decodeAudioData(await (await fetch(src)).arrayBuffer())
          : undefined,
      ),
    );
    const { frames, total, track } = timeline(
      opts.seconds,
      audio.map((buf) => buf?.duration || 0),
      opts.subs,
    );
    const images = [];
    for (let i = 0; i < 8; i++) {
      signal.throwIfAborted();
      const p = book.pages[i],
        full = await raster(book, i);
      const plain =
        p.text || p.layers.some((l) => l.kind === "bubble" || l.kind === "text")
          ? await raster(
              {
                ...book,
                pages: book.pages.map((page, j) =>
                  j !== i
                    ? page
                    : {
                        ...page,
                        text: "",
                        layers: page.layers.filter(
                          (l) => l.kind !== "text" && l.kind !== "bubble",
                        ),
                      },
                ),
              },
              i,
            )
          : full;
      const cast = p.layers.filter(
        (v) => !v.hidden && v.asset && isActor(v.asset),
      );
      const speaker = (
        cast.find((v) => v.role && opts.subs[i]?.startsWith(v.role + ":")) ||
        cast[0]
      )?.id;
      const cells = [full];
      if (opts.motion && speaker) {
        for (let k = 1; k < (audio[i] ? 8 : 4); k++) {
          signal.throwIfAborted();
          cells.push(
            await raster(book, i, 1.25, "color", {
              frame: k % 4,
              talking: k >= 4,
              speaker,
            }),
          );
        }
      }
      images.push({ full, plain, cells });
      report((i + 1) / 80);
    }
    const art = images;
    let qr: HTMLImageElement | undefined;
    if (opts.link) {
      qr = new Image();
      qr.src = await (
        await import("qrcode")
      ).toDataURL(opts.link, {
        width: 448,
        margin: 4,
        errorCorrectionLevel: "M",
      });
      await qr.decode();
    }
    const dest = ac?.createMediaStreamDestination();
    if (dest) stream.addTrack(dest.stream.getAudioTracks()[0]);
    const rec = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 4500000,
    });
    const chunks: Blob[] = [];
    const end = new Promise<void>((ok, no) => {
      rec.onstop = () => ok();
      rec.onerror = () => no(Error("Video recording failed."));
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
    });
    const duration = total + (qr ? 3 : 0);
    const cap = (v: number) => Math.max(0, Math.min(1, v));
    const words = frames.map((f) =>
      wrap(f.words.replace(/\s+/g, " "), subW, subFont, "sans-serif", true),
    );
    function drawPage(i: number, u: number) {
      const zoom = 1 + 0.052 * u;
      const width = maxPageW * zoom,
        height = (width * 594) / 420;
      const x = (W - width) / 2 + (i % 2 ? -1 : 1) * (u - 0.5) * 18,
        y = headerH + (availH - height) / 2 + (0.5 - u) * 14;
      const t = u * (frames[i].end - frames[i].start),
        cells = art[i].cells;
      const current =
        cells.length === 1
          ? cells[0]
          : cells[
              (Math.floor(t * 5) % 4) + (speakingAt(audio[i], t - 0.32) ? 4 : 0)
            ];
      g.drawImage(
        art[i].plain === art[i].full ? current : art[i].plain,
        x,
        y,
        width,
        height,
      );
      if (art[i].plain !== art[i].full) {
        g.save();
        const reveal = cap((u - 0.06) * 5);
        g.globalAlpha *= reveal;
        g.drawImage(current, x, y - (1 - reveal) * 14, width, height);
        g.restore();
      }
      if (opts.effect) {
        g.save();
        g.translate(x, y);
        g.scale(width / 420, height / 594);
        sceneEffect(g, opts.effect, t, opts.intensity);
        g.restore();
      }
    }
    function paint(t: number) {
      const i = frames.findIndex((f) => t < f.end);
      g.fillStyle = "#132f32";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#fff5d8";
      g.font = isWide ? "bold 20px monospace" : "bold 24px monospace";
      g.textAlign = "center";
      g.fillText(
        i < 0
          ? "FOLDPRESS   /   READ THE BOOK"
          : "FOLDPRESS   /   0" + (i + 1) + "   OF   08",
        W / 2,
        isWide ? 38 : 61,
      );
      if (i < 0) {
        if (qr) {
          const qrSize = Math.min(420, Math.floor(H * 0.45));
          g.font = isWide ? "bold 42px Georgia" : "bold 54px Georgia";
          g.fillText(
            book.title,
            W / 2,
            Math.max(headerH + 54, H * 0.22),
            W - 80,
          );
          g.drawImage(qr, (W - qrSize) / 2, (H - qrSize) / 2, qrSize, qrSize);
          g.font = isWide ? "24px sans-serif" : "30px sans-serif";
          g.fillText(
            "Scan to read the full edition",
            W / 2,
            Math.min(H - 42, (H + qrSize) / 2 + 64),
          );
        }
        return;
      }
      const f = frames[i],
        u = cap((t - f.start) / (f.end - f.start)),
        phase = cap((t - f.start) / Math.min(0.64, (f.end - f.start) * 0.55));
      if (!i || phase >= 1) drawPage(i, u);
      else {
        const h = (maxPageW * 594) / 420;
        g.save();
        g.beginPath();
        g.rect(0, headerH, W, availH + 20);
        g.clip();
        transition(
          g,
          opts.transition,
          phase,
          (W - maxPageW) / 2,
          headerH + (availH - h) / 2,
          maxPageW,
          h,
          () => drawPage(i - 1, 1),
          () => drawPage(i, u),
        );
        g.restore();
      }
      const subTop = H - subH;
      g.fillStyle = "#132f32";
      g.fillRect(0, subTop, W, subH);
      g.fillStyle = "#fff5d8";
      g.font = `bold ${subFont}px sans-serif`;
      const maxLines = isWide ? 2 : 3;
      const lines = words[i],
        offset = Math.floor(u * Math.ceil(lines.length / maxLines)) * maxLines;
      lines
        .slice(offset, offset + maxLines)
        .forEach((s, j) =>
          g.fillText(
            s,
            W / 2,
            subTop + (isWide ? 42 : 58) + j * (subFont + 10),
            subW,
          ),
        );
      g.fillStyle = "#ff7544";
      g.fillRect(0, H - 12, (W * t) / total, 12);
    }
    signal.throwIfAborted();
    if (
      typeof VideoEncoder !== "undefined" &&
      typeof OfflineAudioContext !== "undefined"
    ) {
      const { encodeFrames } = await import("./renderMovie");
      const file = await encodeFrames(
        canvas,
        duration,
        paint,
        signal,
        report,
        audio,
        frames,
        opts,
      );
      if (file) {
        if (opts.preview) opts.preview(file);
        else
          download(
            file,
            "FoldPress-story-" + ratioKey.replace(":", "x") + ".webm",
          );
        return track;
      }
    }
    const music =
      ac && dest && opts.mood
        ? score(ac, dest, opts.mood, opts.volume ?? 0.32)
        : undefined;
    const stop = () => {
      if (rec.state === "recording") rec.stop();
    };
    let interrupted = false;
    const hidden = () => {
      if (document.hidden) {
        interrupted = true;
        stop();
      }
    };
    signal.addEventListener("abort", stop, { once: true });
    document.addEventListener("visibilitychange", hidden);
    try {
      const now = () => (ac ? ac.currentTime : performance.now() / 1000);
      rec.start(1000);
      const start = now();
      paint(0);
      music?.(
        start,
        duration,
        opts.duck === false
          ? []
          : audio.flatMap((a, i) =>
              a ? [{ at: frames[i].start + 0.32, length: a.duration }] : [],
            ),
      );
      if (ac && dest)
        audio.forEach((buf, i) => {
          if (buf) {
            const src = ac.createBufferSource();
            src.buffer = buf;
            src.connect(dest);
            src.start(start + frames[i].start + 0.32);
          }
        });
      timer = window.setInterval(() => {
        const elapsed = now() - start;
        if (elapsed >= duration) {
          stop();
          return;
        }
        paint(elapsed);
        report(0.1 + (0.9 * elapsed) / duration);
      }, 1000 / 24);
      await end;
    } finally {
      signal.removeEventListener("abort", stop);
      document.removeEventListener("visibilitychange", hidden);
      stop();
    }
    signal.throwIfAborted();
    if (interrupted || !chunks.length)
      throw Error("Export interrupted. Keep the tab visible and retry.");
    const ext = mimeType.includes("mp4") ? "mp4" : "webm";
    const movie = new Blob(chunks, { type: "video/" + ext });
    if (opts.preview) opts.preview(movie);
    else
      download(
        movie,
        "FoldPress-story-" + ratioKey.replace(":", "x") + "." + ext,
      );
    return track;
  } finally {
    clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    await ac?.close();
  }
}
