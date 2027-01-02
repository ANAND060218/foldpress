"use client";
import { useState, useEffect } from "react";
import * as api from "@/lib/cloud";
import { download, drafts } from "@/lib/storage";
import { type Book } from "@/lib/book";
export function CreatorPage({ slug }: { slug: string }) {
  const [p, set] = useState<api.Creator | null>(),
    [fail, error] = useState(false);
  useEffect(() => {
    api
      .creator(slug)
      .then(set)
      .catch(() => error(true));
  }, [slug]);
  if (!p)
    return (
      <main className="shell loading">
        {fail
          ? "Could not load this profile."
          : p === null
            ? "This profile is private or unavailable."
            : "Opening profile…"}
        <a href="#shelf">Back to shelf</a>
      </main>
    );
  return (
    <main className="shell community">
      <a href="#shelf">← Back to shelf</a>
      <div className="profileHead">
        {p.avatar && (
          <img
            src={p.avatar}
            alt=""
            width={72}
            height={72}
            referrerPolicy="no-referrer"
          />
        )}
        <small>@{p.handle}</small>
        <h1>{p.display_name}</h1>
        <p>{p.short_bio}</p>
        <div className="row">
          {p.likes !== null && <strong>♥ {p.likes} received</strong>}
          {p.badges.map((b) => (
            <span className="medal" key={b}>
              {b}
            </span>
          ))}
        </div>
      </div>
      {[true, false].map((h) => (
        <section key={String(h)}>
          <h2>{h ? "Published stories" : "Contributions"}</h2>
          {p.stories
            .filter((s) => s.host === h)
            .map((s) => (
              <a className="roomList" key={s.id} href={"#edition/" + s.id}>
                {s.title} ↗
              </a>
            ))}
          {!p.stories.some((s) => s.host === h) && <p>No public issues yet.</p>}
        </section>
      ))}
    </main>
  );
}
export function StudioStorage({ books }: { books: Book[] }) {
  const [estimate, set] = useState<StorageEstimate>();
  useEffect(() => {
    navigator.storage
      ?.estimate?.()
      .then(set)
      .catch(() => {});
  }, [books]);
  const mb = (x: number) => (x / 1e6).toFixed(2) + " MB";
  return (
    <details className="sizeCard">
      <summary>
        {books.length} drafts ·{" "}
        {mb(books.reduce((n, b) => n + new Blob([JSON.stringify(b)]).size, 0))}{" "}
        of project data
      </summary>
      <p>
        Includes embedded photos and recordings.{" "}
        {estimate?.quota
          ? "The browser estimates " +
            mb(estimate.usage || 0) +
            " used by this site including caches, with a quota of " +
            mb(estimate.quota) +
            "."
          : ""}{" "}
        Cloud rooms are separate. Save backups before clearing browser data.
      </p>
    </details>
  );
}
function slugHandle(name: string, fallback = "creator") {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  const base = /^[a-z]/.test(cleaned) ? cleaned : "u-" + cleaned;
  return (base.length >= 3 ? base : fallback).slice(0, 30);
}
export function Personal({
  user,
  report,
  notify,
}: {
  user: api.User;
  report: boolean;
  notify: (s: string) => void;
}) {
  const [profile, set] = useState(api.defaults),
    [ready, load] = useState(false),
    [list, show] = useState<Awaited<ReturnType<typeof api.myPublications>>>([]),
    [pending, requests] = useState<Awaited<ReturnType<typeof api.requests>>>(
      [],
    ),
    [kind, change] = useState(report ? "report" : "data"),
    [text, type] = useState(""),
    [busy, wait] = useState(false),
    [msg, say] = useState("");
  const photo =
    user.image &&
    /^https:\/\/lh\d+\.googleusercontent\.com\/[a-zA-Z0-9/_=.-]+$/.test(
      user.image,
    )
      ? user.image
      : null;
  const accountName =
    user.name && !user.name.includes("@") ? user.name.trim() : "";
  function refresh() {
    return Promise.all([
      api.mySettings(),
      api.myPublications(),
      api.requests(),
    ]).then(([s, p, r]) => {
      const display_name =
        s.display_name && s.display_name !== "Member"
          ? s.display_name
          : accountName || s.display_name;
      const handle =
        s.handle || slugHandle(display_name || accountName || user.id.slice(0, 6));
      set({ ...s, display_name, handle });
      show(p);
      requests(r);
      load(true);
    });
  }
  useEffect(() => {
    refresh().catch(() =>
      say("Could not open account settings. Reload to retry."),
    );
  }, []);
  useEffect(() => {
    if (ready && report) document.getElementById("requests")?.scrollIntoView();
  }, [ready, report]);
  async function act(job: () => Promise<void>) {
    if (busy) return;
    wait(true);
    say("");
    try {
      await job();
    } catch (e) {
      say(
        e instanceof Error && e.message
          ? "Could not save: " + e.message
          : "Could not save. Choose a unique handle (3–30 lowercase letters, numbers, or hyphens).",
      );
    } finally {
      wait(false);
    }
  }
  const visible = profile.profile_visibility === "public";
  return (
    <main className="shell community prefs">
      <small>Creator account</small>
      <h1>Settings</h1>
      {msg && <p role="alert">{msg}</p>}
      {ready && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act(async () => {
                await api.saveSettings({
                  ...profile,
                  show_avatar_publicly:
                    visible && !!photo && profile.show_avatar_publicly,
                  avatar:
                    visible && profile.show_avatar_publicly ? photo : null,
                });
                await refresh();
                notify("Profile saved");
              });
            }}
          >
            <h2>Your pen name</h2>
            <label>
              Display name
              <input
                required
                placeholder="e.g. Anand"
                value={profile.display_name}
                maxLength={40}
                pattern="[^@]+"
                onChange={(e) => {
                  const display_name = e.target.value;
                  set((prev) => ({
                    ...prev,
                    display_name,
                    handle:
                      prev.handle && prev.handle !== slugHandle(prev.display_name)
                        ? prev.handle
                        : slugHandle(display_name, prev.handle),
                  }));
                }}
              />
            </label>
            <label>
              Handle (public URL name)
              <input
                required
                value={profile.handle}
                placeholder="auto-filled from display name"
                maxLength={30}
                pattern={"[a-z][a-z0-9\\-]{2,29}"}
                onChange={(e) =>
                  set({
                    ...profile,
                    handle: e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9-]+/g, "-")
                      .replace(/^-+/, ""),
                  })
                }
              />
            </label>
            <small>
              Used for your public link <code>#profile/{profile.handle || "your-name"}</code>{" "}
              (3–30 lowercase letters, numbers, or hyphens — auto-filled from your display name).
            </small>
            <label>
              Short bio · {profile.short_bio.length}/160
              <textarea
                maxLength={160}
                value={profile.short_bio}
                onChange={(e) => set({ ...profile, short_bio: e.target.value })}
              />
            </label>
            <label className="tick">
              <input
                type="checkbox"
                checked={visible}
                onChange={(e) =>
                  set({
                    ...profile,
                    profile_visibility: e.target.checked ? "public" : "private",
                    show_avatar_publicly: false,
                  })
                }
              />
              Public creator profile
            </label>
            <label className="tick">
              <input
                disabled={!visible}
                type="checkbox"
                checked={profile.show_likes_count}
                onChange={(e) =>
                  set({ ...profile, show_likes_count: e.target.checked })
                }
              />
              Show total likes on my profile
            </label>
            {photo && (
              <label className="tick">
                <input
                  type="checkbox"
                  disabled={!visible}
                  checked={profile.show_avatar_publicly}
                  onChange={(e) =>
                    set({ ...profile, show_avatar_publicly: e.target.checked })
                  }
                />
                Share my Google photo on my public profile
              </label>
            )}
            <label className="tick">
              <input
                type="checkbox"
                checked={profile.allow_remixes_default}
                onChange={(e) =>
                  set({ ...profile, allow_remixes_default: e.target.checked })
                }
              />
              Allow remixes on new public stories by default
            </label>
            <p className="muted">
              Public profiles list credited collaborations and earned badges.
              Making the profile private hides the listing. Printed credits stay
              in released editions.
            </p>
            <div className="row">
              <button disabled={busy} className="primary">
                Save profile
              </button>
              {visible && profile.handle && (
                <a href={"#profile/" + profile.handle}>View profile ↗</a>
              )}
            </div>
          </form>
          <section>
            <h2>Your editions</h2>
            {!list.length && <p>No published editions yet.</p>}
            {list.map((v) => (
              <div key={v.id} className="row spread">
                <a href={"#edition/" + v.id}>
                  {v.title} · {v.visibility}
                </a>
                <button
                  disabled={busy}
                  onClick={() =>
                    confirm(
                      "Withdraw this edition? Existing downloads will remain.",
                    ) &&
                    act(async () => {
                      await api.withdraw(v.id);
                      show(list.filter((s) => s.id !== v.id));
                    })
                  }
                >
                  Withdraw
                </button>
              </div>
            ))}
          </section>
          <section>
            <h2>Back up your work</h2>
            <p>
              Contains this browser’s drafts, your visible cloud pages and
              versions, notes, likes, settings, requests and publication list.
              Keep it private. Download individual projects from the editor to
              import them again.
            </p>
            <button
              disabled={busy}
              onClick={() =>
                act(async () => {
                  const data = {
                    cloud: await api.backup(user.id),
                    drafts: await drafts(),
                  };
                  download(
                    new Blob([JSON.stringify(data)], {
                      type: "application/json",
                    }),
                    "FoldPress-backup.json",
                  );
                })
              }
            >
              Download data backup
            </button>
          </section>
          <section id="requests">
            <h2>Privacy &amp; reports</h2>
            <p>
              For account deletion, back up your work, withdraw your releases
              and send a deletion request. Requests enter a private queue for
              manual review. Sending a request does not delete data immediately.
              Delete local copies separately in My studio.
            </p>
            <label>
              Request
              <select value={kind} onChange={(e) => change(e.target.value)}>
                <option value="data">Data question</option>
                <option value="report">Report content</option>
                <option value="deletion">Delete my account</option>
              </select>
            </label>
            {pending.some((p) => p.kind === kind) ? (
              <>
                <p>Request received. Awaiting manual review.</p>
                <button
                  onClick={() =>
                    act(async () => {
                      await api.cancelRequest(kind);
                      requests(await api.requests());
                    })
                  }
                >
                  Cancel request
                </button>
              </>
            ) : (
              <>
                <label>
                  Details
                  <textarea
                    value={text}
                    onChange={(e) => type(e.target.value)}
                    maxLength={400}
                    placeholder="Include an edition link or board prompt. Never include passwords or invitation links."
                  />
                </label>
                <button
                  disabled={!text.trim() || busy}
                  onClick={() =>
                    act(async () => {
                      await api.request(kind, text.trim());
                      type("");
                      requests(await api.requests());
                      notify("Request recorded");
                    })
                  }
                >
                  Send private request
                </button>
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}
