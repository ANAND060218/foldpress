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
  Trash2,
} from "lucide-react";
import { History, BoardSettings, PublishOptions } from "./boardTools";
import { defaultRelease } from "@/lib/shelf";
import * as api from "@/lib/cloud";
import { anchors, cloneBook, type Book } from "@/lib/book";
import { go, clearRoomLink } from "@/lib/storage";
import { Call, Recorder, AudioNote } from "./audio";
import { LiveSketch } from "./liveSketch";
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
  const [remaining, seconds] = useState(0),
    [clock, startClock] = useState(0);
  const fast = useRef(false);
  useEffect(() => {
    if (!clock) {
      seconds(0);
      return;
    }
    const tick = () =>
      seconds(Math.max(0, Math.ceil((clock - Date.now()) / 1000)));
    tick();
    const handle = setInterval(() => {
      tick();
      if (Date.now() >= clock) clearInterval(handle);
    }, 100);
    return () => clearInterval(handle);
  }, [clock]);
  const fallbackName =
    user.name && !user.name.includes("@") ? user.name : "Artist";
  const [opts, options] = useState(defaultRelease),
    [history, view] = useState<api.Leaf>(),
    [pen, alias] = useState(fallbackName),
    [requests, setRequests] = useState<api.BoardRequest[]>([]);
  useEffect(() => {
    api
      .mySettings()
      .then((s) => {
        alias(s.display_name || fallbackName);
        options((o) => ({ ...o, allow_remixes: s.allow_remixes_default }));
      })
      .catch(() => {});
  }, [fallbackName]);
  const [sketch, joinSketch] = useState(false);
  const [verified, setVerified] = useState(false);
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
      const blind = r.info.relay === "blind";
      const result = token !== rev.current ? await api.board(id, blind) : null;
      const rows = result?.rows;
      if (n !== seq.current) return;
      if (rows) {
        api.assemble(r, rows);
        fast.current =
          blind &&
          rows.filter((row) => row.approved).length >= 6 &&
          !rows.every((row) => row.approved);
        const delay = result?.delay || 0;
        seconds(Math.ceil(delay / 1000));
        startClock(delay > 0 ? Date.now() + delay : 0);
        set(rows);
        rev.current = token;
      }
      setup(r);
      releases(ed);
      chat(ns);
      if (r.owner_id === user.id) {
        api
          .boardRequests(id)
          .then((reqs) => n === seq.current && setRequests(reqs))
          .catch(() => {});
      }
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
    let live = true;
    const poll = async () => {
      if (!document.hidden) await refresh();
      if (live) t = setTimeout(poll, fast.current ? 1000 : 2000);
    };
    let t = setTimeout(poll, 1800);
    const wake = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", wake);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", wake);
      clearTimeout(t);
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
  const blind = b.relay === "blind",
    veiled = blind && (count < 8 || remaining > 0);
  const discussion = (
    <div className="discussion">
      <h3>Issue room</h3>
      <p className="muted">Room members · Posting as {pen}</p>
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
                pen,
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
  const maxPerMember = room.max_per_member ?? (room.one_slot ? 1 : 8);
  const ownerPalette = [
    "#1e6f5c",
    "#c2410c",
    "#1d4ed8",
    "#7c3aed",
    "#be185d",
    "#0f766e",
    "#b45309",
    "#374151",
  ];
  const ownerColor = (uid: string) => {
    let h = 0;
    for (let k = 0; k < uid.length; k++) h = (h * 31 + uid.charCodeAt(k)) >>> 0;
    return ownerPalette[h % ownerPalette.length];
  };
  const ownerName = (leaf: api.Leaf) => {
    if (!leaf.artist) return "";
    if (leaf.artist === user.id) return pen + " (you)";
    const fromContent = leaf.content.by?.trim();
    if (fromContent && !/^member$/i.test(fromContent)) return fromContent;
    const fromNote = notes.find(
      (n) => n.member === leaf.artist && n.byline && !/^member$/i.test(n.byline),
    )?.byline;
    if (fromNote) return fromNote;
    return "Artist " + leaf.artist.slice(-4).toUpperCase();
  };
  return (
    <>
      <Call room={id} name={pen} notify={notify} />
      {editing ? (
        <Editor
          user={user}
          initial={editing.book}
          notify={notify}
          login={() => {}}
          remote={{
            pos,
            live: blind ? undefined : { id, pos, name: pen, user: user.id },
            chat: discussion,
            copy: (v) => local(cloneBook(v)),
            back: () => {
              edit(undefined);
              refresh();
            },
          }}
          save={async (v) => {
            try {
              const saved = blind
                ? await api.saveBlind(id, editing.row, v.pages[pos])
                : await api.changePage(id, editing.row, {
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
              <button disabled={veiled} onClick={() => show(true)}>
                <Printer />
                Proof
              </button>
              {host && (
                <>
                  <button
                    className="primary"
                    onClick={() => share("join/" + room.code)}
                  >
                    <Users />
                    Invite
                  </button>
                  <button
                    aria-label="Delete room"
                    title="Delete shared room"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        !confirm(
                          'Delete shared room "' +
                            b.title +
                            '"? This permanently removes the room, all 8 pages, messages, and any published editions for everyone.',
                        )
                      )
                        return;
                      await run(async () => {
                        await api.deleteRoom(id);
                        clearRoomLink("", id);
                        notify("Shared room deleted.");
                        go("desk");
                      });
                    }}
                  >
                    <Trash2 />
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="roomGrid">
            <section>
              <span className="eyebrow">
                Collaboration · {count} / 8 approved
              </span>
              {host && (
                <BoardSettings
                  key={room.id + room.is_open + room.prompt + maxPerMember}
                  room={room}
                  run={run}
                />
              )}
              {host && requests.length > 0 && (
                <div className="sizeCard">
                  <strong>Join requests ({requests.length})</strong>
                  <div className="reqList">
                    {requests.map((req) => (
                      <div className="reqRow" key={req.id}>
                        <span>
                          <strong>{req.byline}</strong> wants Page{" "}
                          {req.pos + 1}
                        </span>
                        <div className="row">
                          <button
                            className="primary"
                            disabled={busy}
                            onClick={() =>
                              run(async () => {
                                await api.reviewBoardRequest(req.id, true);
                                notify(
                                  req.byline +
                                    " approved for Page " +
                                    (req.pos + 1) +
                                    ".",
                                );
                              })
                            }
                          >
                            Approve
                          </button>
                          <button
                            disabled={busy}
                            onClick={() =>
                              run(async () => {
                                await api.reviewBoardRequest(req.id, false);
                                notify("Declined " + req.byline + ".");
                              })
                            }
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {room.prompt && <p>{room.prompt}</p>}
              <h1>{blind ? "Blind Relay" : "Issue board"}</h1>
              {blind && (
                <p role="status">
                  {remaining
                    ? "Everyone is ready. Reveal in " + remaining + "…"
                    : veiled
                      ? "The dots mark where each path joins. Draw and save before approving. Other pages stay private until all eight approvals."
                      : "All eight pages revealed together."}
                </p>
              )}
              <p>
                Claim a page, edit it, then approve your work for public reading
                and printing. Editing resets approval.
              </p>
              <div
                className={"issueTiles" + (blind && !veiled ? " unveil" : "")}
              >
                {pages.map((v, i) => {
                  const tint = v.artist ? ownerColor(v.artist) : undefined;
                  const label = v.artist ? ownerName(v) : "";
                  return (
                    <button
                      aria-pressed={pos === i}
                      className={v.artist ? "claimed" : undefined}
                      style={tint ? { borderColor: tint } : undefined}
                      key={i}
                      onClick={() => focus(i)}
                    >
                      {veiled && v.artist !== user.id ? (
                        <HiddenPage i={i} />
                      ) : (
                        <Art book={b} i={i} />
                      )}
                      <span>
                        {i + 1} ·{" "}
                        {v.approved
                          ? "Ready · " + label
                          : v.artist
                            ? label
                            : "Open"}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="pageActionCard">
                <div className="pageActionHead">
                  <strong>Page {pos + 1}</strong>
                  {row.artist && (
                    <span
                      className="ownerBadge"
                      style={{ color: ownerColor(row.artist) }}
                    >
                      ● Claimed by {ownerName(row)}
                    </span>
                  )}
                </div>
                <div className="pageActionBtns">
                  {!row.artist ? (
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await api.changePage(id, row, { artist: user.id });
                          if (!row.content.by?.trim()) {
                            const fresh = (await api.pagesFor(id))[row.pos];
                            if (fresh && fresh.artist === user.id) {
                              await api.changePage(id, fresh, {
                                content: { ...fresh.content, by: pen },
                              });
                            }
                          }
                        })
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
                      {!blind && (
                        <button onClick={() => joinSketch(true)}>
                          Live sketch
                        </button>
                      )}
                      <button
                        disabled={busy}
                        onClick={() =>
                          run(() =>
                            api.changePage(id, row, {
                              approved: !row.approved,
                            }),
                          )
                        }
                      >
                        {row.approved ? "Undo approval" : "Approve for release"}
                      </button>
                      <button onClick={() => view(row)}>Page history</button>
                      <button
                        className="subtleDanger"
                        onClick={() => {
                          if (
                            confirm(
                              blind
                                ? "Release your page? Your private copy returns when you reclaim it."
                                : "Release this page? Its artwork and narration stay for the next artist. Approval resets.",
                            )
                          )
                            run(() =>
                              api.changePage(id, row, { artist: null }),
                            );
                        }}
                      >
                        Give up page
                      </button>
                    </>
                  ) : (
                    <>
                      {!blind && row.artist && (
                        <button onClick={() => joinSketch(true)}>
                          Live sketch
                        </button>
                      )}
                      <span className="muted">Assigned to another artist</span>
                    </>
                  )}
                </div>
                {sketch && !blind && (
                  <LiveSketch
                    book={b}
                    room={{ id, pos, name: pen, user: user.id }}
                    close={() => joinSketch(false)}
                    merge={
                      mine
                        ? (lines) => {
                            if (lines.length + row.content.layers.length > 200)
                              return notify("Too many layers to merge.");
                            const next = structuredClone(b);
                            next.pages[pos].layers.push(...lines);
                            joinSketch(false);
                            run(() =>
                              api
                                .changePage(id, row, {
                                  content: next.pages[pos],
                                })
                                .then(() => {
                                  notify("Sketch saved as editable layers.");
                                }),
                            );
                          }
                        : undefined
                    }
                  />
                )}
              </div>
              {((!room.one_slot && pages.some((x) => !x.artist)) ||
                pages.some((x) => x.artist === user.id && !x.approved) ||
                (host &&
                  room.review_required &&
                  !veiled &&
                  pages.some((x) => x.approved && !x.host_ok))) && (
                <div className="bulkBar">
                  <small>Quick actions</small>
                  <div className="bulkBtns">
                    {!room.one_slot && pages.some((x) => !x.artist) && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          run(async () => {
                            for (const p of pages) {
                              if (!p.artist)
                                await api.changePage(id, p, {
                                  artist: user.id,
                                });
                            }
                            notify("Claimed all open pages.");
                          })
                        }
                      >
                        Claim all open ({pages.filter((x) => !x.artist).length})
                      </button>
                    )}
                    {pages.some((x) => x.artist === user.id && !x.approved) && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          run(async () => {
                            for (const p of pages) {
                              if (p.artist === user.id && !p.approved)
                                await api.changePage(id, p, { approved: true });
                            }
                            notify("Approved all of your pages.");
                          })
                        }
                      >
                        Approve all my pages (
                        {
                          pages.filter(
                            (x) => x.artist === user.id && !x.approved,
                          ).length
                        }
                        )
                      </button>
                    )}
                    {host &&
                      room.review_required &&
                      !veiled &&
                      pages.some((x) => x.approved && !x.host_ok) && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              for (const p of pages) {
                                if (p.approved && !p.host_ok)
                                  await api.moderate(id, p, false);
                              }
                              notify("Reviewed all approved pages.");
                            })
                          }
                        >
                          Approve pending reviews (
                          {pages.filter((x) => x.approved && !x.host_ok).length}
                          )
                        </button>
                      )}
                  </div>
                </div>
              )}
              {history && (
                <History
                  row={history}
                  room={id}
                  book={b}
                  close={() => view(undefined)}
                  done={() => {
                    view(undefined);
                    void refresh();
                  }}
                />
              )}
              {room.review_required && (
                <div className="sizeCard">
                  <strong>
                    Host review · {pages.filter((x) => x.host_ok).length}/8
                  </strong>
                  {row.host_ok ? (
                    " · Reviewed"
                  ) : host && row.approved && !veiled ? (
                    <button
                      disabled={busy}
                      onClick={() => run(() => api.moderate(id, row, false))}
                    >
                      Approve page {pos + 1} as host
                    </button>
                  ) : (
                    " · Pending"
                  )}
                  {host && row.artist && !mine && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            "Archive this artist's page and reopen this slot?",
                          )
                        )
                          run(() => api.moderate(id, row, true));
                      }}
                    >
                      Archive &amp; release slot
                    </button>
                  )}
                </div>
              )}
              {host && (
                <div className="pageActionCard">
                  <div className="pageActionHead">
                    <strong>Publish edition</strong>
                    <small className="muted">{count} / 8 approved</small>
                  </div>
                  <PublishOptions
                    value={opts}
                    set={options}
                    videoReady={pages.some((x) => !!x.content.voice)}
                  />
                  <label className="tick">
                    <input
                      type="checkbox"
                      checked={verified}
                      onChange={(e) => setVerified(e.target.checked)}
                    />
                    I verified all 8 pages, credits, and sharing settings
                  </label>
                  <div className="pageActionBtns">
                    <button
                      disabled={
                        busy ||
                        !verified ||
                        (!pages.every(
                          (x) => x.artist === user.id || x.approved,
                        ) &&
                          count !== 8) ||
                        (room.review_required &&
                          pages.some(
                            (x) => !x.host_ok && x.artist !== user.id,
                          ))
                      }
                      className="primary"
                      onClick={() =>
                        run(async () => {
                          for (const p of pages) {
                            if (p.artist === user.id && !p.approved) {
                              await api.changePage(id, p, { approved: true });
                            }
                          }
                          if (room.review_required) {
                            const latest = await api.pagesFor(id);
                            for (const p of latest) {
                              if (p.approved && !p.host_ok) {
                                await api.moderate(id, p, false);
                              }
                            }
                          }
                          const safeOpts =
                            opts.share_mode === "book_video" &&
                            !pages.some((x) => !!x.content.voice)
                              ? { ...opts, share_mode: "book" as const }
                              : opts;
                          const edId = await api.release(id, safeOpts);
                          setVerified(false);
                          share("edition/" + edId);
                        })
                      }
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
                        if (blind)
                          await api.saveBlind(id, r, {
                            ...r.content,
                            bend: proposal.bend,
                          });
                        else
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

function HiddenPage({ i }: { i: number }) {
  return (
    <svg
      role="img"
      aria-label={"Hidden page " + (i + 1)}
      style={{
        width: "100%",
        height: "auto",
        display: "block",
        background: "#193b3c",
      }}
      viewBox="0 0 420 594"
    >
      <text x="210" y="275" fill="#fff3de" fontSize="74" textAnchor="middle">
        0{i + 1}
      </text>
      <text x="210" y="343" fill="#b5dfcb" fontSize="32" textAnchor="middle">
        Hidden
      </text>
      {anchors(i + 1).map(([x, y], j) => (
        <circle
          key={j}
          cx={x}
          cy={y}
          r="25"
          fill="#ff7244"
          stroke="white"
          strokeWidth="7"
        />
      ))}
    </svg>
  );
}
