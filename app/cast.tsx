import { useEffect, useState } from "react";
import { Dialog } from "./ui";
import { type Layer } from "@/lib/book";
import {
  castName,
  finishes,
  place,
  presets,
  putInCast,
  tags,
  type Entry,
  type Tag,
  type Finish,
} from "@/lib/cast";
import { makePreset } from "@/lib/castImage";
import { drawLayer } from "@/lib/art";

type Notify = (s: string) => void;
const error = (e: unknown) =>
  e instanceof Error ? e.message : "Could not update My cast.";
export function useCast() {
  const [saved, refresh] = useState<Entry[]>([]),
    [failure, fail] = useState("");
  useEffect(() => {
    let active = true;
    presets()
      .then((v) => {
        if (active) refresh(v);
      })
      .catch(() => {
        if (active) fail("My cast needs local device storage.");
      });
    return () => {
      active = false;
    };
  }, []);
  return { saved, refresh, failure };
}
function Portrait({ value }: { value: Pick<Entry, "thumb" | "item"> }) {
  if (value.thumb) return <img alt="" src={value.thumb} />;
  const v = place(
    { ...value, tag: "Object", name: "Preview", finish: "Original" },
    0,
    0,
    100,
  );
  return (
    <svg
      aria-hidden="true"
      viewBox="-2 -2 104 104"
      dangerouslySetInnerHTML={{ __html: drawLayer(v) }}
    />
  );
}
export function MyCast({
  saved,
  refresh,
  remote,
  add,
  notify,
}: {
  saved: Entry[];
  refresh: (v: Entry[]) => void;
  remote: boolean;
  add: (l: Layer) => void;
  notify: Notify;
}) {
  const [selected, select] = useState<Entry>(),
    [name, set] = useState(""),
    [tag, choose] = useState<Tag>("Person"),
    [msg, say] = useState("");
  async function change(entry: Entry, remove = false) {
    if (
      remove &&
      !confirm(
        "Remove " +
          entry.name +
          " from this device? Placed copies will remain.",
      )
    )
      return;
    if (!remove && !castName.safeParse(name).success)
      return say(
        "Enter a name of 1–25 characters without @ or angle brackets.",
      );
    try {
      const next = await presets((rows) => {
        const current = rows.find(
          (v) => v.item.id === entry.item.id && v.name === entry.name,
        );
        if (!current)
          throw Error("This item changed in another tab. Reopen Shapes.");
        return remove
          ? rows.filter((v) => v !== current)
          : putInCast(
              rows,
              {
                ...current,
                name: name.trim(),
                tag,
                item: { ...current.item, role: name.trim() },
              },
              current.name,
            );
      });
      refresh(next);
      select(undefined);
      notify(remove ? "Removed from My cast." : "Preset updated.");
    } catch (e) {
      if (remove) notify(error(e));
      else say(error(e));
    }
  }
  return (
    <>
      <div className="castGrid">
        {saved.map((entry) => (
          <div key={entry.name}>
            <button
              className="castPortrait"
              title={"Insert " + entry.name}
              aria-label={entry.name}
              onClick={() => {
                if (
                  remote &&
                  entry.item.kind === "photo" &&
                  !confirm(
                    "Add this image to the shared page? Saving the page will share this copy with room members.",
                  )
                )
                  return;
                add(place(entry));
              }}
            >
              <Portrait value={entry} />
              <strong>{entry.name}</strong>
              <small>{entry.tag}</small>
            </button>
            <div className="castActions">
              <button
                onClick={() => {
                  select(entry);
                  set(entry.name);
                  choose(entry.tag);
                  say("");
                }}
              >
                Rename
              </button>
              <button onClick={() => change(entry, true)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
      {selected && (
        <Dialog title="Edit cast member" close={() => select(undefined)}>
          <label>
            Cast name
            <input
              value={name}
              maxLength={25}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <label>
            Tag
            <select value={tag} onChange={(e) => choose(e.target.value as Tag)}>
              {tags.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <p role="alert">{msg}</p>
          <button className="primary" onClick={() => change(selected)}>
            Save changes
          </button>
        </Dialog>
      )}
      <small>
        On this device · {saved.length}/48 saved. Existing pages keep their own
        copies.
      </small>
    </>
  );
}
export async function saveCharacter(l: Layer) {
  const name = l.role?.trim() || l.asset!;
  if (!castName.safeParse(name).success)
    throw Error("Use a short speaker name without @ or angle brackets.");
  const entry: Entry = {
    name,
    tag: "Person",
    finish: "Original",
    item: { ...l, id: crypto.randomUUID(), role: name, src: undefined },
  };
  await presets((rows) => {
    const old = rows.find((v) => v.name === name);
    if (old && old.item.asset !== l.asset)
      throw Error("Name in use. Choose a different speaker name.");
    return putInCast(rows, entry, name);
  });
  return name;
}
export function CastSave({ l, notify }: { l: Layer; notify: Notify }) {
  const [open, show] = useState(false),
    [name, set] = useState(l.role || l.asset || l.stamp || ""),
    [tag, choose] = useState<Tag>(l.kind === "photo" ? "Person" : "Object"),
    [finish, style] = useState<Finish>("Original"),
    [draft, preview] = useState<Pick<Entry, "thumb" | "item">>(),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    preview(undefined);
    say("");
    makePreset(l, finish)
      .then((v) => {
        if (active) preview(v);
      })
      .catch(() => {
        if (active) say("Could not prepare this image. Try a smaller photo.");
      });
    return () => {
      active = false;
    };
  }, [l, finish, open]);
  async function save() {
    if (!draft) return;
    if (!castName.safeParse(name).success)
      return say(
        "Choose a name of 1–25 characters without @ or angle brackets.",
      );
    wait(true);
    try {
      await presets((rows) =>
        putInCast(rows, {
          name: name.trim(),
          tag,
          finish,
          ...draft,
          item: { ...draft.item, id: crypto.randomUUID(), role: name.trim() },
        }),
      );
      show(false);
      notify("Saved to Shapes → My cast on this device.");
    } catch (e) {
      say(error(e));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button onClick={() => show(true)}>Save to cast</button>
      {open && (
        <Dialog title="Save to My cast" close={() => show(false)}>
          <div className="castForm">
            <div className="castExample">
              {draft ? (
                <Portrait value={draft} />
              ) : msg ? (
                "Try another finish"
              ) : (
                "Preparing…"
              )}
            </div>
            <label>
              Cast name
              <input
                value={name}
                placeholder="Milo, my cat"
                maxLength={25}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <label>
              Cast tag
              <select
                value={tag}
                onChange={(e) => choose(e.target.value as Tag)}
              >
                {tags.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Avatar finish
              <select
                value={finish}
                onChange={(e) => style(e.target.value as Finish)}
              >
                {finishes.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <small>
              Stored only on this device. Anyone using this browser profile can
              see your cast. Sharing a page includes its placed artwork.
            </small>
            {msg && <p role="alert">{msg}</p>}
            <button
              className="primary"
              disabled={!draft || busy || !name.trim()}
              onClick={save}
            >
              Save preset
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
