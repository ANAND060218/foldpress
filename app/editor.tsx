"use client";
import React, { useState, useEffect, useRef } from "react";
import {
  Pointer,
  ArrowLeft,
  PenTool,
  Pencil,
  Type,
  Shapes,
  Layers,
  ImagePlus,
  Undo2,
  Redo2,
  BookOpen,
  Printer,
  Users,
  Trash2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Copy,
  Mic,
  Square,
  MessagesSquare,
  LayoutTemplate,
  MessageCircle,
  ScanLine,
  Move,
  Check,
  Settings2,
  AudioLines,
  ZoomIn,
  ZoomOut,
  Sparkles,
} from "lucide-react";
import {
  W,
  H,
  layer,
  layouts,
  bookSchema,
  covers,
  anchors,
  motifs,
  stamps,
  styles,
  typefaces,
  themes,
  cloneBook,
  uuid,
  type Book,
  type Page,
  type Layer,
} from "@/lib/book";
import { pageSVG, connection, drawLayer, issues } from "@/lib/art";
import { go, importPhoto, download, setRoomLink } from "@/lib/storage";
import { createRoom, type User } from "@/lib/cloud";
import { Art, Dialog, PrintDialog, err } from "./ui";
import { templates, design, applyTemplate } from "@/lib/templates";
import { finishes, styleDataUrl } from "@/lib/photoComic";
import { LiveSurface, type LiveRoom } from "./liveSketch";
import { CastSave } from "./cast";
import { isActor } from "@/lib/studio";
import { Library, Look } from "./studio";
import "./studio.css";
import { LayerControls } from "./layerControls";
import { Cutout } from "./cutout";
import { Script } from "./script";
import { AiPanel } from "./aiPanel";
const tools = [
  ["Layout", LayoutTemplate],
  ["Draw", Pencil],
  ["Text", Type],
  ["Shapes", Shapes],
  ["Photo", ImagePlus],
  ["Layers", Layers],
  ["Voice", AudioLines],
  ["Ask AI", Sparkles],
  ["Settings", Settings2],
] as const;
export type EditorProps = {
  initial: Book;
  save: (b: Book) => Promise<void>;
  notify: (s: string) => void;
  user: User | null;
  login: () => void;
  remote?: {
    live?: LiveRoom;
    pos: number;
    back: () => void;
    chat: React.ReactNode;
    copy: (b: Book) => void;
  };
};
type XY = [number, number];
const pt = (x: number) => Math.round(x * 10) / 10;
export function Editor({
  initial,
  save,
  notify,
  user,
  login,
  remote,
}: EditorProps) {
  const [book, set] = useState(initial),
    [pos, page] = useState(remote?.pos ?? 0),
    [panel, tab] = useState(initial.relay ? "Draw" : "Layout"),
    [guide, guides] = useState(false),
    [selected, pick] = useState(""),
    [modal, pop] = useState(""),
    [busy, wait] = useState(false),
    [sync, state] = useState(remote ? "Up to date" : "Saved locally"),
    [zoom, scale] = useState(1);
  const [tool, brush] = useState(initial.relay ? "Thread" : "Ink"),
    [size, width] = useState(5),
    [color, hue] = useState("#152e35"),
    [draft, preview] = useState<Page>(),
    [inlineEdit, setInlineEdit] = useState(false);
  const prev = useRef<Book[]>([]),
    next = useRef<Book[]>([]),
    pending = useRef(Promise.resolve()),
    last = useRef(initial),
    saving = useRef<Book | undefined>(undefined);
  const p = book.pages[pos],
    s = p.layers.find((l) => l.id === selected);
  const drag = useRef<{
    id: string;
    start: XY;
    points: XY[];
    base: Page;
    active?: Page;
    mode?: "move" | "resize";
  }>(null);
  const [query, search] = useState(""),
    [pack, category] = useState("");
  const available = templates.filter(
    (t) =>
      (!pack || pack === t.family) &&
      [t.title, t.family, t.text]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  const [drawer, expand] = useState(false);
  const show = (name: string) => {
    tab(name);
    expand(true);
    preview(undefined);
  };
  const load = (j: number) => {
    if (remote) return;
    page(j);
    pick("");
    preview(undefined);
    scale(1);
    if (panel === "Settings") tab("Layout");
  };
  function change(b: Book) {
    if (remote && b.pages.some((v, i) => i !== pos && v !== book.pages[i]))
      return;
    if (b === book) return;
    prev.current = [...prev.current.slice(-49), book];
    next.current = [];
    set(b);
    preview(undefined);
  }
  const patch = (fields: Partial<Page>) => {
    const pages = book.pages.slice();
    pages[pos] = { ...p, ...fields };
    change({ ...book, pages });
  };
  const edit = (fields: Partial<Layer>) =>
    patch({
      layers: p.layers.map((l) =>
        l.id === selected ? { ...l, ...fields } : l,
      ),
    });
  function add(l: Layer, stay = false) {
    if (p.layers.length >= 200)
      return notify("Page has reached the 200 layer limit.");
    patch({ layers: [...p.layers, l] });
    pick(l.id);
    if (!stay) show("Layers");
  }
  function undo(redo = false) {
    const a = redo ? next : prev,
      b = redo ? prev : next;
    const value = a.current.pop();
    if (value) {
      b.current.push(book);
      set(value);
      pick("");
      preview(undefined);
    }
  }
  async function persist(b: Book) {
    if (!b.title.trim()) {
      notify("Add a book title in Settings.");
      throw Error("Title required");
    }
    if (last.current === b) return;
    saving.current = b;
    state("Saving…");
    const op = pending.current
      .catch(() => {})
      .then(async () => {
        if (last.current !== b) {
          await save(bookSchema.parse(b));
          last.current = b;
        }
      });
    pending.current = op;
    try {
      await op;
      if (saving.current === b) state(remote ? "Synced" : "Saved locally");
    } catch (e) {
      if (saving.current === b) {
        state("Retry save");
        notify(err(e));
      }
      throw e;
    }
  }
  useEffect(() => {
    if (!remote && last.current !== book) {
      if (book.title.trim()) void persist(book).catch(() => {});
      else state("Title required");
    }
    if (remote) state(last.current === book ? "Up to date" : "Unsaved changes");
    const leave = (e: BeforeUnloadEvent) => {
      if (book !== last.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [book]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        (e.target as HTMLElement)?.closest("input,select,textarea,dialog") ||
        modal
      )
        return;
      if (e.key === "Escape") {
        pick("");
        expand(false);
        preview(undefined);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo(e.shiftKey);
      }
      if (s && !s.locked && (e.key === "Delete" || e.key === "Backspace")) {
        e.preventDefault();
        remove();
      }
      if (s && !s.locked && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const d = e.shiftKey ? 10 : 1;
        edit({
          x:
            s.x + (e.key === "ArrowRight" ? d : e.key === "ArrowLeft" ? -d : 0),
          y: s.y + (e.key === "ArrowDown" ? d : e.key === "ArrowUp" ? -d : 0),
        });
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function remove() {
    patch({ layers: p.layers.filter((l) => l !== s) });
    pick("");
  }
  const pointer = (e: React.PointerEvent): XY => {
    const r = e.currentTarget.getBoundingClientRect();
    return [
      pt(((e.clientX - r.left) / r.width) * W),
      pt(((e.clientY - r.top) / r.height) * H),
    ];
  };
  function down(e: React.PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || draft) return;
    const isResize = !!(e.target as Element).closest("[data-resize]");
    if (isResize && s && !s.locked) {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = {
        id: s.id,
        start: pointer(e),
        points: [],
        base: p,
        mode: "resize",
      };
      return;
    }
    const point = pointer(e),
      id =
        (e.target as Element)
          .closest("[data-layer]")
          ?.getAttribute("data-layer") || "";
    const hit = p.layers.find((l) => l.id === id);
    if (panel === "Draw" && tool === "Eraser") {
      if (hit?.kind === "pen" && !hit.locked)
        patch({ layers: p.layers.filter((l) => l !== hit) });
      return;
    }
    if (panel !== "Draw") {
      pick(id);
      setInlineEdit(false);
      if (!hit || hit.locked) return;
      tab("Layers");
    } else if (p.layers.length >= 200) return notify("Delete a layer first.");
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id, start: point, points: [point], base: p, mode: "move" };
  }
  function move(e: React.PointerEvent) {
    const a = drag.current;
    if (!a || !e.isPrimary) return;
    const [x, y] = pointer(e);
    let layers = a.base.layers;
    if (panel === "Draw") {
      if (a.points.length < 2600) a.points.push([x, y]);
      if (tool === "Thread" && book.connected) {
        const thread = a.points.map(
          ([x, y]) =>
            [
              Math.max(0, Math.min(420, x)),
              Math.max(0, Math.min(594, y)),
            ] as XY,
        );
        a.active = { ...p, thread };
        const path = e.currentTarget.querySelector("[data-thread]");
        if (path)
          path.innerHTML = connection(
            {
              ...book,
              pages: book.pages.map((page, j) =>
                j === pos ? a.active! : page,
              ),
            },
            pos,
          );
        return;
      }
      const d = "M" + a.points.map((v) => v.join(" ")).join("L");
      const z =
        tool === "Marker" ? size * 2 : tool === "Pencil" ? size * 0.55 : size;
      layers = [
        ...layers,
        layer("pen", {
          x: 0,
          y: 0,
          w: 420,
          h: 594,
          color,
          size: Math.max(1, z),
          alpha: tool === "Marker" ? 0.38 : tool === "Pencil" ? 0.64 : 1,
          path: d,
        }),
      ];
    } else if (a.mode === "resize") {
      const dx = x - a.start[0],
        dy = y - a.start[1];
      layers = layers.map((l) =>
        l.id === a.id
          ? {
              ...l,
              w: pt(Math.max(28, Math.min(420, l.w + dx))),
              h: pt(Math.max(24, Math.min(594, l.h + dy))),
            }
          : l,
      );
    } else
      layers = layers.map((l) =>
        l.id === a.id
          ? { ...l, x: pt(l.x + x - a.start[0]), y: pt(l.y + y - a.start[1]) }
          : l,
      );
    a.active = { ...a.base, layers };
    const host = e.currentTarget.querySelector("[data-live]")!;
    host.innerHTML = layers.map(drawLayer).join("");
  }
  function up(e: React.PointerEvent) {
    const a = drag.current;
    if (!a || !e.isPrimary) return;
    if (!a.active && panel === "Draw") move(e);
    drag.current = null;
    if (a.active) patch(a.active);
  }
  async function leave(read = false) {
    try {
      if (remote) {
        if (
          book !== last.current &&
          !confirm("Leave without saving this page?")
        )
          return;
        remote.back();
        return;
      }
      await persist(book);
      go(read ? "read/" + book.id : "desk");
    } catch {}
  }
  async function share() {
    if (!user) {
      login();
      return;
    }
    if (!book.title.trim()) {
      notify("Add a book title in Settings.");
      return;
    }
    wait(true);
    try {
      await persist(book);
      const roomId = await createRoom(book);
      setRoomLink(book.id, roomId);
      go("room/" + roomId);
    } catch (e) {
      notify(err(e));
    } finally {
      wait(false);
    }
  }
  const active = draft || p,
    shown = {
      ...book,
      pages: book.pages.map((v, i) => (i === pos ? active : v)),
    };
  const base = pageSVG(shown, pos, guide, true).replace("</svg>", "");
  const outline =
    s && !s.hidden && s.kind !== "pen" && !draft && panel === "Layers"
      ? '<rect pointer-events="none" fill="none" stroke="#166fc4" stroke-width="1.6" stroke-dasharray="5 3" x="' +
        s.x +
        '" y="' +
        s.y +
        '" width="' +
        s.w +
        '" height="' +
        s.h +
        '" transform="rotate(' +
        s.angle +
        " " +
        (s.x + s.w / 2) +
        " " +
        (s.y + s.h / 2) +
        ')"/>'
      : "";
  const svg =
    base +
    '<g data-live="">' +
    active.layers.map(drawLayer).join("") +
    "</g>" +
    (active.lineOnTop !== false
      ? '<g data-thread="" pointer-events="none">' +
        connection(shown, pos) +
        "</g>"
      : "") +
    (tool === "Thread" && panel === "Draw" && book.connected
      ? '<g pointer-events="none" fill="#006754" stroke="white" stroke-width="3">' +
        anchors(pos + 1)
          .map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="11"/>')
          .join("") +
        "</g>"
      : "") +
    outline +
    "</svg>";
  const warnings = issues(shown);
  const setting = (
    <>
      <label>
        Book title
        <input
          value={book.title}
          maxLength={64}
          onChange={(e) => change({ ...book, title: e.target.value })}
        />
      </label>
      <label>
        Author
        <input
          value={book.author}
          maxLength={36}
          onChange={(e) => change({ ...book, author: e.target.value })}
        />
      </label>
      <label>
        Cover artwork
        <select
          value={book.cover}
          onChange={(e) => change({ ...book, cover: +e.target.value })}
        >
          {covers.map((m, i) => (
            <option key={m} value={i}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label>Palette</label>
      <div className="palette">
        {themes.map((t, i) => (
          <button
            key={i}
            aria-label={covers[i]}
            aria-pressed={book.theme === i}
            style={{
              background:
                "linear-gradient(120deg," +
                t[0] +
                " 33%," +
                t[1] +
                " 33% 66%," +
                t[2] +
                " 66%)",
            }}
            onClick={() => change({ ...book, theme: i })}
          />
        ))}
      </div>
      <label className="tick">
        <input
          type="checkbox"
          checked={book.connected}
          onChange={(e) => change({ ...book, connected: e.target.checked })}
        />
        Connected line
      </label>
    </>
  );
  const caption = (
    <>
      <label>
        Page caption
        <textarea
          rows={4}
          maxLength={500}
          value={p.text}
          onChange={(e) => patch({ text: e.target.value })}
        />
      </label>
      <label>
        Type size · {p.size}
        <input
          type="range"
          min="12"
          max="50"
          value={p.size}
          onChange={(e) => patch({ size: +e.target.value })}
        />
      </label>
      <label>
        Typeface
        <select
          value={p.font}
          onChange={(e) => patch({ font: e.target.value as Page["font"] })}
        >
          {["serif", "sans-serif", "cursive", "monospace"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
    </>
  );
  return (
    <main className={"editor " + (drawer ? "drawer" : "")}>
      <header className="bar">
        <button
          className="bare"
          aria-label="Back to studio"
          onClick={() => leave()}
        >
          <ArrowLeft />
        </button>
        <strong>{book.title || "Untitled"}</strong>
        {!remote && book.relay === "pass" && (
          <button
            className="primary"
            onClick={async () => {
              try {
                await persist(book);
                if (pos === 7) go("read/" + book.id);
                else {
                  load(pos + 1);
                  show("Draw");
                  brush("Thread");
                  notify("Saved. Pass the device for page " + (pos + 2) + ".");
                }
              } catch {}
            }}
          >
            {pos === 7 ? "Reveal book" : "Finish & pass"}
          </button>
        )}
        <div className="row">
          <button
            aria-label="Undo"
            disabled={!prev.current.length}
            onClick={() => undo()}
          >
            <Undo2 />
          </button>
          <button
            aria-label="Redo"
            disabled={!next.current.length}
            onClick={() => undo(true)}
          >
            <Redo2 />
          </button>
        </div>
        <button
          className={"sync " + (remote ? "primary" : "bare")}
          onClick={async () => {
            try {
              await persist(book);
              if (remote) remote.back();
            } catch {}
          }}
        >
          {remote ? "Save page" : sync}
        </button>
        <div className="row actions">
          {remote ? (
            <>
              <button onClick={() => remote.copy(book)}>Keep copy</button>
              <button onClick={() => show("Room")}>
                <MessagesSquare />
                Room
              </button>
            </>
          ) : (
            <>
              <button aria-label="Preview" onClick={() => leave(true)}>
                <BookOpen />
                <span>Preview</span>
              </button>
              <button aria-label="Export" onClick={() => pop("print")}>
                <Printer />
              </button>
              <button
                className="primary"
                aria-label="Collaborate"
                onClick={() => pop("team")}
              >
                <Users />
                <span>Collaborate</span>
              </button>
            </>
          )}
        </div>
      </header>
      <div className="workbench">
        <nav className="tools">
          {tools.map(([name, Icon]) =>
            remote && name === "Settings" ? null : (
              <button
                key={name}
                onClick={() => show(name)}
                aria-pressed={panel === name}
              >
                <Icon />
                {name}
              </button>
            ),
          )}
        </nav>
        <div className="deskArea">
          <div className="row spread mini">
            <span>Page {pos + 1} / 8</span>
            <div className="row">
              <button
                aria-label="Zoom out"
                onClick={() => scale(Math.max(0.6, zoom - 0.2))}
              >
                <ZoomOut />
              </button>
              <button aria-label="Reset zoom" onClick={() => scale(1)}>
                {Math.round(zoom * 100)}%
              </button>
              <button
                aria-label="Zoom in"
                onClick={() => scale(Math.min(2, zoom + 0.2))}
              >
                <ZoomIn />
              </button>
              <button
                aria-label="Print guides"
                aria-pressed={guide}
                onClick={() => guides(!guide)}
              >
                <ScanLine />
              </button>
            </div>
          </div>
          <div className="viewport">
            <div
              className="sizer"
              style={{
                width: "min(" + zoom * 90 + "%, " + zoom * 41 + "vh)",
                minWidth: 210 * zoom,
              }}
            >
              <div
                className={"surface " + (panel === "Draw" ? "drawing" : "")}
                style={{ position: "relative" }}
                onPointerDown={down}
                onPointerMove={move}
                onDoubleClick={(e) => {
                  const id =
                    (e.target as Element)
                      .closest("[data-layer]")
                      ?.getAttribute("data-layer") || "";
                  const hit = p.layers.find((l) => l.id === id);
                  if (
                    hit &&
                    !hit.locked &&
                    ["text", "bubble"].includes(hit.kind)
                  ) {
                    pick(hit.id);
                    setInlineEdit(true);
                  }
                }}
                onPointerCancel={(e) => {
                  drag.current = null;
                  const g = e.currentTarget.querySelector("[data-live]");
                  if (g) g.innerHTML = p.layers.map(drawLayer).join("");
                }}
                onPointerUp={up}
              >
                <div dangerouslySetInnerHTML={{ __html: svg }} />
                {s && !s.hidden && !draft && (
                  <div
                    className="quickLayerBar"
                    role="toolbar"
                    aria-label="Selected item actions"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="quickLabel">
                      {s.kind === "pen"
                        ? "Drawing"
                        : s.kind[0].toUpperCase() + s.kind.slice(1)}
                    </span>
                    {!s.locked && ["text", "bubble"].includes(s.kind) && (
                      <button
                        type="button"
                        onClick={() => setInlineEdit(true)}
                      >
                        Edit text
                      </button>
                    )}
                    <button type="button" onClick={() => tab("Layers")}>
                      Options
                    </button>
                    {!s.locked && (
                      <>
                        <button
                          type="button"
                          aria-label="Duplicate"
                          onClick={() =>
                            patch({
                              layers: [
                                ...p.layers,
                                { ...s, id: uuid(), x: s.x + 16, y: s.y + 16 },
                              ],
                            })
                          }
                        >
                          <Copy />
                        </button>
                        <button
                          type="button"
                          className="danger"
                          aria-label="Delete selected item"
                          onClick={remove}
                        >
                          <Trash2 />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label="Deselect"
                      onClick={() => {
                        setInlineEdit(false);
                        pick("");
                      }}
                    >
                      Done
                    </button>
                  </div>
                )}
                {remote?.live && (
                  <LiveSurface room={remote.live} existing={p.layers} />
                )}
                {s && !s.locked && !s.hidden && s.kind !== "pen" && !draft && (
                  <div
                    className="layerBox"
                    style={{
                      left: `${(s.x / W) * 100}%`,
                      top: `${(s.y / H) * 100}%`,
                      width: `${(s.w / W) * 100}%`,
                      height: `${(s.h / H) * 100}%`,
                      pointerEvents: "none",
                    }}
                  >
                    <button
                      type="button"
                      data-resize="1"
                      className="resizeHandle"
                      aria-label="Drag to resize layer"
                      title="Drag to resize"
                      style={{ pointerEvents: "auto" }}
                    />
                  </div>
                )}
                {inlineEdit &&
                  s &&
                  !s.locked &&
                  ["text", "bubble"].includes(s.kind) && (
                    <textarea
                      autoFocus
                      className="inlineEditor"
                      aria-label="Edit text directly on page"
                      maxLength={400}
                      style={{
                        left: `${Math.max(1, (s.x / W) * 100)}%`,
                        top: `${Math.max(1, (s.y / H) * 100)}%`,
                        width: `${Math.max(24, Math.min(96, (s.w / W) * 100))}%`,
                        height: `${Math.max(10, (s.h / H) * 100)}%`,
                      }}
                      value={s.text}
                      onChange={(e) => edit({ text: e.target.value })}
                      onBlur={() => setInlineEdit(false)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setInlineEdit(false);
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          setInlineEdit(false);
                        }
                      }}
                    />
                  )}
              </div>
            </div>
          </div>
          {warnings.some(
            (v) =>
              v.startsWith("Page " + (pos + 1) + " ·") &&
              !v.includes("No content"),
          ) && (
            <span className="warning">
              {warnings.find((v) => v.startsWith("Page " + (pos + 1) + " ·"))}
            </span>
          )}
          {!remote && (
            <div className="strip">
              {book.pages.map((v, i) => (
                <button
                  key={i}
                  onClick={() => load(i)}
                  aria-pressed={i === pos}
                >
                  <Art book={book} i={i} />
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </div>
        <aside className="inspect">
          <div className="row spread sticky">
            <h2>{panel}</h2>
            <button className="mobile" onClick={() => expand(false)}>
              Done
            </button>
          </div>
          {panel === "Settings" && (
            <>
              {setting}
              <button
                className="wide"
                onClick={() =>
                  download(
                    new Blob([JSON.stringify(book)], {
                      type: "application/json",
                    }),
                    book.title + ".json",
                  )
                }
              >
                <Download />
                Download project
              </button>
            </>
          )}
          {panel === "Layout" && (
            <>
              <button
                className="primary wide"
                style={{ margin: "0 0 14px" }}
                onClick={() => pop("templates")}
              >
                Browse {templates.length} templates
              </button>
              <div className="layoutChoices">
                {layouts.map((l, j) => (
                  <button
                    aria-pressed={p.layout === j}
                    key={l}
                    onClick={() => patch({ layout: j })}
                  >
                    <Art
                      book={{
                        ...book,
                        pages: [
                          { ...p, layout: j, layers: [], text: j ? "Aa" : "" },
                        ],
                      }}
                    />
                    {l}
                  </button>
                ))}
              </div>
              {p.layout === 0 && !remote ? (
                <button className="wide" onClick={() => show("Settings")}>
                  Edit cover & title
                </button>
              ) : (
                <>
                  <label>
                    Illustration
                    <select
                      value={p.art}
                      onChange={(e) => patch({ art: +e.target.value })}
                    >
                      {motifs.map((m, i) => (
                        <option key={i} value={i}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="row spread">
                    Paper
                    <input
                      type="color"
                      value={p.paper || "#fff8e8"}
                      onChange={(e) => patch({ paper: e.target.value })}
                    />
                  </label>
                </>
              )}
              {book.connected && (
                <label>
                  Line bend
                  <input
                    type="range"
                    min="105"
                    max="430"
                    value={p.bend}
                    onChange={(e) => patch({ bend: +e.target.value })}
                  />
                </label>
              )}
              <label>
                Page credit
                <input
                  id="page-credit"
                  name="credit"
                  maxLength={32}
                  value={p.by}
                  onChange={(e) => patch({ by: e.target.value })}
                />
              </label>
              <label>
                Image description
                <textarea
                  id="page-description"
                  name="description"
                  value={p.alt}
                  maxLength={400}
                  onChange={(e) => patch({ alt: e.target.value })}
                />
              </label>
            </>
          )}
          {panel === "Text" && (
            <>
              <button className="wide" onClick={() => add(layer("text"))}>
                <Type />
                Add text box
              </button>
              <label>
                Bubble shapes ({styles.length})
                <div className="bubblePicker">
                  {styles.map((st) => {
                    const thumb = drawLayer(
                      layer("bubble", {
                        x: 10,
                        y: 8,
                        w: 80,
                        h: st === "circle" ? 64 : 44,
                        size: 11,
                        text: "",
                        style: st,
                        tailX: 22,
                        tailY: 62,
                      }),
                    );
                    return (
                      <button
                        key={st}
                        type="button"
                        className="bubbleTile"
                        title={"Add " + st + " bubble"}
                        onClick={() =>
                          add(
                            layer("bubble", {
                              style: st,
                              w:
                                st === "circle"
                                  ? 185
                                  : st === "heart"
                                    ? 230
                                    : 250,
                              h:
                                st === "circle"
                                  ? 150
                                  : st === "heart"
                                    ? 150
                                    : 108,
                            }),
                          )
                        }
                      >
                        <svg
                          viewBox="0 0 100 72"
                          dangerouslySetInnerHTML={{ __html: thumb }}
                        />
                        <span>{st[0].toUpperCase() + st.slice(1)}</span>
                      </button>
                    );
                  })}
                </div>
              </label>
              {p.layout > 0 ? (
                caption
              ) : (
                <p>To change the book title open Settings.</p>
              )}
            </>
          )}
          {panel === "Draw" && (
            <>
              <div className="row">
                {book.connected && (
                  <button
                    aria-pressed={tool === "Thread"}
                    onClick={() => brush("Thread")}
                  >
                    Thread
                  </button>
                )}
                {["Ink", "Pencil", "Marker", "Eraser"].map((m) => (
                  <button
                    key={m}
                    aria-pressed={tool === m}
                    onClick={() => brush(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
              {tool === "Thread" && book.connected && (
                <>
                  <p>
                    Draw between the green marks. Both ends snap to the
                    adjoining pages.
                  </p>
                  <label>
                    Page credit
                    <input
                      maxLength={32}
                      value={p.by}
                      onChange={(e) => patch({ by: e.target.value })}
                    />
                  </label>
                  <label>
                    Story line
                    <textarea
                      value={p.text}
                      maxLength={500}
                      onChange={(e) => patch({ text: e.target.value })}
                    />
                  </label>
                  <button onClick={() => patch({ thread: undefined })}>
                    Reset path
                  </button>
                </>
              )}
              <label>
                Thickness · {size}
                <input
                  type="range"
                  min="1"
                  max="28"
                  value={size}
                  onChange={(e) => width(+e.target.value)}
                />
              </label>
              <label className="row spread">
                Ink colour
                <input
                  type="color"
                  value={color}
                  onChange={(e) => hue(e.target.value)}
                />
              </label>
              <div className="palette">
                {themes[book.theme].map((v) => (
                  <button
                    aria-pressed={v === color}
                    key={v}
                    aria-label={v}
                    onClick={() => hue(v)}
                    style={{ background: v }}
                  />
                ))}
              </div>
              <p>
                {tool === "Eraser"
                  ? "Tap an unlocked stroke to erase it."
                  : "Draw directly on the paper. Each stroke becomes an editable layer."}
              </p>
            </>
          )}
          {panel === "Shapes" && (
            <div className="row">
              <Library remote={!!remote} add={add} notify={notify} />
              <strong style={{ width: "100%" }}>Shapes</strong>
              {(["rect", "oval", "arrow", "star"] as const).map((k) => (
                <button
                  key={k}
                  onClick={() =>
                    add(layer(k, { color, size: 5, w: 155, h: 144 }))
                  }
                >
                  {k === "rect" ? "Rectangle" : k}
                </button>
              ))}
              <strong style={{ width: "100%", marginTop: 18 }}>
                Stamps &amp; scenes
              </strong>
              {stamps.map((stamp) => (
                <button
                  key={stamp}
                  onClick={() =>
                    add(
                      layer("star", {
                        stamp,
                        color,
                        x: 90,
                        y: 115,
                        w: 240,
                        h: 220,
                      }),
                    )
                  }
                >
                  <svg
                    viewBox="0 0 100 100"
                    aria-hidden="true"
                    dangerouslySetInnerHTML={{
                      __html: drawLayer(
                        layer("star", { stamp, x: 0, y: 0, w: 100, h: 100 }),
                      ),
                    }}
                  />
                  {stamp}
                </button>
              ))}
            </div>
          )}
          {panel === "Photo" && (
            <>
              <label className="btn wide">
                <ImagePlus />
                Choose photo
                <input
                  hidden
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file)
                      try {
                        const slot = p.layers.find(
                          (l) => l.kind === "photo" && !l.src && !l.locked,
                        );
                        if (slot) {
                          const { src } = await importPhoto(file);
                          patch({
                            layers: p.layers.map((l) =>
                              l === slot ? { ...l, src } : l,
                            ),
                          });
                          pick(slot.id);
                        } else
                          add(
                            layer("photo", {
                              x: 42,
                              y: 63,
                              ...(await importPhoto(file)),
                            }),
                            true,
                          );
                      } catch (e) {
                        notify(err(e));
                      }
                  }}
                />
              </label>
              {book.connected && (
                <label className="tick">
                  <input
                    type="checkbox"
                    checked={p.lineOnTop !== false}
                    onChange={(e) => patch({ lineOnTop: e.target.checked })}
                  />
                  Keep connected line visible on top
                </label>
              )}
              <p>
                {p.layers.some((l) => l.kind === "photo" && !l.src)
                  ? "Fills the next empty frame. "
                  : ""}
                JPEG, PNG or WebP. Photos are resized in your browser.
              </p>
              <label>
                Image description (alt text)
                <textarea
                  id="photo-panel-description"
                  name="photoDescription"
                  rows={2}
                  maxLength={400}
                  placeholder="Describe this photo for screen readers and Read aloud…"
                  value={p.alt}
                  onChange={(e) => patch({ alt: e.target.value })}
                />
              </label>
              {s && s.kind === "photo" && s.src && (
                <>
                  <CastSave key={s.id} l={s} notify={notify} />
                  <button disabled={s.locked} onClick={() => pop("cutout")}>
                    Remove background
                  </button>
                  <small className="eyebrow">
                    Convert selected photo style
                  </small>
                  <div className="styleGrid">
                    {finishes.map((look) => (
                      <button
                        key={look}
                        disabled={busy || s.locked}
                        onClick={async () => {
                          wait(true);
                          try {
                            const nextSrc = await styleDataUrl(s.src!, look);
                            edit({ src: nextSrc });
                            notify(
                              `Applied "${look}" style to selected photo.`,
                            );
                          } catch (e) {
                            notify(err(e));
                          } finally {
                            wait(false);
                          }
                        }}
                      >
                        {look}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          {panel === "Layers" && (
            <>
              {s && (
                <>
                  <div className="row">
                    <strong>{s.role || s.asset || s.stamp || s.kind}</strong>
                    <button
                      title="Lock"
                      onClick={() => edit({ locked: !s.locked })}
                    >
                      {s.locked ? <Lock /> : <Unlock />}
                    </button>
                    <button
                      title="Visibility"
                      onClick={() => edit({ hidden: !s.hidden })}
                    >
                      {s.hidden ? <EyeOff /> : <Eye />}
                    </button>
                    <button
                      title="Duplicate"
                      onClick={() =>
                        add({ ...s, x: s.x + 8, y: s.y + 8, id: uuid() })
                      }
                    >
                      <Copy />
                    </button>
                    <button disabled={s.locked} title="Delete" onClick={remove}>
                      <Trash2 />
                    </button>
                  </div>
                  {!s.locked && (
                    <>
                      {["text", "bubble"].includes(s.kind) && (
                        <>
                          {s.kind === "bubble" && (
                            <label>
                              Bubble style
                              <select
                                value={s.style || "speech"}
                                onChange={(e) =>
                                  edit({
                                    style: e.target.value as Layer["style"],
                                  })
                                }
                              >
                                {styles.map((k) => (
                                  <option key={k}>{k}</option>
                                ))}
                              </select>
                            </label>
                          )}
                          <textarea
                            aria-label="Layer text"
                            rows={3}
                            maxLength={400}
                            value={s.text}
                            onChange={(e) => edit({ text: e.target.value })}
                          />
                          <label>
                            Typeface
                            <select
                              value={s.font}
                              onChange={(e) =>
                                edit({ font: e.target.value as Layer["font"] })
                              }
                            >
                              {typefaces.map((v) => (
                                <option key={v}>{v}</option>
                              ))}
                            </select>
                          </label>
                          <button
                            aria-pressed={s.bold}
                            onClick={() => edit({ bold: !s.bold })}
                          >
                            Bold
                          </button>
                        </>
                      )}
                      {s.kind === "photo" && s.src && (
                        <button onClick={() => pop("cutout")}>
                          Remove background
                        </button>
                      )}
                      {!isActor(s.asset || "") &&
                        !["text", "bubble"].includes(s.kind) &&
                        (s.kind !== "photo" || s.src) && (
                          <CastSave l={s} key={"preset-" + s.id} notify={notify} />
                        )}
                      {s.asset && <Look l={s} edit={edit} notify={notify} />}
                      <LayerControls
                        key={s.id}
                        layer={s}
                        layers={p.layers}
                        edit={edit}
                        replace={(layers) => patch({ layers })}
                        notify={notify}
                      />
                      {!s.asset && s.kind !== "photo" && (
                        <label className="row spread">
                          Colour
                          <input
                            type="color"
                            value={s.color}
                            onChange={(e) => edit({ color: e.target.value })}
                          />
                        </label>
                      )}
                      {["rect", "oval"].includes(s.kind) && (
                        <button
                          aria-pressed={s.fill}
                          onClick={() => edit({ fill: !s.fill })}
                        >
                          Fill shape
                        </button>
                      )}
                      {(
                        [
                          ["Size", "size", 1, 90],
                          ["Width", "w", 30, 500],
                          ["Height", "h", 30, 600],
                          ["Rotation", "angle", -180, 180],
                          ["Opacity", "alpha", 0, 1],
                        ] as const
                      ).map(([name, key, min, max]) =>
                        (s.kind === "pen" && (key === "w" || key === "h")) ||
                        ((s.asset || s.kind === "photo") &&
                          key === "size") ? null : (
                          <label key={name}>
                            {name} · {Math.round(s[key] * 100) / 100}
                            <input
                              type="range"
                              step={key === "alpha" ? 0.05 : 1}
                              value={s[key]}
                              min={min}
                              max={max}
                              onChange={(e) => edit({ [key]: +e.target.value })}
                            />
                          </label>
                        ),
                      )}
                      <div className="row">
                        {[-1, 1].map((step) => (
                          <button
                            key={step}
                            onClick={() => {
                              const arr = p.layers.slice(),
                                i = arr.indexOf(s),
                                j = i + step;
                              if (arr[j]) {
                                [arr[i], arr[j]] = [arr[j], arr[i]];
                                patch({ layers: arr });
                              }
                            }}
                          >
                            {step > 0 ? "Forward" : "Back"}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
              <p className="muted">
                Drag artwork or select a layer and use arrow keys.
              </p>
              {p.layers
                .slice()
                .reverse()
                .map((l, j) => (
                  <button
                    className="wide"
                    aria-pressed={selected === l.id}
                    key={l.id}
                    onClick={() => pick(l.id)}
                  >
                    {l.locked ? <Lock /> : l.hidden ? <EyeOff /> : <Layers />}
                    {l.role || l.asset || l.stamp || l.kind}{" "}
                    {p.layers.length - j}
                  </button>
                ))}
            </>
          )}
          {panel === "Ask AI" && (
            <AiPanel
              replaceBook={remote ? undefined : change}
              p={p}
              book={book}
              index={pos}
              signedIn={!!user}
              login={login}
              apply={(next) => patch(next)}
              preview={preview}
              notify={notify}
            />
          )}
          {panel === "Voice" && (
            <Script
              key={pos}
              book={book}
              index={pos}
              p={p}
              signedIn={!!user}
              login={login}
              selected={s}
              preview={preview}
              apply={patch}
              notify={notify}
            />
          )}
          {panel === "Room" && remote?.chat}
        </aside>
      </div>
      {modal === "templates" && (
        <Dialog title="Page templates" close={() => pop("")}>
          <p>
            Replaces this page’s illustration, caption and art layers. Your
            credit, narration, paper and connecting line stay. Check narration
            after switching. Undo restores the original page.
          </p>
          <input
            aria-label="Find a template"
            type="search"
            value={query}
            placeholder="Find a layout or theme"
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Template pack"
            value={pack}
            onChange={(e) => category(e.target.value)}
          >
            <option value="">All packs</option>
            {Array.from(new Set(templates.map((t) => t.family))).map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          <p>
            {available.length} layouts · Select a photo frame in Layers to fill
            it.
          </p>
          {[...new Set(available.map((t) => t.family))].map((f) => (
            <section key={f}>
              <h3>{f}</h3>
              <div className="layoutChoices" style={{ margin: "10px 0 24px" }}>
                {available
                  .filter((t) => t.family === f)
                  .map((t) => {
                    const d = design(t);
                    return (
                      <button
                        key={t.title}
                        onClick={() => {
                          patch(applyTemplate(p, d));
                          pop("");
                          pick("");
                          expand(false);
                        }}
                      >
                        <Art
                          i={pos}
                          book={{
                            ...book,
                            pages: book.pages.map((v, i) =>
                              i === pos ? d : v,
                            ),
                          }}
                        />
                        {t.title}
                      </button>
                    );
                  })}
              </div>
            </section>
          ))}
        </Dialog>
      )}
      {modal === "cutout" && s?.src && (
        <Cutout
          src={s.src}
          close={() => pop("")}
          apply={(src) => edit({ src })}
        />
      )}
      {modal === "print" && <PrintDialog book={book} close={() => pop("")} />}
      {modal === "team" && (
        <Dialog title="Create a shared issue" close={() => pop("")}>
          <p>
            Start a separate cloud copy. Anyone with your invite can sign in and
            claim pages. Each artist must approve their page before publishing.
          </p>
          <p>
            Only share artwork you have permission to use. Your device draft
            stays separate.
          </p>
          <button className="primary wide" disabled={busy} onClick={share}>
            {busy
              ? "Creating…"
              : user
                ? "Create room"
                : "Sign in to collaborate"}
          </button>
        </Dialog>
      )}
    </main>
  );
}
