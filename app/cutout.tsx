"use client";
import { useEffect, useRef, useState } from "react";
import { Dialog, err } from "./ui";
import { flood } from "@/lib/cutout";
import { imageData } from "@/lib/book";
export function Cutout({
  src,
  close,
  apply,
}: {
  src: string;
  close: () => void;
  apply: (url: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    raw = useRef<ImageData | undefined>(undefined),
    stack = useRef<ImageData[]>([]),
    [tool, choose] = useState("Wand"),
    [radius, size] = useState(24),
    [tolerance, range] = useState(38),
    [busy, wait] = useState(false),
    [msg, note] = useState(""),
    [ready, set] = useState(false);
  const ctx = () =>
    ref.current!.getContext("2d", { willReadFrequently: true })!;
  function save() {
    const c = ref.current!;
    stack.current = [
      ...stack.current.slice(-5),
      ctx().getImageData(0, 0, c.width, c.height),
    ];
  }
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const c = ref.current;
      if (!c) return;
      const s = Math.min(1, 960 / Math.max(img.width, img.height));
      c.width = Math.max(1, Math.round(img.width * s));
      c.height = Math.max(1, Math.round(img.height * s));
      ctx().drawImage(img, 0, 0, c.width, c.height);
      raw.current = ctx().getImageData(0, 0, c.width, c.height);
      set(true);
    };
    img.onerror = () => note("Photo unavailable.");
    img.src = src;
    return () => {
      img.onload = null;
    };
  }, [src]);
  async function segment() {
    let packed = "";
    wait(true);
    note("Preparing on-device portrait model…");
    try {
      const { ImageSegmenter, FilesetResolver } =
        await import("@mediapipe/tasks-vision");
      const vision = await FilesetResolver.forVisionTasks("/vision");
      if (typeof DecompressionStream !== "undefined") {
        note("Loading compressed portrait tools…");
        const res = await fetch(vision.wasmBinaryPath + ".bin", {
          signal: AbortSignal.timeout(90000),
        });
        if (res.ok && res.body) {
          const reader = res.body.getReader(),
            parts: Uint8Array<ArrayBuffer>[] = [];
          let size = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            parts.push(new Uint8Array(value));
            size += value.length;
            note(
              "Loading portrait tools · " + (size / 1048576).toFixed(1) + " MB",
            );
          }
          const bytes = await new Response(
            new Blob(parts)
              .stream()
              .pipeThrough(new DecompressionStream("gzip")),
          ).arrayBuffer();
          packed = URL.createObjectURL(
            new Blob([bytes], { type: "application/wasm" }),
          );
          vision.wasmBinaryPath = packed;
        }
      }
      if (!ref.current) return;
      note("Finding the subject on this device…");
      const model = await ImageSegmenter.createFromOptions(vision, {
        baseOptions: { modelAssetPath: "/portrait.tflite" },
        runningMode: "IMAGE",
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      });
      try {
        const c = ref.current!;
        if (!c) return;
        const o = raw.current!;
        const source = document.createElement("canvas");
        source.width = c.width;
        source.height = c.height;
        source.getContext("2d")!.putImageData(o, 0, 0);
        const result = model.segment(source);
        try {
          const mask = result.confidenceMasks?.[0];
          if (!mask) throw Error("No mask detected.");
          const data = mask.getAsFloat32Array(),
            out = new ImageData(
              new Uint8ClampedArray(o.data),
              c.width,
              c.height,
            );
          let kept = 0;
          for (let y = 0; y < c.height; y++)
            for (let x = 0; x < c.width; x++) {
              const strength =
                data[
                  Math.floor((y * mask.height) / c.height) * mask.width +
                    Math.floor((x * mask.width) / c.width)
                ];
              out.data[(y * c.width + x) * 4 + 3] *= Math.min(
                1,
                Math.max(0, (strength - 0.32) / 0.36),
              );
              if (strength > 0.5) kept++;
            }
          if (kept < 50)
            throw Error("No clear person found. Try the wand or erase brush.");
          save();
          ctx().putImageData(out, 0, 0);
          note("Check fine edges. Restore brings back details.");
        } finally {
          result.close();
        }
      } finally {
        model.close();
      }
    } catch (e) {
      note("Portrait cutout unavailable. " + err(e) + " Use Wand or Erase.");
    } finally {
      if (packed) URL.revokeObjectURL(packed);
      wait(false);
    }
  }
  function touch(e: React.PointerEvent<HTMLCanvasElement>, begin = false) {
    const c = e.currentTarget;
    if (!ready || busy || (!begin && !c.hasPointerCapture(e.pointerId))) return;
    const r = c.getBoundingClientRect(),
      x = Math.floor(((e.clientX - r.left) / r.width) * c.width),
      y = Math.floor(((e.clientY - r.top) / r.height) * c.height);
    if (x < 0 || x >= c.width || y < 0 || y >= c.height) return;
    if (begin) {
      save();
      c.setPointerCapture(e.pointerId);
    }
    const g = ctx();
    if (tool === "Wand") {
      if (!begin) return;
      const pixels = g.getImageData(0, 0, c.width, c.height);
      flood(pixels.data, c.width, x, y, tolerance);
      g.putImageData(pixels, 0, 0);
    } else {
      const data = g.getImageData(
        x - radius,
        y - radius,
        2 * radius,
        2 * radius,
      );
      for (let j = -radius; j < radius; j++)
        for (let i = -radius; i < radius; i++) {
          if (i * i + j * j > radius * radius) continue;
          const k = ((j + radius) * 2 * radius + i + radius) * 4 + 3;
          data.data[k] =
            tool === "Erase"
              ? 0
              : raw.current!.data[((y + j) * c.width + x + i) * 4 + 3];
        }
      g.putImageData(data, x - radius, y - radius);
    }
  }
  return (
    <Dialog title="Make a cutout" close={close}>
      <p>
        Tap the background with Wand, or isolate a person on this device. Erase
        and restore to refine edges.
      </p>
      <fieldset
        disabled={busy || !ready}
        style={{ border: 0, padding: 0, minWidth: 0 }}
      >
        <div className="row">
          <button onClick={segment}>Isolate person</button>
          {["Wand", "Erase", "Restore"].map((t) => (
            <button key={t} aria-pressed={t === tool} onClick={() => choose(t)}>
              {t}
            </button>
          ))}
        </div>
        <label>
          {tool === "Wand" ? "Color tolerance" : "Brush radius"}
          <input
            type="range"
            min="1"
            max="120"
            value={tool === "Wand" ? tolerance : radius}
            onChange={(e) => (tool === "Wand" ? range : size)(+e.target.value)}
          />
        </label>
        <canvas
          style={{
            display: "block",
            maxWidth: "100%",
            maxHeight: "44vh",
            margin: "12px auto",
            touchAction: "none",
            background:
              "repeating-conic-gradient(#dedcd7 0 25%, white 0 50%) 0/20px 20px",
            cursor: "crosshair",
          }}
          ref={ref}
          onPointerDown={(e) => touch(e, true)}
          onPointerMove={(e) => touch(e)}
        />
        <div className="row">
          <button
            onClick={() => {
              const last = stack.current.pop();
              if (last) ctx().putImageData(last, 0, 0);
            }}
          >
            Undo cut
          </button>
          <button
            onClick={() => {
              save();
              ctx().putImageData(raw.current!, 0, 0);
            }}
          >
            Reset
          </button>
          <button
            className="primary"
            onClick={() => {
              const c = ref.current!;
              const data = ctx().getImageData(0, 0, c.width, c.height);
              let left = false;
              for (let i = 3; i < data.data.length; i += 4) {
                if (data.data[i] > 0) left = true;
                else data.data.fill(0, i - 3, i);
              }
              if (!left)
                return note("Sticker is empty. Restore some pixels first.");
              const final = document.createElement("canvas");
              final.width = c.width;
              final.height = c.height;
              final.getContext("2d")!.putImageData(data, 0, 0);
              for (const q of [0.93, 0.79, 0.62, 0.46]) {
                const a = imageData.safeParse(final.toDataURL("image/webp", q));
                if (a.success) {
                  apply(a.data);
                  close();
                  return;
                }
              }
              note("Try a smaller photo.");
            }}
          >
            Apply cutout
          </button>
        </div>
      </fieldset>
      <p role="status">{msg}</p>
    </Dialog>
  );
}
