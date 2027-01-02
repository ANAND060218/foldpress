"use client";
import { memo, useState, useEffect, useRef } from "react";
import { type Book, sheet } from "@/lib/book";
import { Art } from "./ui";
import {
  Play,
  Pause,
  Scissors,
  RotateCcw,
  BookOpen,
  ArrowRight,
} from "lucide-react";
import { foldFaces, foldSize } from "@/lib/fold";

const PaperArt = memo(Art);
const stops = [0, 35, 70, 100];

export function Fold({
  book,
  choose,
  openBook,
}: {
  book: Book;
  choose: (i: number) => void;
  openBook: () => void;
}) {
  const [step, guide] = useState(-1);
  const [t, set] = useState(0),
    [moving, auto] = useState(false);
  const [size, resize] = useState(() => foldSize(0, 0)),
    el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) =>
      resize(foldSize(e.contentRect.width, e.contentRect.height)),
    );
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
  const { faces, view, pose, coverWidth, coverOnly } = foldFaces(
    t,
    size.pageWidth,
    size.coverWidth,
  );
  const ready = t >= 100;
  const percent = Math.floor(t);
  const active = t < 35 ? 0 : t < 70 ? 1 : ready ? 3 : 2;
  return (
    <>
      <div ref={el} className="foldField">
        {coverOnly ? (
          <button
            className="foldedBook"
            disabled={!ready}
            aria-label={"Open " + book.title}
            onClick={openBook}
            style={{ width: coverWidth, transform: pose }}
          >
            <PaperArt book={book} i={0} />
          </button>
        ) : (
          <div
            className="sheet crease"
            style={{ width: size.pageWidth * 4, transform: view }}
          >
            {sheet.map((n, j) => (
              <button
                key={n}
                title={"Page " + n}
                aria-label={"Read page " + n}
                disabled={t > 0}
                onClick={() => choose(n - 1)}
                style={{ transform: faces[j] }}
              >
                <PaperArt book={book} i={n - 1} />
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
        )}
      </div>
      <div className="foldDesk">
        <div className="row">
          <button
            aria-label={
              moving
                ? "Pause folding"
                : ready
                  ? "Replay folding"
                  : "Play folding"
            }
            onClick={() => {
              guide(-1);
              if (t === 100) set(0);
              auto(!moving);
            }}
          >
            {moving ? <Pause /> : ready ? <RotateCcw /> : <Play />}
          </button>
          <input
            type="range"
            step="1"
            aria-label="Fold the sheet"
            min={0}
            max={100}
            value={percent}
            onChange={(e) => {
              auto(false);
              guide(-1);
              set(+e.target.value);
            }}
          />
          <output className="mono">{percent}%</output>
        </div>
        <div className="foldSteps" role="group" aria-label="Folding stages">
          {["Flat sheet", "Fold", "Pinch", "Booklet"].map((s, i) => (
            <button
              key={s}
              aria-pressed={active === i}
              onClick={() => {
                auto(false);
                guide(-1);
                set(stops[i]);
              }}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="foldHelp">
          {ready ? (
            <div className="foldComplete">
              <strong role="status">Your booklet is ready</strong>
              <button className="openBook" onClick={openBook}>
                <BookOpen /> Open book <ArrowRight />
              </button>
            </div>
          ) : (
            <>
              <div
                className="foldSteps guideSteps"
                role="group"
                aria-label="Paper folding instructions"
              >
                {["1 Length", "2 Quarters", "3 Cut", "4 Close"].map(
                  (title, i) => (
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
                  ),
                )}
              </div>
              {step !== -1 && (
                <p role="status">
                  {
                    [
                      "Fold the long edges together, press the crease, then open flat.",
                      "Bring the short edges together. Fold each short edge back to the middle. Reopen.",
                      "Cut on the dashed line between the two middle ticks only. Leave the outside columns intact.",
                      "Fold with the art outside. Pinch into a cross, then wrap the pages around the spine.",
                    ][step]
                  }
                </p>
              )}
              <p hidden={step !== -1} aria-live="polite">
                {t === 0
                  ? "Tap any page to read it upright."
                  : t < 35
                    ? "Cut between the two marks on the middle crease."
                    : t < 70
                      ? "Fold lengthwise, printed sides out. Push the ends together."
                      : "Open the slit into a cross. Wrap the four leaves together."}
              </p>
            </>
          )}
        </div>
      </div>
    </>
  );
}
