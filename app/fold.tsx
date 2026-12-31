"use client";
import { useState, useEffect, useRef } from "react";
import { type Book, sheet } from "@/lib/book";
import { Art } from "./ui";
import { Play, Pause, Scissors } from "lucide-react";
import { foldFaces } from "@/lib/fold";

export function Fold({
  book,
  choose,
}: {
  book: Book;
  choose: (i: number) => void;
}) {
  const [step, guide] = useState(-1);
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
          {!t &&
            step === 1 &&
            [25, 50, 75].map((x) => (
              <i
                key={x}
                style={{
                  position: "absolute",
                  pointerEvents: "none",
                  top: 0,
                  height: "100%",
                  left: x + "%",
                  borderLeft: "3px dashed #b7321d",
                }}
              />
            ))}
          {!t && step !== 1 && (
            <div className="slit">
              <Scissors
                aria-label="Cut starts here"
                style={{
                  position: "absolute",
                  left: 0,
                  top: -15,
                  width: 30,
                  height: 30,
                  background: "white",
                  borderRadius: 18,
                  color: "#b8321a",
                }}
              />
            </div>
          )}
        </div>
      </div>
      <div className="foldDesk">
        <div className="foldSteps">
          {["1 Length", "2 Quarters", "3 Cut", "4 Close"].map((title, i) => (
            <button
              key={i}
              aria-pressed={step === i}
              onClick={() => {
                guide(i);
                auto(i === 3);
                set(i === 0 ? 35 : 0);
              }}
            >
              {title}
            </button>
          ))}
        </div>
        {step !== -1 && (
          <p role="status">
            {
              [
                "Fold the long edges together, press the crease, then open flat.",
                "Bring the short edges together. Fold each short edge back to the middle. Reopen.",
                "Cut on the dashed line between the two middle ticks only. Leave the outside columns intact.",
                "Fold lengthwise, print outside. Pinch the ends into a cross. Wrap the leaves around to the cover.",
              ][step]
            }
          </p>
        )}
        <div className="row">
          <button
            aria-label={moving ? "Pause folding" : "Play folding"}
            onClick={() => {
              guide(-1);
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
              guide(-1);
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
                guide(-1);
                set([0, 35, 70, 100][i]);
              }}
            >
              {s}
            </button>
          ))}
        </div>
        <p hidden={step !== -1} aria-live="polite">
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
