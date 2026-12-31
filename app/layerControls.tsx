"use client";
import type { Layer } from "../lib/book";
import { importPhoto } from "../lib/storage";
export function LayerControls({
  layer: l,
  layers,
  edit,
  replace,
  notify,
}: {
  layer: Layer;
  layers: Layer[];
  edit: (fields: Partial<Layer>) => void;
  replace: (layers: Layer[]) => void;
  notify: (s: string) => void;
}) {
  const type = l.kind === "bubble" || l.kind === "text";
  const range = (
    title: string,
    key: "leading" | "tracking" | "weight" | "tailX" | "tailY",
    initial: number,
    min: number,
    max: number,
    step = 1,
  ) => (
    <label>
      {title} · {l[key] ?? initial}
      <input
        type="range"
        value={l[key] ?? initial}
        min={min}
        max={max}
        step={step}
        onChange={(e) => edit({ [key]: Number(e.target.value) })}
      />
    </label>
  );
  function distribute(axis: "x" | "y") {
    const size = axis === "x" ? "w" : "h";
    const eligible = layers
      .filter((o) => o.kind !== "pen" && !o.locked && !o.hidden)
      .sort((a, b) => a[axis] - b[axis]);
    if (eligible.length < 3)
      return notify("Use at least three visible, unlocked objects.");
    const first = eligible[0],
      last = eligible[eligible.length - 1];
    const gap =
      (last[axis] +
        last[size] -
        first[axis] -
        eligible.reduce((n, x) => n + x[size], 0)) /
      (eligible.length - 1);
    let cursor = first[axis];
    const result = layers.slice();
    for (const item of eligible) {
      result[layers.indexOf(item)] = { ...item, [axis]: cursor };
      cursor += item[size] + gap;
    }
    replace(result);
  }
  return (
    <>
      {l.kind === "photo" && (
        <label className="btn wide">
          {l.src ? "Replace photo" : "Fill photo frame"}
          <input
            hidden
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f)
                try {
                  edit({ src: (await importPhoto(f)).src });
                } catch {
                  notify("Choose a smaller JPEG, PNG or WebP.");
                }
            }}
          />
        </label>
      )}
      {type && (
        <>
          <button
            aria-pressed={!!l.italic}
            onClick={() => edit({ italic: !l.italic })}
          >
            Italic
          </button>
          <label>
            Text alignment
            <select
              value={l.align || "left"}
              onChange={(e) =>
                edit({ align: e.target.value as Layer["align"] })
              }
            >
              {["left", "center", "right"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          {range("Line height", "leading", 1.15, 0.7, 3, 0.05)}
          {range("Letter spacing", "tracking", 0, -2, 10, 0.5)}
          {l.kind === "bubble" &&
            ["speech", "thought", "shout", "whisper", "sketch"].includes(
              l.style || "speech",
            ) && (
              <>
                {range("Tail across", "tailX", 21, -200, l.w + 200)}
                {range("Tail down", "tailY", l.h + 25, -200, l.h + 260)}
              </>
            )}
        </>
      )}
      {["bubble", "text", "oval", "rect", "photo"].includes(l.kind) && (
        <details>
          <summary>Fill & border</summary>
          {l.kind !== "photo" && (
            <label>
              Fill colour{" "}
              <input
                type="color"
                value={l.background || "#fffdf6"}
                onChange={(e) =>
                  edit({ background: e.target.value, fill: true })
                }
              />
            </label>
          )}
          {l.kind === "text" && (
            <button onClick={() => edit({ background: undefined, weight: 0 })}>
              Clear fill
            </button>
          )}
          <label>
            Border colour{" "}
            <input
              type="color"
              value={l.border || "#152e35"}
              onChange={(e) =>
                edit({ border: e.target.value, weight: l.weight ?? 3 })
              }
            />
          </label>
          {range("Border width", "weight", l.kind === "bubble" ? 3 : 0, 0, 18)}
          <label>
            Border style
            <select
              value={l.dash || (l.style === "whisper" ? "dashed" : "solid")}
              onChange={(e) => edit({ dash: e.target.value as Layer["dash"] })}
            >
              {["solid", "dashed", "dotted"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        </details>
      )}
      <div className="row">
        {(["shadow", "flipX", "flipY"] as const).map((key, i) => (
          <button
            key={key}
            aria-pressed={!!l[key]}
            onClick={() => edit({ [key]: !l[key] })}
          >
            {["Shadow", "Flip X", "Flip Y"][i]}
          </button>
        ))}
      </div>
      {l.kind !== "pen" && (
        <details>
          <summary>Align & distribute</summary>
          <div className="row">
            {[0, 0.5, 1].map((t, i) => (
              <button key={t} onClick={() => edit({ x: 34 + t * (352 - l.w) })}>
                {["Left", "Center", "Right"][i]}
              </button>
            ))}
            {[0, 0.5, 1].map((t, i) => (
              <button key={t} onClick={() => edit({ y: 34 + t * (526 - l.h) })}>
                {["Top", "Middle", "Bottom"][i]}
              </button>
            ))}
          </div>
          <p>Space all unlocked visible objects evenly.</p>
          <button onClick={() => distribute("x")}>Horizontal</button>
          <button onClick={() => distribute("y")}>Vertical</button>
        </details>
      )}
    </>
  );
}
