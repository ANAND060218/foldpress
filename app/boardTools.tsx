"use client";
import { useState, useEffect } from "react";
import * as api from "@/lib/cloud";
import { modes, tags, type Publish } from "@/lib/shelf";
import { Art, Dialog, err } from "./ui";
import { type Book } from "@/lib/book";
export function BoardSettings({
  room,
  run,
}: {
  room: api.Room;
  run: (f: () => Promise<unknown>) => void;
}) {
  const [prompt, set] = useState(room.prompt),
    [open, toggle] = useState(room.is_open),
    [limitN, setLimitN] = useState(
      room.max_per_member ?? (room.one_slot ? 1 : 8),
    );
  return (
    <details className="sizeCard">
      <summary>
        Board settings ·{" "}
        {room.is_open ? "Open Community Board" : "Invite-only friends"}
      </summary>
      <label>
        Access
        <select
          aria-label="Access"
          value={open ? "open" : "friends"}
          onChange={(e) => toggle(e.target.value === "open")}
        >
          <option value="friends">Invite-only friends</option>
          <option value="open">Open Community Board</option>
        </select>
      </label>
      {open && (
        <label>
          Public theme prompt
          <input
            maxLength={140}
            value={prompt}
            onChange={(e) => set(e.target.value)}
            placeholder="A view from our windows"
          />
        </label>
      )}
      <label>
        Max pages per member
        <select
          aria-label="Max pages per member"
          value={limitN}
          onChange={(e) => setLimitN(Number(e.target.value))}
        >
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <option key={n} value={n}>
              {n === 1 ? "1 page per member" : n + " pages per member"}
            </option>
          ))}
        </select>
      </label>
      <p>
        Opening lets signed-in creators send a join request for an open page.
        You approve each request before they enter the room or edit. Closing
        resets all invite links and guest access.
      </p>
      <button
        disabled={open && (!prompt.trim() || prompt.includes("@"))}
        onClick={() => {
          if (
            open &&
            !room.is_open &&
            !confirm("Allow new artists to see existing room history and chat?")
          )
            return;
          if (
            !open &&
            room.is_open &&
            !confirm(
              "Close and reset all guest passes? Existing claims stay assigned.",
            )
          )
            return;
          run(() => api.settings(room.id, prompt.trim(), open, limitN));
        }}
      >
        Save board settings
      </button>
    </details>
  );
}
export function PublishOptions({
  value,
  set,
  videoReady = false,
}: {
  value: Publish;
  set: (p: Publish) => void;
  videoReady?: boolean;
}) {
  return (
    <div className="releaseOpts">
      <label>
        Visibility
        <select
          aria-label="Visibility"
          value={value.visibility}
          onChange={(e) =>
            set({
              ...value,
              visibility: e.target.value as Publish["visibility"],
            })
          }
        >
          <option value="unlisted">Private link · unlisted</option>
          <option value="public">Public Shelf</option>
        </select>
      </label>
      <label>
        Share format
        <select
          aria-label="Share format"
          value={
            value.share_mode === "book_video" && !videoReady
              ? "book"
              : value.share_mode
          }
          onChange={(e) =>
            set({
              ...value,
              share_mode: e.target.value as Publish["share_mode"],
            })
          }
        >
          {Object.entries(modes).map(([k, v]) => (
            <option
              key={k}
              value={k}
              disabled={k === "book_video" && !videoReady}
            >
              {k === "book_video" && !videoReady
                ? v + " (add voice first)"
                : v}
            </option>
          ))}
        </select>
      </label>
      {!videoReady && (
        <p className="muted">
          To enable <strong>Book + Video</strong>, record narration on at least
          one page in <strong>Edit page → Voice</strong> first.
        </p>
      )}
      <label>
        Theme
        <select
          value={value.theme_tag}
          onChange={(e) =>
            set({ ...value, theme_tag: e.target.value as Publish["theme_tag"] })
          }
        >
          {tags.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      {value.visibility === "public" && (
        <label className="tick">
          <input
            type="checkbox"
            checked={value.allow_remixes}
            onChange={(e) => set({ ...value, allow_remixes: e.target.checked })}
          />
          Allow remix
        </label>
      )}
      <p>
        Anyone with a link can read. Public stories also appear on the shelf.
        Check every credit, translation and recording. Share formats control the
        tools shown to readers.
      </p>
    </div>
  );
}
export function History({
  book,
  row,
  room,
  close,
  done,
}: {
  book: Book;
  row: api.Leaf;
  room: string;
  close: () => void;
  done: () => void;
}) {
  const [versions, list] = useState<api.Version[]>([]),
    [msg, set] = useState("Loading…"),
    [busy, wait] = useState(false);
  useEffect(() => {
    api
      .history(room, row.pos)
      .then((v) => {
        list(v);
        set(v.length ? "" : "No earlier saves yet.");
      })
      .catch((e) => set(err(e)));
  }, [room, row.pos]);
  return (
    <Dialog title={"Page history · " + (row.pos + 1)} close={close}>
      <p>
        Last five earlier saves by you. Restoring creates a new revision and
        resets approvals.
      </p>
      <p role="status">{msg}</p>
      {versions.map((v) => (
        <div key={v.id} className="version">
          <Art
            book={{
              ...book,
              pages: book.pages.map((p, i) => (i === row.pos ? v.content : p)),
            }}
            i={row.pos}
          />
          <div>
            <p>{new Date(v.saved_at).toLocaleString()}</p>
            <button
              disabled={busy}
              onClick={async () => {
                if (!confirm("Restore this version?")) return;
                wait(true);
                try {
                  if (book.relay === "blind")
                    await api.saveBlind(room, row, v.content);
                  else
                    await api.changePage(room, row, {
                      content: v.content,
                      approved: false,
                    });
                  done();
                } catch (e) {
                  set(err(e));
                } finally {
                  wait(false);
                }
              }}
            >
              Restore revision
            </button>
          </div>
        </div>
      ))}
    </Dialog>
  );
}
