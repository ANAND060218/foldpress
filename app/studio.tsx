"use client";
import { useState } from "react";
import { type Layer, layer } from "@/lib/book";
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
import { MyCast, useCast, saveCharacter } from "./cast";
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
  remote,
  notify,
}: {
  add: (l: Layer) => void;
  remote: boolean;
  notify: (s: string) => void;
}) {
  const { saved, refresh, failure } = useCast();
  const [pack, choose] = useState("Characters"),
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
          Select a photo, cutout or illustration, then choose Save to cast in
          Layers.
        </p>
      ) : null}
      {!mine && !matches.length && <p>No matches. Try a category.</p>}
      {failure && <p role="alert">{failure}</p>}
      {mine ? (
        <MyCast
          saved={saved}
          refresh={refresh}
          add={add}
          notify={notify}
          remote={remote}
        />
      ) : (
        <div className="stickerGrid">
          {matches.map(sticker).map((v) => (
            <div key={v.asset}>
              <button title={"Add " + name(v.asset!)} onClick={() => add(v)}>
                {thumbnail(v)}
                <span>{name(v.asset!)}</span>
              </button>
            </div>
          ))}
        </div>
      )}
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
            onClick={async () => {
              try {
                const role = await saveCharacter(l);
                edit({ role });
                notify("Saved in Shapes → My cast on this device.");
              } catch (e) {
                notify(
                  e instanceof Error ? e.message : "Could not save preset.",
                );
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
