"use client";
import { useState, useEffect } from "react";
import {
  Heart,
  BookOpen,
  ArrowRight,
  RefreshCw,
  Users,
  PenLine,
} from "lucide-react";
import * as api from "@/lib/cloud";
import { type Book, cloneBook } from "@/lib/book";
import { langs, type Lang } from "@/lib/director";
import {
  orderBy,
  tags,
  modes,
  canPrint,
  canWatch,
  toggleLike,
} from "@/lib/shelf";
import { Art, err } from "./ui";
import { go } from "@/lib/storage";

function storyLangs(cover: Book): Set<Lang> {
  const out = new Set<Lang>();
  for (const k of Object.keys(cover.pages[0]?.tracks || {}) as Lang[])
    out.add(k);
  const sample = (cover.title + " " + (cover.pages[0]?.text || "")).trim();
  if (/[\u0C00-\u0C7F]/.test(sample)) out.add("te");
  else if (/[\u0B80-\u0BFF]/.test(sample)) out.add("ta");
  else if (/[\u0900-\u097F]/.test(sample)) out.add("hi");
  else if (/[\u3040-\u30FF\u4E00-\u9FFF]/.test(sample)) out.add("ja");
  else if (/[\uAC00-\uD7AF]/.test(sample)) out.add("ko");
  else out.add("en");
  return out;
}
type Pick = { title: string; id: string; n: number };
export function Shelf({
  create,
  user,
  login,
  start,
  notify,
}: {
  create: () => void;
  user: api.User | null;
  login: () => void;
  start: (b: Book) => Promise<void>;
  notify: (s: string) => void;
}) {
  const [order, sort] = useState<keyof typeof orderBy>("Newest"),
    [theme, tag] = useState(""),
    [mode, filter] = useState(""),
    [langFilter, setLangFilter] = useState<Lang | "">(""),
    [boardOrder, setBoardOrder] = useState<"Newest" | "Most open" | "Almost full">("Newest"),
    [boardKind, setBoardKind] = useState<"" | "open" | "blind">(""),
    [offset, page] = useState(0);
  const [open, boards] = useState(false),
    [items, set] = useState<api.Entry[]>([]),
    [rooms, list] = useState<api.Board[]>([]),
    [featured, picks] = useState<{ top?: Pick; remix?: Pick }>({}),
    [tick, reload] = useState(0);
  const [busy, wait] = useState(false),
    [loading, load] = useState(true),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    load(true);
    fail("");
    Promise.all([
      api.shelf(order, mode, theme, offset, user?.id),
      api.boards(),
      api.highlights(),
    ])
      .then(([s, r, h]) => {
        if (live) {
          set(s);
          list(r);
          picks(h);
        }
      })
      .catch(() => {
        if (live)
          fail("Could not reach the shelf. Check your connection and refresh.");
      })
      .finally(() => {
        if (live) load(false);
      });
    return () => {
      live = false;
    };
  }, [order, theme, mode, offset, user, tick]);
  async function perform(fn: () => Promise<void>) {
    if (busy) return;
    wait(true);
    try {
      await fn();
    } catch (e) {
      notify(err(e));
    } finally {
      wait(false);
      reload((t) => t + 1);
    }
  }
  const fresh = rooms.find((r) => r.slots.length);
  const visibleItems = langFilter
    ? items.filter((v) => storyLangs(v.cover).has(langFilter))
    : items;
  const visibleRooms = rooms
    .filter((r) =>
      boardKind === "blind"
        ? r.blind
        : boardKind === "open"
          ? !r.blind
          : true,
    )
    .slice()
    .sort((a, b) =>
      boardOrder === "Most open"
        ? b.slots.length - a.slots.length
        : boardOrder === "Almost full"
          ? a.slots.length - b.slots.length
          : 0,
    );
  const filtered = !!theme || !!mode || !!langFilter;
  const hasHighlights = featured.top || featured.remix || fresh;
  return (
    <main className="shell community">
      <div className="row spread shelfTitle">
        <div>
          <h1>Community shelf</h1>
          <p>Read public zines or join an open board to make one together.</p>
        </div>
        <button onClick={() => reload((t) => t + 1)} aria-label="Refresh shelf">
          <RefreshCw />
        </button>
      </div>
      {hasHighlights && !error && (
        <section aria-label="Community highlights" className="picks">
          {(["top", "remix"] as const).map((key) => {
            const story = featured[key];
            if (!story) return null;
            return (
              <a key={key} href={"#edition/" + story.id}>
                <small>
                  {key === "top" ? "♥  Top liked this week" : "✦  Most remixed"}
                </small>
                <h3>{story.title}</h3>
                <span>
                  {story.n}{" "}
                  {key === "top"
                    ? "♥ · Community Pick"
                    : story.n === 1
                      ? "remix"
                      : "remixes"}
                </span>
              </a>
            );
          })}
          {fresh && (
            <button onClick={() => boards(true)}>
              <small>Fresh open board</small>
              <strong>{fresh.prompt}</strong>
              <span>{fresh.slots.length} / 8 slots open</span>
            </button>
          )}
        </section>
      )}
      <div className="row spread">
        <div className="row">
          <button aria-pressed={!open} onClick={() => boards(false)}>
            <BookOpen />
            Stories
          </button>
          <button aria-pressed={open} onClick={() => boards(true)}>
            <Users />
            Open Boards
          </button>
        </div>
        {open ? (
          <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
            <select
              aria-label="Sort open boards"
              value={boardOrder}
              onChange={(e) =>
                setBoardOrder(e.target.value as typeof boardOrder)
              }
            >
              <option value="Newest">Newest</option>
              <option value="Most open">Most open slots</option>
              <option value="Almost full">Almost full</option>
            </select>
            <select
              aria-label="Filter board type"
              value={boardKind}
              onChange={(e) => setBoardKind(e.target.value as typeof boardKind)}
            >
              <option value="">All boards</option>
              <option value="open">Community board</option>
              <option value="blind">Blind relay</option>
            </select>
          </div>
        ) : (items.length > 0 || filtered || offset > 0) ? (
          <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
            <select
              aria-label="Sort stories"
              value={order}
              onChange={(e) => {
                sort(e.target.value as typeof order);
                page(0);
              }}
            >
              {Object.keys(orderBy).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select
              aria-label="Shelf language"
              value={langFilter}
              onChange={(e) => {
                setLangFilter(e.target.value as Lang | "");
                page(0);
              }}
            >
              <option value="">All languages</option>
              {(Object.keys(langs) as Lang[]).map((k) => (
                <option key={k} value={k}>
                  {langs[k]}
                </option>
              ))}
            </select>
            <select
              aria-label="Shelf theme"
              value={theme}
              onChange={(e) => {
                tag(e.target.value);
                page(0);
              }}
            >
              <option value="">All themes</option>
              {tags.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <select
              aria-label="Sharing mode"
              value={mode}
              onChange={(e) => {
                filter(e.target.value);
                page(0);
              }}
            >
              <option value="">All formats</option>
              {Object.entries(modes).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>
      {loading ? (
        <p role="status">Loading the community…</p>
      ) : error ? (
        <p role="alert">
          {error}{" "}
          <a className="btn" href="#samples">
            Browse samples <ArrowRight />
          </a>
        </p>
      ) : open ? (
        <>
          <p>
            Claiming joins the room. Everyone who joins can read its chat.
            Artists approve their work, then the host reviews all eight pages.
          </p>
          <div className="stories">
            {!visibleRooms.length && (
              <p>
                No matching open boards. Start a room from the editor and open
                Board settings.
              </p>
            )}
            {visibleRooms.map((r) => (
              <article key={r.id}>
                <span className="eyebrow">
                  {r.blind ? "Blind relay" : "Community board"}
                </span>
                <h3>{r.prompt}</h3>
                <p>
                  {r.slots.length} / 8 slots open ·{" "}
                  {r.one_slot ? "One per member" : "Multiple allowed"}
                </p>
                <div className="row">
                  {r.slots.map((slot) => (
                    <button
                      key={slot}
                      disabled={busy}
                      onClick={() =>
                        !user
                          ? login()
                          : perform(async () => {
                              try {
                                const name =
                                  user.name && !user.name.includes("@")
                                    ? user.name
                                    : "Artist";
                                await api.requestBoardSlot(r.id, slot, name);
                                notify(
                                  "Request sent for page " +
                                    (slot + 1) +
                                    ". Waiting for host approval.",
                                );
                              } catch (e) {
                                throw Error(
                                  e instanceof Error
                                    ? e.message
                                    : "Could not request this page.",
                                );
                              }
                            })
                      }
                    >
                      Request {slot + 1}
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </>
      ) : !items.length && !filtered && !offset ? (
        <section className="emptyShelf" aria-labelledby="first-public-zine">
          <div>
            <h2 id="first-public-zine">No public zines yet</h2>
            <p>
              Start a zine and invite friends with Collaborate. Once all eight
              pages are approved, the host can publish it here.
            </p>
            <div className="row">
              <button className="primary" onClick={create}>
                <PenLine /> Start creating
              </button>
              <a className="btn" href="#samples">
                Browse samples <ArrowRight />
              </a>
            </div>
          </div>
          <svg
            aria-hidden="true"
            viewBox="0 0 300 190"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
          >
            <ellipse
              cx="150"
              cy="165"
              rx="104"
              ry="9"
              fill="currentColor"
              stroke="none"
              opacity=".12"
            />
            <g transform="rotate(-7 150 100)">
              <path
                fill="#ef6842"
                d="M43 49Q104 38 150 68Q191 40 257 49V158Q199 144 150 166Q96 144 43 158Z"
              />
              <path
                fill="#fffaf0"
                d="M52 35Q111 31 150 62Q195 30 248 35V147Q190 137 150 157Q107 136 52 147Z"
              />
              <path d="M150 62V157M74 112Q104 108 128 119M74 126Q93 123 108 128M176 76Q194 65 224 64M176 91Q192 81 210 80" />
              <circle cx="100" cy="75" r="17" fill="#ffbc4c" />
              <path
                d="M21 102Q79 108 103 89T139 96Q176 147 194 119C204 100 223 118 201 124Q228 137 276 106"
                stroke="#d94624"
                strokeWidth="4"
              />
            </g>
            <path d="M137 19V35M129 27H145M259 19L265 9M267 27L281 22M40 32L26 22M49 23L45 12" />
          </svg>
        </section>
      ) : (
        <>
          <div className="stories">
            {!visibleItems.length && (
              <p>No stories match this filter. Try All languages or another theme.</p>
            )}
            {visibleItems.map((v) => (
              <article key={v.id}>
                <a href={"#edition/" + v.id}>
                  <Art book={v.cover} i={0} />
                  <small>
                    {v.theme_tag} ·{" "}
                    {new Date(v.published_at).toLocaleDateString()}
                  </small>
                  <h3>{v.cover.title}</h3>
                </a>
                <p>{v.cover.author}</p>
                <details>
                  <summary>Page credits</summary>
                  {v.credits.map((name, i) => (
                    <div key={i}>
                      {i + 1} · {name || "Contributor"}
                    </div>
                  ))}
                </details>
                <div className="row">
                  <button
                    disabled={busy}
                    aria-label={v.liked ? "Unlike" : "Like"}
                    aria-pressed={v.liked}
                    onClick={() =>
                      !user
                        ? login()
                        : perform(async () => {
                            await api.like(v.id, user.id, v.liked);
                            const u = toggleLike(v.liked, v.likes_count);
                            set(
                              items.map((i) =>
                                i === v
                                  ? {
                                      ...i,
                                      liked: u.liked,
                                      likes_count: u.count,
                                    }
                                  : i,
                              ),
                            );
                          })
                    }
                  >
                    <Heart fill={v.liked ? "currentColor" : "none"} />
                    {v.likes_count}
                  </button>
                  <a className="btn primary" href={"#edition/" + v.id}>
                    Read <ArrowRight />
                  </a>
                  {canPrint(v.share_mode) && (
                    <a className="btn" href={"#edition/" + v.id + "/print"}>
                      Print PDF
                    </a>
                  )}
                  {canWatch(v.share_mode) && (
                    <a className="btn" href={"#edition/" + v.id + "/watch"}>
                      Watch video
                    </a>
                  )}
                  {v.allow_remixes && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        perform(async () => {
                          const d = await api.readEdition(v.id);
                          if (d.allow_remixes) {
                            await start(cloneBook(d.book));
                            await api.countRemix(v.id);
                          }
                        })
                      }
                    >
                      Remix · {v.remix_count}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
          {!items.length && (
            <div className="row">
              <p>
                {offset ? "No more stories." : "No stories match your filters."}
              </p>
              {filtered && (
                <button
                  onClick={() => {
                    tag("");
                    filter("");
                    page(0);
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
          <div className="row">
            {offset > 0 && (
              <button onClick={() => page(offset - 8)}>Previous</button>
            )}
            {items.length === 8 && (
              <button onClick={() => page(offset + 8)}>More stories</button>
            )}
          </div>
        </>
      )}
      <a href="#settings/report">Report an edition or board</a>
    </main>
  );
}
