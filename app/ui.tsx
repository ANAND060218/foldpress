"use client";
import React, { useEffect, useRef, useState } from "react";
import { X, Download, Link2, ChevronRight } from "lucide-react";
import { Living } from "./living";
import { coverage, type Finish } from "@/lib/ink";
import { samples, accessible, sheet, type Book, type Paper } from "@/lib/book";
import { pageSVG, issues } from "@/lib/art";
export const err = (e: unknown) =>
  e instanceof Error ? e.message : "Could not complete that action.";
export function Brand() {
  return (
    <a className="brand" href="#">
      <img src="/icon.svg" alt="" />
      FoldPress
    </a>
  );
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = r.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={r}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === r.current) close();
      }}
    >
      <div className="dialogBody">
        <div className="row spread">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close} className="bare">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Art({ book, i = 0 }: { book: Book; i?: number }) {
  return (
    <div
      className="art"
      role="img"
      aria-label={
        book.title + " page " + (i + 1) + " · " + accessible(book.pages[i])
      }
      dangerouslySetInnerHTML={{ __html: pageSVG(book, i) }}
    />
  );
}
export function Sheet({
  book,
  choose,
}: {
  book: Book;
  choose?: (i: number) => void;
}) {
  return (
    <div className="sheet">
      {sheet.map((n) => (
        <button
          key={n}
          title={"Page " + n}
          onClick={() => choose?.(n - 1)}
          disabled={!choose}
        >
          <Art book={book} i={n - 1} />
        </button>
      ))}
    </div>
  );
}
export function PrintDialog({
  book,
  restricted,
  close,
}: {
  book: Book;
  restricted?: boolean;
  close: () => void;
}) {
  const [paper, set] = useState<Paper | "Reading" | "Story" | "Webtoon">("A4"),
    [finish, m] = useState<Finish>("color"),
    [proof, setProof] = useState<{ src: string; dense: number }[]>([]),
    [marks, g] = useState(true),
    [loading, wait] = useState(false),
    [problem, fail] = useState("");
  const warnings = issues(book),
    [qr, link] = useState(false);
  const released =
    location.hash === "#edition/" + book.id ||
    (location.hash === "#read/" + book.id &&
      samples.some((b) => b.id === book.id));
  const publicURL =
    location.origin +
    location.pathname +
    location.hash.split("/").slice(0, 2).join("/");
  useEffect(() => {
    let alive = true;
    setProof([]);
    fail("");
    (async () => {
      const { raster } = await import("@/lib/export");
      const previews = [];
      for (let i = 0; i < 8; i++) {
        if (!alive) return;
        const c = await raster(book, i, 1, finish);
        const d = c
          .getContext("2d")!
          .getImageData(0, 0, c.width, c.height).data;
        previews.push({ src: c.toDataURL("image/png"), dense: coverage(d) });
      }
      if (alive) setProof(previews);
    })().catch(() => {
      if (alive) fail("Could not check ink coverage. Try a smaller image.");
    });
    return () => {
      alive = false;
    };
  }, [book, finish]);
  const heavy = proof
    .map((v, i) => (v.dense >= 30 ? i + 1 : 0))
    .filter(Boolean);

  return (
    <Dialog close={close} title="Print & export">
      {!restricted && <Living book={book} link={released ? publicURL : ""} />}
      {proof.length === 8 ? (
        paper === "Story" ? (
          <img
            style={{ width: 130, margin: "auto", display: "block" }}
            alt="Cover proof"
            src={proof[0].src}
          />
        ) : (
          <div className="sheet">
            {sheet.map((n) => (
              <button disabled key={n}>
                <img
                  style={{ display: "block", width: "100%" }}
                  alt={"Page " + n}
                  src={proof[n - 1].src}
                />
              </button>
            ))}
          </div>
        )
      ) : (
        <p role="status">Preparing print proof…</p>
      )}
      <label>
        Format
        <select
          name="format"
          aria-label="Format"
          value={paper}
          onChange={(e) => set(e.target.value as typeof paper)}
        >
          <option value="A4">A4 · folded booklet</option>
          <option value="Letter">US Letter · folded booklet</option>
          <option value="Reading">Reader PDF · 8 upright pages</option>
          <option value="Story">Social cover · 9:16 PNG</option>
          <option value="Webtoon">Webtoon strip · vertical PNG</option>
        </select>
      </label>
      {paper !== "Reading" && paper !== "Story" && paper !== "Webtoon" && (
        <>
          <label className="tick">
            <input
              checked={marks}
              onChange={(e) => g(e.target.checked)}
              type="checkbox"
            />
            Fold guides and central cut marks
          </label>
          <details>
            <summary>How to fold your zine</summary>
            <p>
              Print single-sided at actual size. Crease four columns and two
              rows. Cut only the middle two columns along the horizontal crease.
              Fold lengthwise with ink outside. Push both ends together into a
              cross and wrap to the front cover.
            </p>
          </details>
        </>
      )}
      <label>
        Ink style
        <select
          name="ink"
          value={finish}
          onChange={(e) => m(e.target.value as Finish)}
        >
          <option value="color">Original colour</option>
          <option value="mono">Black and white</option>
          <option value="riso">Risograph · navy &amp; coral</option>
        </select>
      </label>
      {paper === "Story" || paper === "Webtoon" ? (
        <p className="muted">
          {released
            ? "A reader QR will appear below the " +
              (paper === "Webtoon" ? "strip." : "cover.")
            : "Draft image only. Open a published edition to include its reader QR."}
        </p>
      ) : (
        <>
          {proof.length === 8 && (
            <details className="inkNote">
              <summary>
                {heavy.length
                  ? "Heavy ink on pages " + heavy.join(", ")
                  : "Ink check · no large dark fills"}
              </summary>
              <div className="inkChart">
                {proof.map((v, j) => (
                  <div key={j}>
                    <b>{j + 1}</b>
                    <span
                      style={{
                        width: v.dense + "%",
                        background: v.dense >= 30 ? "#ce4027" : "#356c68",
                      }}
                    />
                    {v.dense}%
                  </div>
                ))}
              </div>
              <p>
                Estimated area of dark pixels per page, including photos and
                panels. Above 30%, try lighter fills or thicker stock to reduce
                show-through. Test one sheet first.
              </p>
            </details>
          )}
        </>
      )}
      {released && paper !== "Story" && paper !== "Webtoon" && (
        <label className="tick">
          <input
            type="checkbox"
            checked={qr}
            onChange={(e) => link(e.target.checked)}
          />
          Add the edition QR over the bottom right of page 8
        </label>
      )}
      {warnings.length > 0 && (
        <details>
          <summary>Check before printing ({warnings.length})</summary>
          {warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
        </details>
      )}
      {problem && <p role="alert">{problem}</p>}
      <button
        className="primary wide"
        disabled={loading}
        onClick={async () => {
          wait(true);
          try {
            if (paper === "Webtoon") {
              const { webtoon } = await import("@/lib/export");
              await webtoon(book, finish, released ? publicURL : "");
            } else {
              const { exportBook } = await import("@/lib/export");
              await exportBook(
                book,
                paper,
                finish,
                marks,
                (qr || paper === "Story") && released ? publicURL : "",
              );
            }
          } catch (e) {
            fail(err(e));
          } finally {
            wait(false);
          }
        }}
      >
        <Download />
        {loading
          ? "Preparing…"
          : "Download " +
            (paper === "Story" || paper === "Webtoon" ? "PNG" : "PDF")}
      </button>
      {released && (
        <button
          className="wide"
          disabled={loading}
          onClick={async () => {
            wait(true);
            try {
              const { poster } = await import("@/lib/export");
              const { download } = await import("@/lib/storage");
              download(
                await poster(book, publicURL),
                book.title + "-flyer.pdf",
              );
            } catch (e) {
              fail(err(e));
            } finally {
              wait(false);
            }
          }}
        >
          Printable QR poster flyer
        </button>
      )}
      {!restricted && (
        <button
          className="wide"
          disabled={loading}
          onClick={async () => {
            wait(true);
            fail("");
            try {
              await (
                await import("@/lib/export")
              ).pack(
                book,
                finish,
                marks,
                released ? publicURL : "",
                paper === "Letter" ? "Letter" : "A4",
              );
            } catch (e) {
              fail(err(e));
            } finally {
              wait(false);
            }
          }}
        >
          <Download />
          {loading
            ? "Exporting all formats…"
            : "Export all formats · 6 files in ZIP"}
        </button>
      )}
    </Dialog>
  );
}
export function LinkDialog({
  close,
  url,
  invite = false,
}: {
  close: () => void;
  url: string;
  invite?: boolean;
}) {
  const [src, set] = useState(""),
    [label, rename] = useState("Copy link");
  useEffect(() => {
    import("qrcode")
      .then((q) => q.toDataURL(url, { width: 210, margin: 4 }))
      .then(set)
      .catch(() => set(""));
  }, [url]);
  return (
    <Dialog
      title={invite ? "Invite collaborators" : "Share this zine"}
      close={close}
    >
      <p>
        {invite
          ? "Anyone with this link can sign in, read all drafts and room messages, claim pages and participate. Share privately."
          : "Anyone with this link can read this edition."}
      </p>
      {!invite && src && (
        <img
          alt="Reader QR code"
          src={src}
          style={{ display: "block", margin: "auto" }}
        />
      )}
      <input
        readOnly
        aria-label="Share URL"
        value={url}
        onFocus={(e) => e.target.select()}
      />
      <button
        className="primary wide"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            rename("Copied!");
          } catch {
            rename("Select the link above and copy");
          }
        }}
      >
        <Link2 />
        {label}
      </button>
    </Dialog>
  );
}
