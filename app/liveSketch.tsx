"use client";
import { useEffect, useRef, useState } from "react";
import { backend } from "@/lib/cloud";
import { type Book, layer, type Layer } from "@/lib/book";
import { Art, Dialog } from "./ui";
import { z } from "zod";
const mark = z.object({
  id: z.string().uuid(),
  d: z
    .string()
    .regex(/^M[0-9 .L]+$/)
    .max(2200),
  ink: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
type Mark = z.infer<typeof mark>;
type Pointer = {
  who: string;
  label: string;
  xpos: number;
  ypos: number;
  marks: Mark[];
};
export type LiveRoom = { id: string; name: string; user: string; pos: number };
const colors = ["#dc462a", "#096c80", "#7e47ba", "#b23369", "#00674f"];
export function LiveSurface({
  room,
  draw = false,
  merge,
  existing = [],
}: {
  room: LiveRoom;
  draw?: boolean;
  merge?: (lines: Layer[]) => void;
  existing?: Layer[];
}) {
  const [others, display] = useState<Pointer[]>([]),
    [failed, fail] = useState(false),
    [mine, setMine] = useState<Mark[]>([]),
    [ink, paint] = useState(colors[0]);
  const node = useRef<HTMLDivElement>(null),
    point = useRef({ x: 210, y: 297 }),
    changes = useRef(0),
    paths = useRef<Mark[]>([]);
  function set(next: Mark[]) {
    paths.current = next;
    setMine(next);
    changes.current++;
  }
  const { id, pos, name, user } = room;
  useEffect(() => {
    const el = node.current?.parentElement,
      db = backend;
    if (!db || !el) return;
    let active = true,
      timer: number,
      seen = -1,
      last = 0;
    const pointer = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      point.current = {
        x: Math.max(
          0,
          Math.min(420, Math.round(((e.clientX - r.left) * 420) / r.width)),
        ),
        y: Math.max(
          0,
          Math.min(594, Math.round(((e.clientY - r.top) * 594) / r.height)),
        ),
      };
      changes.current++;
    };
    el.addEventListener("pointermove", pointer, true);
    el.addEventListener("pointerdown", pointer, true);
    async function update() {
      if (!active || !db) return;
      if (
        !document.hidden &&
        (changes.current !== seen || Date.now() - last > 850)
      ) {
        seen = changes.current;
        last = Date.now();
        try {
          const { data, error } = await db.rpc("sync_pointer", {
            r: id,
            p: pos,
            n: name.replaceAll("@", "").slice(0, 25) || "Artist",
            px: point.current.x,
            py: point.current.y,
            ink: paths.current,
          });
          if (!active) return;
          if (error) throw Error();
          display(
            (data as Pointer[]).map((v) => ({
              ...v,
              marks: mark.array().max(12).safeParse(v.marks).data || [],
            })),
          );
          fail(false);
        } catch {
          if (active) {
            display([]);
            fail(true);
          }
        }
      }
      if (active) timer = window.setTimeout(update, 210);
    }
    void update();
    return () => {
      active = false;
      clearTimeout(timer);
      el.removeEventListener("pointermove", pointer, true);
      el.removeEventListener("pointerdown", pointer, true);
      void Promise.resolve(
        db
          .from("live_pointers")
          .delete()
          .eq("room", id)
          .eq("member", user)
          .eq("pos", pos),
      ).catch(() => {});
    };
  }, [id, pos, name, user]);
  const lines = [...mine, ...others.flatMap((v) => v.marks)].filter(
    (v) => !existing.some((l) => l.id === v.id),
  );
  const xy = () => point.current.x + " " + point.current.y;
  return (
    <div
      ref={node}
      className="liveInk"
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: draw ? "auto" : "none",
        touchAction: "none",
      }}
    >
      <svg
        viewBox="0 0 420 594"
        style={{ width: "100%", height: "100%", overflow: "hidden" }}
        onPointerDown={(e) => {
          if (!draw || mine.length >= 10) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          set([
            ...mine,
            { id: crypto.randomUUID(), ink, d: "M" + xy() + "L" + xy() },
          ]);
        }}
        onPointerMove={(e) => {
          if (!draw || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const l = paths.current.at(-1);
          if (l && l.d.length < 1980)
            set([...paths.current.slice(0, -1), { ...l, d: l.d + "L" + xy() }]);
        }}
      >
        {lines.map((l) => (
          <path
            key={l.id}
            d={l.d}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="5"
            stroke={l.ink}
          />
        ))}
        {others.map((v, j) => (
          <g
            key={v.who}
            style={{
              transition: "transform .22s linear",
              transform: "translate(" + v.xpos + "px," + v.ypos + "px)",
            }}
            fill={colors[(j + 1) % colors.length]}
          >
            <path stroke="white" strokeWidth="2" d="M0 0L6 23L11 13L23 10Z" />
            <g
              transform={
                "translate(" +
                (v.xpos > 280 ? -126 : 12) +
                " " +
                (v.ypos > 540 ? -28 : 14) +
                ")"
              }
            >
              <rect width="125" height="25" rx="7" />
              <text x="7" y="17" fontSize="14" fill="white">
                {v.label.slice(0, 14)}
              </text>
            </g>
          </g>
        ))}
      </svg>
      {failed && (
        <small
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            background: "#fff5dd",
          }}
        >
          Reconnecting cursors…
        </small>
      )}
      {draw && (
        <div
          style={{
            position: "absolute",
            bottom: "calc(100% + 6px)",
            width: "100%",
            display: "flex",
            alignItems: "center",
            gap: 5,
            justifyContent: "center",
          }}
        >
          <input
            aria-label="Sketch ink"
            type="color"
            style={{ width: 34, padding: 1 }}
            value={ink}
            onChange={(e) => paint(e.target.value)}
          />
          <button
            onClick={() => set(mine.slice(0, -1))}
            disabled={!mine.length}
          >
            Undo
          </button>
          {merge && (
            <button
              className="primary"
              disabled={!lines.length}
              onClick={() =>
                merge(
                  lines.map((v) =>
                    layer("pen", {
                      id: v.id,
                      x: 0,
                      y: 0,
                      w: 420,
                      h: 594,
                      color: v.ink,
                      size: 5,
                      path: v.d,
                    }),
                  ),
                )
              }
            >
              Keep {lines.length} strokes
            </button>
          )}
        </div>
      )}
    </div>
  );
}
export function LiveSketch({
  book,
  room,
  close,
  merge,
}: {
  book: Book;
  room: LiveRoom;
  close: () => void;
  merge?: (lines: Layer[]) => void;
}) {
  return (
    <Dialog title={"Live sketch · Page " + (room.pos + 1)} close={close}>
      <p>
        Draw together on this page. Up to ten strokes each.{" "}
        {merge
          ? "Keep the group’s strokes as editable layers, then save the page."
          : "Stay here until the page artist keeps the strokes. Only they can save."}
      </p>
      <div
        style={{
          width: "min(100%, 38vh)",
          aspectRatio: "420 / 594",
          position: "relative",
          margin: "64px auto 8px",
        }}
      >
        <Art book={book} i={room.pos} />
        <LiveSurface
          room={room}
          draw
          merge={merge}
          existing={book.pages[room.pos].layers}
        />
      </div>
    </Dialog>
  );
}
