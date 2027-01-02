"use client";
import { useEffect, useRef, useState } from "react";
import { sceneEffect, type Intensity, type Effect } from "@/lib/motion";
import { transition, type Transition } from "@/lib/transitions";
import { videoRatios, type VideoRatio } from "@/lib/living";
import type { Book } from "@/lib/book";
import { pageSVG } from "@/lib/art";
export function MotionPreview({
  book,
  scene,
  intensity,
  kind,
  ratio,
}: {
  book: Book;
  scene: Effect;
  intensity: Intensity;
  kind: Transition;
  ratio: VideoRatio;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    [running, toggle] = useState(false),
    [failure, error] = useState(false);
  const config = videoRatios[ratio];
  useEffect(() => {
    if (!running || !ref.current) return;
    const canvas = ref.current!,
      g = canvas.getContext("2d")!,
      pages = [new Image(), new Image()];
    let alive = true,
      handle = 0;
    const urls = pages.map((img, i) => {
      const url = URL.createObjectURL(
        new Blob([pageSVG(book, i)], { type: "image/svg+xml" }),
      );
      img.src = url;
      return url;
    });
    error(false);
    Promise.all(pages.map((img) => img.decode()))
      .then(() => {
        if (!alive) return;
        const origin = performance.now(),
          W = canvas.width,
          H = canvas.height,
          h = Math.min(H * 0.91, W * 1.25),
          w = (h * 420) / 594,
          x = (W - w) / 2,
          y = (H - h) / 2;
        function frame(now: number) {
          if (!alive) return;
          const t = Math.floor((Math.max(0, now - origin) * 24) / 1000) / 24,
            index = Math.floor(t / 2) % 2,
            step = t % 2;
          const page = (i: number, clock: number) => {
            g.drawImage(pages[i], x, y, w, h);
            g.save();
            g.translate(x, y);
            g.scale(w / 420, h / 594);
            sceneEffect(g, scene, clock, intensity);
            g.restore();
          };
          g.fillStyle = "#132f32";
          g.fillRect(0, 0, W, H);
          transition(
            g,
            kind,
            (step - 1.3) / 0.7,
            x,
            y,
            w,
            h,
            () => page(index, step),
            () => page(1 - index, Math.max(0, step - 1.3)),
          );
          handle = requestAnimationFrame(frame);
        }
        handle = requestAnimationFrame(frame);
      })
      .catch(() => {
        if (alive) error(true);
      });
    return () => {
      alive = false;
      cancelAnimationFrame(handle);
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [running, kind, ratio, scene, intensity, book]);
  return (
    <div className="motionSample">
      <button
        type="button"
        aria-pressed={running}
        onClick={() => {
          error(false);
          toggle(!running);
        }}
      >
        {running ? "Stop motion preview" : "Preview motion"}
      </button>
      {running && (
        <>
          {failure ? (
            <p>Preview unavailable. Try a smaller image.</p>
          ) : (
            <canvas
              aria-label="First two pages with scene effects and transition"
              ref={ref}
              width={config.w / 2}
              height={config.h / 2}
              style={{
                borderRadius: 9,
                display: "block",
                maxWidth: "100%",
                maxHeight: 236,
                margin: "10px auto",
              }}
            />
          )}
          <small>First two pages · silent loop</small>
        </>
      )}
      {kind === "flash" || scene === "Lightning Flash" ? (
        <p>
          Contains a light flash. Choose a different option if sensitive to
          flashes.
        </p>
      ) : null}
    </div>
  );
}
