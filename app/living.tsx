"use client";
import { useState, useRef, useEffect } from "react";
import { type Book } from "../lib/book";
import { codec, living } from "../lib/living";
import { download } from "../lib/storage";
export function Living({ book, link }: { book: Book; link: string }) {
  const [subs, set] = useState(() =>
    book.pages.map(
      (p,i) =>
        (i===0 && !p.layout ? book.title : p.text) ||
        p.layers
          .filter(
            (l) => !l.hidden && (l.kind === "bubble" || l.kind === "text"),
          )
          .map((l) => l.text)
          .join(" "),
    ),
  );
  const [audio, sound] = useState(true),
    [seconds, time] = useState(3),
    [slide, move] = useState(false),
    [progress, report] = useState(-1),
    [track, captions] = useState(""),
    [error, warn] = useState("");
  const ref = useRef<AbortController | null>(null);
  const voice =
    book.pages.some((p) => p.voice) ||
    (book.id === "home" && location.hash === "#read/home");
  useEffect(() => () => ref.current?.abort(), []);
  return (
    <details className="living">
      <summary>Living Comic · 9:16 video</summary>
      <p>
        Animated pages and subtitles.{" "}
        {link
          ? "Ends with your reader QR."
          : "Open a published edition to include its QR."}
      </p>
      <fieldset
        disabled={progress >= 0}
        style={{ border: 0, padding: 0, minWidth: 0 }}
      >
        <label>
          Seconds per page
          <select value={seconds} onChange={(e) => time(+e.target.value)}>
            {[1, 2, 3, 4, 6, 10].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Transition
          <select
            value={slide ? "Slide" : "Fade"}
            onChange={(e) => move(e.target.value === "Slide")}
          >
            <option>Fade</option>
            <option>Slide</option>
          </select>
        </label>
        {voice ? (
          <label className="tick">
            <input
              type="checkbox"
              checked={audio}
              onChange={(e) => sound(e.target.checked)}
            />
            Include narration and extend pages to fit
          </label>
        ) : (
          <p>Silent. Add page recordings in Voice to include narration.</p>
        )}
        <details>
          <summary>Review subtitles</summary>
          <p>These start from page text. Check them against the audio.</p>
          {subs.map((v, i) => (
            <label key={i}>
              Page {i + 1}
              <textarea
                value={v}
                maxLength={1000}
                onChange={(e) =>
                  set(subs.map((w, j) => (i === j ? e.target.value : w)))
                }
              />
            </label>
          ))}
        </details>
        {codec(audio && voice) ? (
          <button
            className="primary wide"
            onClick={async () => {
              const c = new AbortController();
              ref.current = c;
              report(0);
              captions("");
              warn("");
              try {
                captions(
                  await living(
                    book,
                    {
                      audio,
                      seconds,
                      subs,
                      transition: slide ? "slide" : "fade",
                      link,
                    },
                    c.signal,
                    report,
                  ),
                );
              } catch (e) {
                if (!c.signal.aborted)
                  warn(
                    e instanceof Error
                      ? e.message
                      : "Could not record. Try without audio.",
                  );
              } finally {
                report(-1);
              }
            }}
          >
            Export video
          </button>
        ) : (
          <p role="alert">
            Recording unavailable. Try Chrome, switch off narration or download
            a PDF.
          </p>
        )}
      </fieldset>
      {progress >= 0 && (
        <>
          <p role="status">
            Keep this tab visible · {Math.floor(100 * progress)}%
          </p>
          <progress max={1} value={progress} />
          <button onClick={() => ref.current?.abort()}>Cancel recording</button>
        </>
      )}
      {track && (
        <button
          onClick={() =>
            download(
              new Blob([track], { type: "text/vtt" }),
              "FoldPress-subtitles.vtt",
            )
          }
        >
          Download subtitles
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
