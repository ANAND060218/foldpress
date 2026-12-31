"use client";
import { useState, useEffect, useRef } from "react";
import { type Book, sheet } from "@/lib/book";
import { Art } from "./ui";
import { Play, Pause } from "lucide-react";
import { foldFaces } from "@/lib/fold";

export function Fold({
  book,
  choose,
}: {
  book: Book;
  choose: (i: number) => void;
}) {
  const [t, set] = useState(0),
    [moving, auto] = useState(false);
  const [width, resize] = useState(160),
    el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => resize(e.contentRect.width / 4));
    ro.observe(el.current!);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!moving) return;
    const start = performance.now() - t * 63;
    let raf = 0;
    const run = (now: number) => {
      const next = Math.min(100, Math.max(0, (now - start) / 63));
      set(next);
      if (next < 100) raf = requestAnimationFrame(run);
      else auto(false);
    };
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [moving]);
  const { faces, view } = foldFaces(t, width);
  return (
    <>
      <div className="foldField">
        <div ref={el} className="sheet crease" style={{ transform: view }}>
          {sheet.map((n, j) => (
            <button
              key={n}
              title={"Page " + n}
              aria-label={"Read page " + n}
              disabled={t > 0 && (t < 100 || n !== 1)}
              onClick={() => choose(n - 1)}
              style={{ transform: faces[j] }}
            >
              <Art book={book} i={n - 1} />
            </button>
          ))}
          {!t && <div className="slit" />}
        </div>
      </div>
      <div className="foldDesk">
        <div className="row">
          <button
            aria-label={moving ? "Pause folding" : "Play folding"}
            onClick={() => {
              if (t === 100) set(0);
              auto(!moving);
            }}
          >
            {moving ? <Pause /> : <Play />}
          </button>
          <input
            type="range"
            step="1"
            aria-label="Fold the sheet"
            min={0}
            max={100}
            value={Math.round(t)}
            onChange={(e) => {
              auto(false);
              set(+e.target.value);
            }}
          />
          <output className="mono">{Math.round(t)}%</output>
        </div>
        <div className="foldSteps">
          {["Flat sheet", "Fold", "Pinch", "Booklet"].map((s, i) => (
            <button
              key={s}
              aria-pressed={Math.abs(t - [0, 35, 70, 100][i]) < 0.1}
              onClick={() => {
                auto(false);
                set([0, 35, 70, 100][i]);
              }}
            >
              {s}
            </button>
          ))}
        </div>
        <p aria-live="polite">
          {t === 0
            ? "Tap any page to read it upright."
            : t < 35
              ? "Cut between the two marks on the middle crease."
              : t < 70
                ? "Fold lengthwise, printed sides out. Push the ends together."
                : t < 100
                  ? "Open the slit into a cross. Wrap the four leaves together."
                  : "Your pocket book is ready. Tap the cover to open."}
        </p>
      </div>
    </>
  );
}
