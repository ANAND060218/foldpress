"use client";
import { useState } from "react";
import { type Layer, layer, nodeSchema } from "@/lib/book";
import {
  costume,
  packs,
  packOf,
  library,
  isActor,
  inks,
  assetArt,
  hex,
} from "@/lib/studio";
const storage = "foldpress:cast:1";
export function cast() {
  try {
    return nodeSchema
      .array()
      .max(48)
      .parse(JSON.parse(localStorage.getItem(storage) || "[]"))
      .filter((p) => p.asset && p.kind === "star");
  } catch {
    return [];
  }
}
const name = (s: string) => s.replaceAll("-", " ");
function thumbnail(v: Layer) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      dangerouslySetInnerHTML={{ __html: assetArt(v) }}
    />
  );
}
function sticker(k: string) {
  return layer("star", {
    ...costume(k),
    x: 115,
    y: 141,
    w: 190,
    h: 190,
    text: "",
  });
}
export function Library({
  add,
  notify,
}: {
  add: (l: Layer) => void;
  notify: (s: string) => void;
}) {
  const [saved, refresh] = useState(cast),
    [pack, choose] = useState("Characters"),
    [search, query] = useState("");
  const q = search.toLowerCase().trim(),
    matches = library.filter((k) =>
      q
        ? [
            name(k),
            packOf(k),
            isActor(k)
              ? "character cartoon person"
              : ["Faces", "Moods", "Marks"].includes(packOf(k))
                ? "emoji reaction"
                : "sticker",
            k === "automobile" ? "car" : "",
          ]
            .join(" ")
            .toLowerCase()
            .includes(q)
        : packOf(k) === pack,
    );
  const mine = pack === "My cast" && !q;
  return (
    <section className="library">
      <div className="row">
        <strong>Art library</strong>
        <span className="muted">{library.length} illustrations</span>
      </div>
      <input
        type="search"
        aria-label="Find art"
        value={search}
        placeholder="Try car, cat, emoji…"
        onChange={(e) => query(e.target.value)}
      />
      <select
        aria-label="Art category"
        value={q ? "" : pack}
        onChange={(e) => {
          choose(e.target.value);
          query("");
        }}
      >
        {q && <option value="">All categories · {matches.length} hits</option>}
        {["My cast", ...packs].map((p) => (
          <option key={p} value={p}>
            {p} ·{" "}
            {p === "My cast"
              ? saved.length
              : library.filter((k) => packOf(k) === p).length}
          </option>
        ))}
      </select>
      <div className="row">
        <button
          onClick={() => {
            query("");
            choose("Characters");
          }}
        >
          Characters
        </button>
        <button
          onClick={() => {
            query("");
            choose("My cast");
          }}
        >
          My cast
        </button>
      </div>
      {mine && !saved.length ? (
        <p>
          Choose a character, edit its look in Layers and save it here to reuse
          on any page.
        </p>
      ) : null}
      {!mine && !matches.length && <p>No matches. Try a category.</p>}
      <div className="stickerGrid">
        {(mine ? saved : matches.map(sticker)).map((v) => (
          <div key={v.role || v.asset}>
            <button
              title={"Add " + (v.role || name(v.asset!))}
              onClick={() =>
                add(layer("star", { ...v, id: crypto.randomUUID() }))
              }
            >
              {thumbnail(v)}
              <span>{v.role || name(v.asset!)}</span>
            </button>
            {mine && (
              <button
                className="bare"
                onClick={() => {
                  try {
                    const next = saved.filter((x) => x.role !== v.role);
                    localStorage.setItem(storage, JSON.stringify(next));
                    refresh(next);
                  } catch {
                    notify("Browser storage unavailable");
                  }
                }}
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>
      <small>
        Choose an illustration to recolor and shade it in Layers.{" "}
        <a href="/credits/art.txt" target="_blank" rel="noreferrer">
          Art credits
        </a>
      </small>
    </section>
  );
}
export function Look({
  l,
  edit,
  notify,
}: {
  l: Layer;
  edit: (v: Partial<Layer>) => void;
  notify: (s: string) => void;
}) {
  const key = l.asset!,
    actor = isActor(key),
    palette = inks(key);
  return (
    <section className="library look">
      <strong>{actor ? "Character studio" : name(key)}</strong>
      <div className="lookPreview">{thumbnail(l)}</div>
      {actor ? (
        <>
          <label>
            Speaker name
            <input
              value={l.role || ""}
              placeholder={key}
              maxLength={25}
              onChange={(e) =>
                edit({ role: e.target.value.replaceAll("@", "") })
              }
            />
          </label>
          <div className="row">
            {(["color", "skin", "hair", "accent"] as const).map((a) => (
              <label key={a}>
                {a === "color" ? "Outfit" : a}
                <input
                  type="color"
                  value={l[a]}
                  onChange={(e) => edit({ [a]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <label>
            Pose
            <select
              aria-label="Pose"
              value={l.pose}
              onChange={(e) => edit({ pose: e.target.value as Layer["pose"] })}
            >
              {["Stand", "Wave", "Cheer", "Run"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Expression
            <select
              aria-label="Expression"
              value={l.face}
              onChange={(e) => edit({ face: e.target.value as Layer["face"] })}
            >
              {["Happy", "Laugh", "Sad", "Wow"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <div className="inkGrid">
          {palette.map((c, i) => (
            <input
              key={c}
              aria-label={"Ink " + (i + 1)}
              type="color"
              value={l.inks?.[i] || hex(c)}
              onChange={(e) =>
                edit({ inks: { ...l.inks, [i]: e.target.value } })
              }
            />
          ))}
        </div>
      )}
      <label>
        Shade · {l.shade || 0}
        <input
          type="range"
          min={-65}
          max={65}
          value={l.shade || 0}
          onChange={(e) => edit({ shade: +e.target.value })}
        />
      </label>
      <div className="row">
        <button onClick={() => edit({ ...costume(key), inks: {}, shade: 0 })}>
          Reset colors
        </button>
        {actor && (
          <button
            className="primary"
            onClick={() => {
              const role = l.role?.trim() || key,
                others = cast().filter((v) => v.role !== role);
              if (others.length >= 48)
                return notify("Remove a preset first. My cast holds 48.");
              const { color, skin, hair, accent, pose, face, shade } = l;
              try {
                localStorage.setItem(
                  storage,
                  JSON.stringify([
                    {
                      ...sticker(key),
                      role,
                      color,
                      skin,
                      hair,
                      accent,
                      pose,
                      face,
                      shade,
                    },
                    ...others,
                  ]),
                );
                edit({ role });
                notify("Saved in Shapes → My cast on this device.");
              } catch {
                notify("Cannot save on this device.");
              }
            }}
          >
            Save to cast
          </button>
        )}
      </div>
      {actor && (
        <small>
          Saving replaces the preset with this speaker name on this device.
          Previously placed characters stay as drawn.
        </small>
      )}
    </section>
  );
}
