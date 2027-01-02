"use client";
import { useState, useEffect } from "react";
import { Dialog, err } from "./ui";
import { type Book } from "@/lib/book";
import { creditLinks } from "@/lib/cloud";
import { living } from "@/lib/living";
export function Credits({ book }: { book: Book }) {
  const [links, set] = useState<{ pos: number; handle: string }[]>([]);
  useEffect(() => {
    creditLinks(book.id)
      .then(set)
      .catch(() => {});
  }, [book.id]);
  return (
    <ol className="credits">
      {book.pages.map((p, i) => {
        const h = links.find((x) => x.pos === i)?.handle;
        return (
          <li key={i}>
            {h ? (
              <a href={"#profile/" + h}>
                {p.by || "Contributor"} · @{h}
              </a>
            ) : (
              p.by || "Contributor"
            )}
          </li>
        );
      })}
    </ol>
  );
}
export function Movie({ book, close }: { book: Book; close: () => void }) {
  const [progress, set] = useState(0),
    [src, url] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    const c = new AbortController();
    let file = "";
    living(
      book,
      {
        audio: true,
        mood: "Warm Piano",
        volume: 0.25,
        duck: true,
        seconds: 2.5,
        transition: "fade",
        subs: book.pages.map(
          (p) =>
            p.voiceover ||
            p.text ||
            p.layers
              .filter(
                (l) => !l.hidden && (l.kind === "bubble" || l.kind === "text"),
              )
              .map((l) => l.text)
              .join(" "),
        ),
        link: location.origin + "/#edition/" + book.id,
        preview: (blob) => {
          if (!c.signal.aborted) {
            file = URL.createObjectURL(blob);
            url(file);
          }
        },
      },
      c.signal,
      set,
    ).catch((e) => {
      if (!c.signal.aborted) fail(err(e));
    });
    return () => {
      c.abort();
      if (file) URL.revokeObjectURL(file);
    };
  }, [book]);
  return (
    <Dialog title="Watch video" close={close}>
      {src ? (
        <video
          controls
          playsInline
          autoPlay
          src={src}
          style={{
            display: "block",
            maxHeight: "62dvh",
            maxWidth: "100%",
            margin: "auto",
          }}
        />
      ) : error ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          <p>
            Creating the narrated short on this device. Keep this tab visible.
          </p>
          <progress max={1} value={progress} />
        </>
      )}
    </Dialog>
  );
}
