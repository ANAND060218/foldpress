"use client";

import React, { useEffect, useRef, useState, useMemo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Images,
  Play,
  Square,
  FileDown,
  BookOpen,
} from "lucide-react";
import {
  storyboard,
  photoBook,
  decodePhoto,
  develop,
  finishes,
  type Frame,
  type Look,
} from "../lib/photoComic";
import { issues, pageSVG } from "../lib/art";
import type { Book } from "../lib/book";
import { exportAnimatic, videoType } from "../lib/animatic";

const hints = [
  "Where did it begin?",
  "What did you notice?",
  "Zoom in on one detail.",
  "What changed?",
  "What surprised you?",
  "How did you react?",
  "What stayed with you?",
  "Leave us with one last thought.",
];
type Props = {
  start: (book: Book) => void | Promise<void>;
  standalone?: boolean;
  example?: File[];
};
type Roll = {
  photos: HTMLCanvasElement[];
  frames: Frame[];
  images: string[];
  look: Look;
};
const defaults = [
  "I made a coffee for one.",
  "It was still too hot.",
  "I blew across the rim.",
  "And heard a second breath.",
  "Someone had followed me.",
  "She waited for an invitation.",
  "So I moved my cup.",
  "Now this is her chair.",
];
export function PhotoComic({ start, standalone, example }: Props) {
  const [roll, setRoll] = useState<Roll>(),
    [i, select] = useState(0),
    [play, run] = useState(false),
    [time, pace] = useState(2),
    [title, name] = useState(""),
    [author, credit] = useState(""),
    [busy, busyWith] = useState(""),
    [error, warn] = useState("");
  const chooser = useRef<HTMLInputElement>(null);
  const recording = useRef<AbortController | null>(null);
  useEffect(() => () => recording.current?.abort(), []);
  const book = useMemo(
    () =>
      roll ? photoBook(title, author, roll.frames, roll.images) : undefined,
    [roll, title, author],
  );
  const problems = book ? issues(book) : [];
  const frame = roll?.frames[i];
  const missing = roll?.frames.filter((f) => !f.alt.trim()).length;
  const demoStarted = useRef(false);
  useEffect(() => {
    if (example && !demoStarted.current) {
      demoStarted.current = true;
      void load(example, true);
    }
  }, [example]);
  useEffect(() => {
    if (!play) return;
    const timer = setTimeout(() => {
      if (i === 7) run(false);
      else select(i + 1);
    }, time * 1000);
    return () => clearTimeout(timer);
  }, [i, play, time]);
  async function task(label: string, fn: () => Promise<void>) {
    run(false);
    warn("");
    busyWith(label);
    try {
      await fn();
    } catch (e) {
      warn(
        e instanceof Error
          ? e.message
          : "Could not open the photos. Try another file.",
      );
    } finally {
      busyWith("");
    }
  }
  async function load(files: File[], demo = false) {
    if (!files.length) return;
    await task("Preparing eight frames…", async () => {
      const frames = storyboard(files.length);
      const photos: HTMLCanvasElement[] = [];
      for (const file of files) photos.push(await decodePhoto(file));
      if (demo) {
        frames.forEach((f, j) => {
          f.caption = defaults[j];
          f.alt =
            j < 4
              ? "Coffee in a white cup on a wooden table."
              : "A tabby cat looks toward the camera.";
        });
      }
      const look = roll?.look ?? "Comic";
      const images = frames.map((f) => develop(photos[f.photo], f, look));
      select(0);
      name(demo ? "Table for two" : "");
      credit("");
      setRoll({ photos, frames, images, look });
    });
  }
  function change(values: Partial<Frame>) {
    if (!roll || !frame) return;
    run(false);
    const frames = roll.frames.slice(),
      images = roll.images.slice();
    const f = (frames[i] = { ...frame, ...values });
    try {
      if (["zoom", "x", "y"].some((key) => key in values))
        images[i] = develop(roll.photos[f.photo], f, roll.look);
      setRoll({ ...roll, frames, images });
      warn("");
    } catch {
      warn("This crop is too detailed. Try another framing.");
    }
  }
  function move(dir: number) {
    if (!roll) return;
    run(false);
    const frames = roll.frames.slice(),
      images = roll.images.slice();
    const k = i + dir;
    [frames[i], frames[k]] = [frames[k], frames[i]];
    [images[i], images[k]] = [images[k], images[i]];
    setRoll({ ...roll, frames, images });
    select(k);
  }
  function choose() {
    if (
      roll &&
      !window.confirm(
        "Replace this storyboard and its captions with a new selection?",
      )
    )
      return;
    chooser.current?.click();
  }
  return (
    <div className="fp-comic" aria-busy={!!busy}>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        multiple
        ref={chooser}
        aria-label="Photo files"
        onChange={(e) => {
          const files = Array.from(e.currentTarget.files ?? []);
          e.currentTarget.value = "";
          void load(files);
        }}
      />
      {error && (
        <p className="fc-error" role="alert">
          {error}
        </p>
      )}
      {busy && (
        <p className="fc-state" role="status">
          {busy}
          {recording.current && (
            <button onClick={() => recording.current?.abort()}>Cancel</button>
          )}
        </p>
      )}
      {!roll || !book || !frame ? (
        <div className="fc-pick">
          <div className="fc-prints" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <h3>One moment, eight frames</h3>
          <p>
            Pick up to eight photos together. With fewer photos, the same shot
            returns in close-up. Adjust the framing, add captions and play the
            sequence.
          </p>
          <button className="primary" disabled={!!busy} onClick={choose}>
            <Images /> Choose photos
          </button>
          <small>
            JPEG, PNG or WebP · Up to 12 MB each
            <br />
            Processed in your browser. The editor saves a local draft.
          </small>
        </div>
      ) : (
        <>
          <fieldset className="fc-main" disabled={!!busy}>
            <section className="fc-stage" aria-label="Storyboard preview">
              <div
                className="fc-picture"
                role="img"
                aria-label={frame.alt || "Frame " + (i + 1)}
                dangerouslySetInnerHTML={{ __html: pageSVG(book, i) }}
              />
              <div className="fc-controls">
                <button
                  onClick={() => {
                    if (!play) select(0);
                    run(!play);
                  }}
                >
                  {play ? (
                    <>
                      <Square /> Stop
                    </>
                  ) : (
                    <>
                      <Play /> Play
                    </>
                  )}
                </button>
                <select
                  aria-label="Seconds per frame"
                  value={time}
                  onChange={(e) => pace(Number(e.target.value))}
                >
                  {[1, 2, 3, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}s / frame
                    </option>
                  ))}
                </select>
                <b>{i + 1} / 8</b>
              </div>
              <div className="fc-strip">
                {roll.images.map((url, j) => (
                  <button
                    aria-label={"Frame " + (j + 1)}
                    key={j}
                    aria-pressed={i === j}
                    onClick={() => {
                      run(false);
                      select(j);
                    }}
                  >
                    <img src={url} alt="" />
                    <span>{j + 1}</span>
                  </button>
                ))}
              </div>
            </section>
            <section className="fc-info">
              <div className="fc-top">
                <strong>
                  {roll.photos.length}{" "}
                  {roll.photos.length === 1 ? "photo" : "photos"} · 8 pages
                </strong>
                <button onClick={choose}>
                  <Images /> New photos
                </button>
              </div>
              <div className="fc-names">
                <label>
                  Book title
                  <input
                    value={title}
                    onChange={(e) => name(e.target.value)}
                    placeholder="My photo story"
                    maxLength={27}
                  />
                </label>
                <label>
                  Credit
                  <input
                    value={author}
                    onChange={(e) => credit(e.target.value)}
                    placeholder="Optional"
                    maxLength={32}
                  />
                </label>
              </div>
              <strong>Print style</strong>
              <div className="fc-styles">
                {finishes.map((look) => (
                  <button
                    key={look}
                    aria-pressed={look === roll.look}
                    onClick={() =>
                      task("Printing the frames…", async () => {
                        await new Promise((r) => setTimeout(r, 15));
                        setRoll({
                          ...roll,
                          look,
                          images: roll.frames.map((f) =>
                            develop(roll.photos[f.photo], f, look),
                          ),
                        });
                      })
                    }
                  >
                    {look}
                  </button>
                ))}
              </div>
              <div className="fc-top">
                <strong>
                  Frame {i + 1} · Photo {frame.photo + 1}
                </strong>
                <div>
                  <button
                    aria-label="Move frame earlier"
                    disabled={!i}
                    onClick={() => move(-1)}
                  >
                    <ArrowLeft />
                  </button>
                  <button
                    aria-label="Move frame later"
                    disabled={i === 7}
                    onClick={() => move(1)}
                  >
                    <ArrowRight />
                  </button>
                </div>
              </div>
              <label>
                Caption
                <input
                  maxLength={86}
                  value={frame.caption}
                  placeholder={hints[i]}
                  onFocus={() => run(false)}
                  onChange={(e) => change({ caption: e.target.value })}
                />
              </label>
              <label>
                Image description
                <input
                  value={frame.alt}
                  maxLength={320}
                  placeholder="Describe this frame for screen readers"
                  onFocus={() => run(false)}
                  onChange={(e) => change({ alt: e.target.value })}
                />
              </label>
              <div className="fc-ranges">
                {(["zoom", "x", "y"] as const).map((key, k) => (
                  <label key={key}>
                    {["Zoom", "Left / right", "Up / down"][k]}
                    <input
                      type="range"
                      min={k ? 0 : 100}
                      max={k ? 100 : 260}
                      value={frame[key]}
                      onChange={(e) =>
                        change({ [key]: Number(e.target.value) })
                      }
                    />
                  </label>
                ))}
              </div>
              <small>
                {problems.find((p) => p.includes("exceeds")) ||
                  (missing
                    ? missing + " of 8 frames need image descriptions."
                    : "All eight frames have image descriptions.")}{" "}
                Only the finished crops are kept.{" "}
                {standalone
                  ? "Download before closing."
                  : "You can add speech bubbles and voice in the editor."}
              </small>
              <div className="fc-actions">
                <button
                  onClick={() =>
                    task("Preparing A4 sheet…", async () => {
                      await (
                        await import("../lib/export")
                      ).exportBook(book, "A4");
                    })
                  }
                >
                  <FileDown /> A4 PDF
                </button>
                {videoType() && (
                  <button
                    title="Save a silent vertical video with timed cuts"
                    onClick={() =>
                      task("Preparing video…", async () => {
                        const controller = new AbortController();
                        recording.current = controller;
                        try {
                          await exportAnimatic(
                            book,
                            time,
                            controller.signal,
                            (j) =>
                              busyWith(
                                "Recording " + j + " / 8 · Keep this tab open ",
                              ),
                          );
                        } finally {
                          recording.current = null;
                        }
                      })
                    }
                  >
                    Silent video
                  </button>
                )}
                <button
                  className="primary"
                  onClick={() =>
                    task("Saving your comic…", async () => {
                      await start(book);
                    })
                  }
                >
                  <BookOpen /> {standalone ? "Save project" : "Open in editor"}
                </button>
              </div>
            </section>
          </fieldset>
        </>
      )}
    </div>
  );
}
