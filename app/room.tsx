"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Users,
  Check,
  Send,
  Share2,
  Link2,
  Printer,
  RefreshCw,
} from "lucide-react";
import * as api from "@/lib/cloud";
import { cloneBook, type Book } from "@/lib/book";
import { go } from "@/lib/storage";
import { Call, Recorder, AudioNote } from "./audio";
import { Editor } from "./editor";
import { Art, Dialog, LinkDialog, PrintDialog, err } from "./ui";
export function RoomView({
  id,
  user,
  local,
  notify,
}: {
  id: string;
  user: api.User;
  local: (b: Book) => void;
  notify: (s: string) => void;
}) {
  const [voice, clip] = useState("");
  const [proposal, review] = useState<{
    pos: number;
    revision: number;
    bend: number;
    by: string;
  }>();
  const [room, setup] = useState<api.Room>(),
    [pages, set] = useState<api.Leaf[]>([]),
    [editing, edit] = useState<{ row: api.Leaf; book: Book }>(),
    [pos, focus] = useState(0),
    [link, share] = useState(""),
    [print, show] = useState(false),
    [editions, releases] = useState<{ id: string; created: string }[]>([]),
    [busy, wait] = useState(false),
    [failure, fail] = useState(""),
    [notes, chat] = useState<api.Note[]>([]),
    [at, pin] = useState(false),
    [body, type] = useState("");
  const rev = useRef(""),
    seq = useRef(0);
  async function refresh() {
    const n = ++seq.current;
    try {
      const [r, rs, ns, ed] = await Promise.all([
        api.getRoom(id),
        api.revisionsFor(id),
        api.notesFor(id),
        api.editions(id),
      ]);
      const token = rs.map((v) => v.revision).join(".");
      const rows = token !== rev.current ? await api.pagesFor(id) : null;
      if (n !== seq.current) return;
      if (rows) {
        api.assemble(r, rows);
        set(rows);
        rev.current = token;
      }
      setup(r);
      releases(ed);
      chat(ns);
      fail("");
    } catch (e) {
      if (n === seq.current)
        fail(
          "Could not load this room. Check your invitation and connection. " +
            err(e),
        );
    }
  }
  useEffect(() => {
    refresh();
    const t = setInterval(() => {
      if (!document.hidden) refresh();
    }, 6500);
    return () => {
      clearInterval(t);
      seq.current++;
    };
  }, [id]);
  async function run(fn: () => Promise<unknown>) {
    if (busy) return;
    wait(true);
    try {
      await fn();
      await refresh();
    } catch (e) {
      await refresh();
      notify(err(e));
    } finally {
      wait(false);
    }
  }
  if (!room || !pages.length || (failure && !editing))
    return (
      <main className="loading">
        {failure || "Opening the studio…"}
        <button onClick={refresh}>Retry</button>
        <a href="#desk">My studio</a>
      </main>
    );
  const b = api.assemble(room, pages),
    host = room.owner_id === user.id,
    row = pages[pos],
    mine = row.artist === user.id;
  const base = location.origin + location.pathname + "#";
  const count = pages.filter((v) => v.approved).length;
  const discussion = (
    <div className="discussion">
      <h3>Issue room</h3>
      <p className="muted">Private · Refreshes while open</p>
      <details>
        <summary>Suggest a change</summary>
        <p>
          Pin “Raise the line” or “Lower the line” to a page. Its artist can
          preview and accept it from this board.
        </p>
        <div className="row">
          {["Raise", "Lower"].map((x) => (
            <button
              key={x}
              onClick={() => {
                pin(true);
                type(x + " the line on this page.");
              }}
            >
              {x} line
            </button>
          ))}
        </div>
      </details>
      <div className="thread">
        {!notes.length && <p>Start the conversation.</p>}
        {notes
          .slice()
          .reverse()
          .map((m) => (
            <div key={m.id}>
              <strong>{m.byline}</strong>{" "}
              {m.pos !== null && (
                <button disabled={!!editing} onClick={() => focus(m.pos!)}>
                  Page {m.pos + 1}
                </button>
              )}
              <p>{m.body}</p>
              {m.pos !== null &&
                pages[m.pos].artist === user.id &&
                !editing &&
                /\b(raise|lower|higher|deeper)\b/i.test(m.body) &&
                /\b(curve|line|string|loop)\b/i.test(m.body) && (
                  <button
                    onClick={() => {
                      const r = pages[m.pos!];
                      review({
                        by: m.byline,
                        pos: r.pos,
                        revision: r.revision,
                        bend: Math.max(
                          105,
                          Math.min(
                            430,
                            r.content.bend +
                              (/raise|higher/i.test(m.body) ? -60 : 60),
                          ),
                        ),
                      });
                    }}
                  >
                    Preview curve suggestion
                  </button>
                )}
              {m.has_voice && <AudioNote id={m.id} notify={notify} />}
              {m.member === user.id && (
                <button onClick={() => run(() => api.removeNote(m.id))}>
                  Delete
                </button>
              )}
            </div>
          ))}
      </div>
      {voice ? (
        <>
          <audio src={voice} controls />
          <button onClick={() => clip("")}>Remove clip</button>
        </>
      ) : (
        <Recorder label="Voice note · 20s" notify={notify} accept={clip} />
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (body.trim() || voice)
            run(async () => {
              await api.message(
                id,
                at ? pos : null,
                body.trim() || "Voice note",
                user.name || "Member",
                voice || undefined,
              );
              type("");
              clip("");
            });
        }}
      >
        <textarea
          aria-label="Message"
          maxLength={1200}
          value={body}
          placeholder="Write to your team…"
          onChange={(e) => type(e.target.value)}
        />
        <label className="tick">
          <input
            type="checkbox"
            checked={at}
            onChange={(e) => pin(e.target.checked)}
          />
          Pin to page {pos + 1}
        </label>
        <button
          className="primary wide"
          disabled={busy || (!body.trim() && !voice)}
        >
          <Send />
          Send
        </button>
      </form>
    </div>
  );
  return (
    <>
      <Call room={id} name={user.name || "Member"} notify={notify} />
      {editing ? (
        <Editor
          user={user}
          initial={editing.book}
          notify={notify}
          login={() => {}}
          remote={{
            pos,
            chat: discussion,
            copy: (v) => local(cloneBook(v)),
            back: () => {
              edit(undefined);
              refresh();
            },
          }}
          save={async (v) => {
            try {
              const saved = await api.changePage(id, editing.row, {
                content: v.pages[pos],
              });
              seq.current++;
              rev.current = "";
              set((rows) =>
                rows.map((old) =>
                  old.pos === saved.pos && old.revision <= saved.revision
                    ? saved
                    : old,
                ),
              );
            } catch (error) {
              await refresh();
              throw error;
            }
          }}
        />
      ) : (
        <main className="studioRoom shell">
          <div className="bar">
            <a href="#desk">
              <ArrowLeft /> Studio
            </a>
            <strong>{b.title}</strong>
            <div className="row">
              <button aria-label="Refresh" onClick={refresh}>
                <RefreshCw />
              </button>
              <button onClick={() => show(true)}>
                <Printer />
                Proof
              </button>
              {host && (
                <button
                  className="primary"
                  onClick={() => share("join/" + room.code)}
                >
                  <Users />
                  Invite
                </button>
              )}
            </div>
          </div>
          <div className="roomGrid">
            <section>
              <span className="eyebrow">
                Collaboration · {count} / 8 approved
              </span>
              <h1>Issue board</h1>
              <p>
                Claim a page, edit it, then approve your work for public reading
                and printing. Editing resets approval.
              </p>
              <div className="issueTiles">
                {pages.map((v, i) => (
                  <button
                    aria-pressed={pos === i}
                    key={i}
                    onClick={() => focus(i)}
                  >
                    <Art book={b} i={i} />
                    <span>
                      {i + 1} ·{" "}
                      {v.approved
                        ? "Ready"
                        : v.artist === user.id
                          ? "Yours"
                          : v.artist
                            ? "Taken"
                            : "Open"}
                    </span>
                  </button>
                ))}
              </div>
              <div className="row">
                <strong>Page {pos + 1}</strong>
                {!row.artist ? (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() =>
                      run(() => api.changePage(id, row, { artist: user.id }))
                    }
                  >
                    Claim page
                  </button>
                ) : mine ? (
                  <>
                    <button
                      className="primary"
                      onClick={() => edit({ row, book: b })}
                    >
                      Edit page
                    </button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(() =>
                          api.changePage(id, row, { approved: !row.approved }),
                        )
                      }
                    >
                      {row.approved ? "Undo approval" : "Approve for release"}
                    </button>
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            "Release this page? Its artwork and narration stay for the next artist. Approval resets.",
                          )
                        )
                          run(() => api.changePage(id, row, { artist: null }));
                      }}
                    >
                      Give up page
                    </button>
                  </>
                ) : (
                  <span>Assigned to another artist</span>
                )}
              </div>
              {host && (
                <div className="row host">
                  <button
                    disabled={count !== 8 || busy}
                    className="primary"
                    onClick={() => {
                      if (
                        confirm(
                          "Publish all eight pages, visible layers and narration? Anyone can read and download the edition.",
                        )
                      )
                        run(async () =>
                          share("edition/" + (await api.release(id))),
                        );
                    }}
                  >
                    Publish edition
                  </button>
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          "Revoke the current link and remove guest access? Reinvite existing artists to resume.",
                        )
                      )
                        run(() => api.rotate(id));
                    }}
                  >
                    Reset invite
                  </button>
                </div>
              )}
              {editions.map((v) => (
                <div className="row" key={v.id}>
                  <a className="btn" href={"#edition/" + v.id}>
                    Read · {new Date(v.created).toLocaleString()}
                  </a>
                  <button onClick={() => share("edition/" + v.id)}>
                    <Share2 />
                    Share
                  </button>
                  {(host || pages.some((r) => r.artist === user.id)) && (
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            "Remove this publication? Downloaded copies will remain.",
                          )
                        )
                          run(() => api.withdraw(v.id));
                      }}
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              ))}
            </section>
            {discussion}
          </div>
          {proposal && (
            <Dialog title="Review suggestion" close={() => review(undefined)}>
              <p>
                {proposal.by} · Page {proposal.pos + 1}
              </p>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 12,
                }}
              >
                <div>
                  Current
                  <Art book={b} i={proposal.pos} />
                </div>
                <div>
                  Proposed
                  <Art
                    book={{
                      ...b,
                      pages: b.pages.map((v, j) =>
                        j === proposal.pos ? { ...v, bend: proposal.bend } : v,
                      ),
                    }}
                    i={proposal.pos}
                  />
                </div>
              </div>
              {pages[proposal.pos].revision !== proposal.revision ? (
                <p role="alert">
                  The page changed. Close and preview the suggestion again.
                </p>
              ) : (
                <>
                  <p>
                    Accepting changes the curve and clears your page approval.
                  </p>
                  <button
                    className="primary wide"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const r = pages[proposal.pos];
                        await api.changePage(id, r, {
                          content: { ...r.content, bend: proposal.bend },
                        });
                        review(undefined);
                        notify("Suggestion applied. Review before approving.");
                      })
                    }
                  >
                    Accept change
                  </button>
                </>
              )}
            </Dialog>
          )}
          {link && (
            <LinkDialog
              url={base + link}
              invite={link.startsWith("join")}
              close={() => share("")}
            />
          )}
          {print && <PrintDialog book={b} close={() => show(false)} />}
        </main>
      )}
    </>
  );
}
