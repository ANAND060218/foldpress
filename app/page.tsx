"use client";
import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Plus,
  X,
  Copy,
  Trash2,
  PenLine,
  FolderOpen,
  Upload,
  Users,
  LogIn,
  LogOut,
  Check,
  Compass,
  ArrowDown,
  BookMarked,
  Images,
  Cloud,
} from "lucide-react";
import {
  bookSchema,
  createBook,
  cloneBook,
  samples,
  categories,
  covers,
  type Book,
} from "@/lib/book";
import { pageSVG } from "@/lib/art";
import { drafts, go, getRoomLink, clearRoomLink } from "@/lib/storage";
import * as cloud from "@/lib/cloud";
import { Reader } from "./reader";
import { Editor } from "./editor";
import { RoomView } from "./room";
import { Dialog, Art, Brand, err } from "./ui";
import { Shelf } from "./shelf";
import { Personal, CreatorPage, StudioStorage } from "./profiles";
import { InfoPage, type InfoKey } from "./info";
function UserAvatar({ user, size = 24 }: { user: cloud.User; size?: number }) {
  const [broken, setBroken] = useState(false);
  const src =
    !broken &&
    user.image &&
    /^https:\/\/lh\d+\.googleusercontent\.com\//i.test(user.image)
      ? user.image
      : null;
  if (src) {
    return (
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className="avatarImg"
        style={{ width: size, height: size }}
        onError={() => setBroken(true)}
      />
    );
  }
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, lineHeight: `${size}px` }}
    >
      {(user.name || user.email || "U")[0]}
    </span>
  );
}
const PhotoComic = React.lazy(async () => ({
  default: (await import("./photoComic")).PhotoComic,
}));
export default function App() {
  const [route, routeTo] = useState(""),
    [list, setList] = useState<Book[]>([]),
    [user, setUser] = useState<cloud.User | null>(null),
    [ready, started] = useState(false);
  const [auth, sign] = useState(false),
    [creating, create] = useState(false),
    [notice, show] = useState(""),
    [rooms, roomsTo] = useState<cloud.Room[]>([]),
    [remote, remoteTo] = useState<cloud.Edition>(),
    [fail, failure] = useState(""),
    [confirmDelete, setConfirmDelete] = useState<
      | { kind: "draft"; book: Book; room?: cloud.Room }
      | { kind: "room"; room: cloud.Room }
      | null
    >(null),
    [deleting, setDeleting] = useState(false);
  const [tab, id] = route.split("/");
  useEffect(() => {
    const navigate = () => {
      routeTo(location.hash.slice(1));
      if (location.hash !== "#samples") window.scrollTo(0, 0);
      failure("");
      remoteTo(undefined);
    };
    navigate();
    window.addEventListener("hashchange", navigate);
    const local = drafts()
      .then(setList)
      .catch(() =>
        show("Device storage unavailable. Export your work before leaving."),
      );
    const identity = cloud
      .session()
      .then(setUser)
      .catch((e) => show(err(e)));
    Promise.all([
      local,
      Promise.race([
        identity,
        new Promise((resolve) => setTimeout(resolve, 1600)),
      ]),
    ]).finally(() => started(true));
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => show(""), 5500);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    if (tab === "samples") {
      const section = document.getElementById("samples");
      section?.focus({ preventScroll: true });
      section?.scrollIntoView({ block: "start" });
    }
    if (tab === "desk" && user)
      cloud
        .myRooms()
        .then((r) => live && roomsTo(r))
        .catch((e) => show(err(e)));
    if (tab === "edition")
      cloud
        .readEdition(id)
        .then((r) => live && remoteTo(r))
        .catch(() =>
          failure("This edition is unavailable or has been withdrawn."),
        );
    if (tab === "join" && user)
      cloud
        .join(id)
        .then((r) => {
          if (live) go("room/" + r);
        })
        .catch((e) => failure(err(e)));
    if (["room", "join"].includes(tab) && !user) sign(true);
    return () => {
      live = false;
    };
  }, [route, user, ready, tab, id]);
  const save = async (b: Book) => {
    const d = await drafts(b);
    setList(d);
  };
  const start = async (b: Book) => {
    try {
      await save(b);
      create(false);
      go("edit/" + b.id);
    } catch (e) {
      show(err(e));
    }
  };
  const item =
    tab === "edition"
      ? remote?.book
      : [...samples, ...list].find((b) => b.id === id);
  const full = ["edit", "read", "edition", "room"].includes(tab);
  return (
    <>
      {!full && (
        <header className="top shell">
          <Brand />
          <nav aria-label="Main">
            <a
              href="#"
              aria-current={!tab || tab === "samples" ? "page" : undefined}
            >
              <Compass />
              Discover
            </a>
            <a
              href="#shelf"
              aria-current={tab === "shelf" ? "page" : undefined}
            >
              <BookMarked />
              Shelf
            </a>
            <a href="#desk" aria-current={tab === "desk" ? "page" : undefined}>
              <FolderOpen />
              My studio
            </a>
          </nav>
          <div className="row">
            <button
              disabled={!ready}
              className="bare sign"
              onClick={() => sign(true)}
            >
              {user ? (
                <>
                  <UserAvatar key={user.id} user={user} size={24} />
                  <span className="accountName">
                    {user.name && !user.name.includes("@")
                      ? user.name
                      : "Account"}
                  </span>
                </>
              ) : (
                <>Sign in</>
              )}
            </button>
            <button
              className="primary"
              disabled={!ready}
              onClick={() => create(true)}
            >
              <Plus />
              Create<span> a zine</span>
            </button>
          </div>
        </header>
      )}
      {!ready ? (
        <main className="loading">Opening FoldPress…</main>
      ) : fail ? (
        <Empty text={fail} />
      ) : tab === "shelf" ? (
        <Shelf
          create={() => create(true)}
          user={user}
          login={() => sign(true)}
          start={start}
          notify={show}
        />
      ) : tab === "profile" ? (
        <CreatorPage key={id} slug={id} />
      ) : tab === "settings" ? (
        user ? (
          <Personal
            key={user.id + id}
            user={user}
            report={id === "report"}
            notify={show}
          />
        ) : (
          <Empty text="Sign in for account settings or to make a private request.">
            <button onClick={() => sign(true)}>Sign in</button>
          </Empty>
        )
      ) : tab === "room" && user ? (
        <RoomView key={id} id={id} user={user} notify={show} local={start} />
      ) : tab === "room" || tab === "join" ? (
        <Empty
          text={
            user
              ? "Joining the studio…"
              : "Sign in to access the private studio."
          }
        >
          {!user && <button onClick={() => sign(true)}>Sign in</button>}
        </Empty>
      ) : tab === "edit" && item ? (
        <Editor
          key={item.id}
          initial={item}
          save={save}
          user={user}
          login={() => sign(true)}
          notify={show}
        />
      ) : tab === "edition" || tab === "read" ? (
        item ? (
          <Reader
            key={route}
            edition={tab === "edition" ? remote : undefined}
            intent={route.split("/")[2]}
            book={item}
            back={list.some((d) => d.id === id) ? "edit/" + id : ""}
            remix={
              tab === "edition" &&
              remote?.visibility === "public" &&
              remote.allow_remixes
                ? async () => {
                    await start(cloneBook(item));
                    cloud
                      .countRemix(id)
                      .catch(() => show("Remix saved. Counting unavailable."));
                  }
                : samples.some((s) => s.id === id)
                  ? () => start(cloneBook(item))
                  : undefined
            }
            notify={show}
          />
        ) : tab === "edition" ? (
          <main className="loading">Opening the book…</main>
        ) : (
          <Empty text="Book not found." />
        )
      ) : tab === "desk" ? (
        <main className="shell desk">
          <div className="row spread">
            <div>
              <span className="eyebrow">Your workspace</span>
              <h1>My studio</h1>
            </div>
            <label className="btn">
              <Upload />
              Import project
              <input
                hidden
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f)
                    try {
                      if (f.size > 10e6) throw Error();
                      await start(
                        cloneBook(bookSchema.parse(JSON.parse(await f.text()))),
                      );
                    } catch {
                      show("Choose a valid FoldPress project under 10 MB.");
                    }
                }}
              />
            </label>
          </div>
          <h2>On this device</h2>
          <StudioStorage books={list} />
          <p className="muted">
            Drafts stay in this browser, even when you sign out. Download a
            project for backup.
          </p>
          <section className="grid">
            <button className="newcard" onClick={() => create(true)}>
              <Plus />
              Start a zine
            </button>
            {list.map((b) => (
              <article key={b.id}>
                <a href={"#edit/" + b.id}>
                  <Art book={b} />
                  <h3>{b.title}</h3>
                </a>
                <div className="row">
                  <a
                    className="btn icon"
                    href={"#read/" + b.id}
                    aria-label="Read draft"
                  >
                    <BookOpen />
                  </a>
                  <button title="Duplicate" onClick={() => start(cloneBook(b))}>
                    <Copy />
                  </button>
                  <button
                    title="Delete"
                    onClick={() => {
                      const linkedId = getRoomLink(b.id);
                      const norm = b.title.trim().toLowerCase();
                      const match =
                        rooms.find((r) => linkedId && r.id === linkedId) ||
                        rooms.find(
                          (r) => r.info.title.trim().toLowerCase() === norm,
                        );
                      setConfirmDelete({
                        kind: "draft",
                        book: b,
                        room: match,
                      });
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              </article>
            ))}
          </section>
          <h2>
            <Users /> Shared issues
          </h2>
          {!user ? (
            <button onClick={() => sign(true)}>
              Sign in to collaborate <LogIn />
            </button>
          ) : rooms.length ? (
            rooms.map((r) => (
              <div className="roomRow" key={r.id}>
                <a className="roomList" href={"#room/" + r.id}>
                  <Users />
                  {r.info.title}
                  <span>{r.owner_id === user.id ? "Host" : "Contributor"}</span>
                  <ArrowUpRight />
                </a>
                {r.owner_id === user.id && (
                  <button
                    className="roomDel"
                    title="Delete shared room"
                    aria-label={"Delete shared room " + r.info.title}
                    onClick={() => setConfirmDelete({ kind: "room", room: r })}
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
            ))
          ) : (
            <p>Open a draft and select Collaborate to start a room.</p>
          )}
        </main>
      ) : ["about", "privacy", "terms", "help"].includes(tab) ? (
        <InfoPage page={tab as InfoKey} />
      ) : (
        <Home create={() => create(true)} />
      )}
      {!full && (
        <footer className="shell row spread">
          <Brand />
          <nav className="footerLinks" aria-label="Information">
            {user && <a href="#settings">Settings</a>}
            <a href="#about">About</a>
            <a href="#help">Help</a>
            <a href="#privacy">Privacy</a>
            <a href="#terms">Terms</a>
          </nav>
          <span>Made for small presses & big imaginations.</span>
        </footer>
      )}
      {creating && (
        <NewBook
          blind={async (title, author) => {
            if (!user) {
              sign(true);
              return;
            }
            const book = createBook(title || "Blind relay", author);
            book.relay = "blind";
            book.pages[0].layout = 4;
            const id = await cloud.createRoom(book);
            create(false);
            go("room/" + id);
          }}
          logged={!!user}
          close={() => create(false)}
          start={start}
          show={show}
        />
      )}
      {auth && (
        <Account
          user={user}
          close={() => sign(false)}
          update={(u) => {
            sign(false);
            roomsTo([]);
            setUser(u);
            if (!u && tab === "room") go("desk");
          }}
        />
      )}
      {confirmDelete && (
        <Dialog
          title={
            confirmDelete.kind === "room"
              ? 'Delete "' + confirmDelete.room.info.title + '"?'
              : 'Delete "' + confirmDelete.book.title + '"?'
          }
          close={() => !deleting && setConfirmDelete(null)}
        >
          {confirmDelete.kind === "room" ? (
            <>
              <p>
                This permanently deletes this shared room, all 8 pages,
                messages, and any published editions for everyone. Only you (the
                creator) can delete it.
              </p>
              <div className="deleteActions">
                <button
                  className="danger"
                  disabled={deleting}
                  onClick={async () => {
                    setDeleting(true);
                    try {
                      await cloud.deleteRoom(confirmDelete.room.id);
                      clearRoomLink("", confirmDelete.room.id);
                      roomsTo((prev) =>
                        prev.filter((x) => x.id !== confirmDelete.room.id),
                      );
                      setConfirmDelete(null);
                      show("Shared room deleted.");
                    } catch (e) {
                      show(err(e));
                    } finally {
                      setDeleting(false);
                    }
                  }}
                >
                  {deleting ? "Deleting…" : "Delete shared room"}
                </button>
                <button
                  disabled={deleting}
                  onClick={() => setConfirmDelete(null)}
                >
                  Cancel
                </button>
              </div>
            </>
          ) : confirmDelete.room &&
            user &&
            confirmDelete.room.owner_id === user.id ? (
            <>
              <p>
                This zine is also in a shared room you created (
                <strong>{confirmDelete.room.info.title}</strong>). Remove it
                from the shared room too? Deleting the shared room removes all 8
                pages, messages, and published editions for everyone.
              </p>
              <div className="deleteActions">
                <button
                  className="danger"
                  disabled={deleting}
                  onClick={async () => {
                    setDeleting(true);
                    try {
                      await cloud.deleteRoom(confirmDelete.room!.id);
                      clearRoomLink(
                        confirmDelete.book.id,
                        confirmDelete.room!.id,
                      );
                      roomsTo((prev) =>
                        prev.filter((x) => x.id !== confirmDelete.room!.id),
                      );
                      setList(await drafts(confirmDelete.book.id));
                      setConfirmDelete(null);
                      show("Deleted local copy and shared room.");
                    } catch (e) {
                      show(err(e));
                    } finally {
                      setDeleting(false);
                    }
                  }}
                >
                  {deleting ? "Deleting…" : "Delete local + shared room"}
                </button>
                <button
                  disabled={deleting}
                  onClick={async () => {
                    setDeleting(true);
                    try {
                      setList(await drafts(confirmDelete.book.id));
                      setConfirmDelete(null);
                      show("Deleted local copy only. Shared room kept.");
                    } catch (e) {
                      show(err(e));
                    } finally {
                      setDeleting(false);
                    }
                  }}
                >
                  Delete local copy only
                </button>
                <button
                  disabled={deleting}
                  onClick={() => setConfirmDelete(null)}
                >
                  Cancel
                </button>
              </div>
            </>
          ) : confirmDelete.room ? (
            <>
              <p>
                This zine is in a shared room (
                <strong>{confirmDelete.room.info.title}</strong>). Only the
                creator can delete the shared room — you can only remove your
                local copy from this device.
              </p>
              <div className="deleteActions">
                <button
                  className="danger"
                  disabled={deleting}
                  onClick={async () => {
                    setDeleting(true);
                    try {
                      clearRoomLink(confirmDelete.book.id);
                      setList(await drafts(confirmDelete.book.id));
                      setConfirmDelete(null);
                      show("Deleted local copy on this device.");
                    } catch (e) {
                      show(err(e));
                    } finally {
                      setDeleting(false);
                    }
                  }}
                >
                  Delete local copy
                </button>
                <button
                  disabled={deleting}
                  onClick={() => setConfirmDelete(null)}
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                Delete this device copy of{" "}
                <strong>{confirmDelete.book.title}</strong>? This cannot be
                undone.
              </p>
              <div className="deleteActions">
                <button
                  className="danger"
                  disabled={deleting}
                  onClick={async () => {
                    setDeleting(true);
                    try {
                      clearRoomLink(confirmDelete.book.id);
                      setList(await drafts(confirmDelete.book.id));
                      setConfirmDelete(null);
                      show("Draft deleted.");
                    } catch (e) {
                      show(err(e));
                    } finally {
                      setDeleting(false);
                    }
                  }}
                >
                  Delete local copy
                </button>
                <button
                  disabled={deleting}
                  onClick={() => setConfirmDelete(null)}
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
      {notice && (
        <button className="toast" role="status" onClick={() => show("")}>
          {notice}
          <X />
        </button>
      )}
    </>
  );
}
function Empty({
  text,
  children,
}: {
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <main className="loading">
      <Brand />
      <p>{text}</p>
      {children}
      <a href="#desk">Back to studio</a>
    </main>
  );
}
function Home({ create }: { create: () => void }) {
  const [pick, pickTo] = useState(0),
    [filter, set] = useState("All");
  const b = samples[pick];
  return (
    <main className="shell">
      <section className="hero">
        <div className="intro">
          <div className="eyebrow">
            <span className="lineMark" />
            Independent zine studio
          </div>
          <h1>
            Little books.
            <br />
            <em>Big stories.</em>
          </h1>
          <p>
            Make an eight-page zine with friends. Read it online, or fold a
            single sheet into a pocket book.
          </p>
          <div className="row">
            <button className="primary large" onClick={create}>
              <PenLine />
              Start creating
            </button>
            <a className="btn bare large" href="#samples">
              Browse samples <ArrowDown />
            </a>
          </div>
        </div>
        <div className="feature">
          <svg className="doodles" viewBox="0 0 560 400" aria-hidden="true">
            <g
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
            >
              <path d="M110 78l-33-12m40-1L95 37m39 22l-9-33M435 266q80-138 79-6q-2 39-30 22t-9-32q33-23 67 115" />
              <path d="M78 246q-40 63 41 78l-11-15m11 15l-23 6" />
            </g>
          </svg>
          <a
            key={b.id}
            href={"#read/" + b.id}
            className="heroBook"
            aria-label={"Read " + b.title}
          >
            <Art book={b} />
          </a>
          <div className="scribble">Open me!</div>
          <div className="changer row">
            <button
              className="circle"
              aria-label="Previous featured zine"
              onClick={() => pickTo((pick + 4) % 5)}
            >
              <ArrowLeft />
            </button>
            <span>0{pick + 1} / 05</span>
            <button
              className="circle"
              aria-label="Next featured zine"
              onClick={() => pickTo((pick + 1) % 5)}
            >
              <ArrowRight />
            </button>
          </div>
        </div>
      </section>
      <section id="samples" aria-labelledby="samples-title" tabIndex={-1}>
        <div className="row spread sampleHead">
          <h2 id="samples-title">Sample zines</h2>
          <span className="eyebrow">Read or remix</span>
        </div>
        <div className="filters row">
          {["All", ...categories].map((f) => (
            <button key={f} aria-pressed={filter === f} onClick={() => set(f)}>
              {f}
            </button>
          ))}
        </div>
        <div className="grid">
          {samples.map((b, i) =>
            filter === "All" || filter === categories[i] ? (
              <article key={b.id}>
                <a href={"#read/" + b.id}>
                  <div className={"plinth tone" + i}>
                    <Art book={b} />
                    <span className="openIcon">
                      <ArrowUpRight />
                    </span>
                  </div>
                  <h3>{b.title}</h3>
                  <p>{b.author}</p>
                </a>
              </article>
            ) : null,
          )}
        </div>
      </section>
    </main>
  );
}
type NewProps = {
  blind: (title: string, author: string) => Promise<void>;
  logged: boolean;
  close: () => void;
  start: (b: Book) => void;
  show: (s: string) => void;
};
function NewBook({ close, start, blind, logged }: NewProps) {
  const [joining, wait] = useState(false),
    [problem, fail] = useState("");
  const names = (form: HTMLFormElement) => {
    const data = new FormData(form);
    return [
      String(data.get("title")).trim(),
      String(data.get("author")).trim(),
    ];
  };
  const [index, set] = useState(-1),
    [comic, setComic] = useState(false),
    [connected, link] = useState(true);
  if (comic)
    return (
      <Dialog title="Photo comic" close={close}>
        <React.Suspense fallback={<p>Opening the photo studio…</p>}>
          <PhotoComic start={start} />
        </React.Suspense>
      </Dialog>
    );
  return (
    <Dialog title="Create a zine" close={close}>
      <button className="fc-entry" onClick={() => setComic(true)}>
        <Images /> Turn photos into a comic <ArrowRight />
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            title = String(f.get("title")).trim() || "Untitled",
            author = String(f.get("author")).trim();
          const b =
            index === -1
              ? createBook(title, author)
              : cloneBook(samples[index]);
          start({ ...b, title, author, connected });
        }}
      >
        <label>
          Title
          <input
            name="title"
            maxLength={64}
            autoFocus
            placeholder="The things we keep"
          />
        </label>
        <label>
          Creator or collective
          <input name="author" maxLength={36} placeholder="Your pen name" />
        </label>
        <details className="relays" open>
          <summary>Make a relay</summary>
          <div className="row">
            <button
              type="button"
              onClick={(e) => {
                const [title, author] = names(e.currentTarget.form!);
                const b = createBook(title || "Pass the Line", author);
                b.pages[0].layout = 4;
                b.relay = "pass";
                start(b);
              }}
            >
              Pass the Line
            </button>
            <button
              type="button"
              disabled={joining}
              onClick={async (e) => {
                const [title, author] = names(e.currentTarget.form!);
                wait(true);
                try {
                  await blind(title, author);
                } catch (e) {
                  fail(err(e));
                } finally {
                  wait(false);
                }
              }}
            >
              Blind Relay
            </button>
          </div>
          <p>
            Pass one device or invite artists to a blind room.{" "}
            {logged ? "" : "Sign in for Blind Relay. "}Both start blank. Other
            artists see your page after all eight approvals.
          </p>
          {problem && <p role="alert">{problem}</p>}
        </details>
        <label>Starting point</label>
        <div className="starts">
          {["Blank", ...covers.slice(0, 5)].map((name, i) => (
            <button
              type="button"
              key={name}
              aria-pressed={index === i - 1}
              onClick={() => set(i - 1)}
            >
              {i ? <Art book={samples[i - 1]} /> : <Plus />}
              {name}
            </button>
          ))}
        </div>
        <div className="row">
          <button
            type="button"
            aria-pressed={connected}
            onClick={() => link(true)}
          >
            Connected 8-Page Line
          </button>
          <button
            type="button"
            aria-pressed={!connected}
            onClick={() => link(false)}
          >
            Free Book (no line)
          </button>
        </div>
        <p className="muted">
          {index < 0
            ? "Start with an illustrated cover and seven empty pages."
            : "Remix a sample issue with editable captions and artwork."}{" "}
          Saved on this device.
        </p>
        <button className="primary wide">
          Open editor <ArrowRight />
        </button>
      </form>
    </Dialog>
  );
}
function Account({
  user,
  close,
  update,
}: {
  user: cloud.User | null;
  close: () => void;
  update: (u: cloud.User | null) => void;
}) {
  const [register, mode] = useState(false),
    [msg, set] = useState(""),
    [busy, wait] = useState(false);
  return (
    <Dialog
      title={user ? "Your account" : register ? "Join FoldPress" : "Sign in"}
      close={close}
    >
      {user ? (
        <>
          <div className="row">
            <UserAvatar key={user.id} user={user} size={44} />
            <div>
              <strong>{user.name || "Account"}</strong>
              <p className="muted" style={{ margin: 0 }}>
                Signed in
              </p>
            </div>
          </div>
          <div className="row" style={{ marginTop: 12, marginBottom: 8 }}>
            <a className="btn primary wide" href="#settings" onClick={close}>
              Creator settings
            </a>
          </div>
          <p className="muted" style={{ fontSize: 13 }}>
            Your photo is private unless you opt in.{" "}
            <a href="#privacy" onClick={close}>
              Privacy
            </a>{" "}
            ·{" "}
            <a href="#terms" onClick={close}>
              Terms
            </a>
          </p>
          <button
            onClick={async () => {
              await cloud.backend?.auth.signOut();
              update(null);
            }}
          >
            Sign out <LogOut />
          </button>
        </>
      ) : !cloud.backend ? (
        <p>
          This copy is running offline. Your books, recordings and exports work
          here. Open the live FoldPress site to sign in and collaborate.
        </p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            wait(true);
            set("");
            try {
              const u = await cloud.identify(
                String(d.get("email")).trim(),
                String(d.get("password")),
                register ? String(d.get("name")).trim() : undefined,
              );
              if (u) update(u);
              else {
                set("Check your email for a verification link, then sign in.");
                mode(false);
              }
            } catch (e) {
              set(err(e));
            } finally {
              wait(false);
            }
          }}
        >
          <p className="muted">
            Your account is used for collaboration. Google can share your name,
            email and photo.{" "}
            <a href="#privacy" onClick={close}>
              Privacy
            </a>{" "}
            ·{" "}
            <a href="#terms" onClick={close}>
              Terms
            </a>
          </p>
          {!register && process.env.NEXT_PUBLIC_GOOGLE === "on" && (
            <button
              type="button"
              className="wide googleLogin"
              disabled={busy}
              onClick={async () => {
                wait(true);
                try {
                  const result = await cloud.backend!.auth.signIn.social({
                    provider: "google",
                    callbackURL:
                      location.origin + location.pathname + location.hash,
                  });
                  if (result.error || !result.data?.url)
                    throw Error(
                      "Google sign-in is unavailable. Use email to continue.",
                    );
                  location.assign(result.data.url);
                } catch (e) {
                  set(err(e));
                  wait(false);
                }
              }}
            >
              <img
                src="/google-sign-in.png"
                width="180"
                height="40"
                alt="Sign in with Google"
              />
            </button>
          )}
          {register && (
            <label>
              Display name
              <input name="name" maxLength={32} required pattern=".*\S.*" />
            </label>
          )}
          <label>
            Email
            <input type="email" name="email" required autoComplete="email" />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              required
              minLength={8}
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
          <button disabled={busy} className="primary wide">
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
          </button>
          <button
            className="bare wide"
            type="button"
            onClick={() => {
              mode(!register);
              set("");
            }}
          >
            {register ? "Already registered? Sign in" : "Create an account"}
          </button>
          {msg && <p role="alert">{msg}</p>}
        </form>
      )}
    </Dialog>
  );
}
