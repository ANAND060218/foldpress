import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  castEntry,
  putInCast,
  place,
  limit,
  thumbnailLimit,
  finishes,
  tags,
  type Entry,
} from "../lib/cast";
import { layer } from "../lib/book";
import { genres, tracks, renderLoop } from "../lib/music";
import { effects, sceneEffect, seed, intensities } from "../lib/motion";
import {
  transitions,
  transition,
  ease,
  type Transition,
} from "../lib/transitions";
import { popArt } from "../lib/castImage";

test("Personal cast serialization, fitting, names, capacity and size guards", () => {
  const src = "data:image/webp;base64,AAAA";
  const e: Entry = {
    name: "Milo",
    item: layer("photo", { src, w: 120, h: 90 }),
    thumb: src,
    tag: "Pet",
    finish: "Comic Ink",
  };
  for (const tag of tags)
    for (const finish of finishes) {
      const b = castEntry.parse(
        JSON.parse(JSON.stringify({ ...e, tag, finish })),
      );
      assert.equal(b.item.src, e.item.src);
      assert.equal(b.finish, finish);
      assert.equal(b.tag, tag);
      const v = place(b, 10, 10, 180);
      assert.equal(v.w / v.h, 4 / 3);
      assert.notEqual(v.id, e.item.id);
      assert.equal(v.role, "Milo");
    }
  assert.throws(() => putInCast([e], { ...e, name: " MILO " }));
  assert.equal(putInCast([e], { ...e, name: "Rio" }, "Milo")[0].name, "Rio");
  assert.throws(() => putInCast(Array(48).fill(e), { ...e, name: "Max" }));
  for (const entry of [
    { ...e, thumb: src + "a".repeat(thumbnailLimit) },
    { ...e, name: " " },
    { ...e, name: "a@b" },
    { ...e, item: { ...e.item, src: src + "a".repeat(limit) } },
    { ...e, item: { ...e.item, src: "https://example.org/pic" } },
  ])
    assert(!castEntry.safeParse(entry).success);
  const data = new Uint8ClampedArray([50, 60, 80, 0, 31, 43, 28, 142]);
  popArt(data, 2);
  assert.deepEqual([data[3], data[7]], [0, 142]);
});
test("54 original, bounded, distinct PCM loops with six arrangements in each genre", () => {
  assert.equal(genres.length, 9);
  for (const genre of genres)
    assert.equal(tracks.filter((t) => t.genre === genre).length, 6);
  const sizes = new Set<number>(),
    hashes = new Set<string>(),
    rhythms = new Set<string>();
  for (const song of tracks) {
    assert(song.bpm >= 58 && song.bpm <= 152);
    assert.equal(song.kit.length, song.bass.length);
    assert.equal(song.lead.length, song.bass.length);
    rhythms.add(song.kit);
    const pcm = renderLoop(song.id, 8000);
    let peak = 0,
      energy = 0;
    for (const a of pcm) {
      peak = Math.max(peak, Math.abs(a));
      energy += a * a;
    }
    assert(
      peak < 1 && peak > 0.04 && Number.isFinite(energy) && energy > 5,
      song.id,
    );
    sizes.add(pcm.length);
    hashes.add(
      createHash("sha256")
        .update(new Uint8Array(pcm.buffer, 0, 24000))
        .digest("hex"),
    );
  }
  assert.equal(new Set(tracks.map((t) => t.id)).size, 54);
  assert.deepEqual([sizes.size, hashes.size, rhythms.size], [54, 54, 54]);
});
function record(fn: (g: CanvasRenderingContext2D) => void) {
  const trace: string[] = [];
  let depth = 0;
  const context = new Proxy(
    { globalAlpha: 1 },
    {
      get(t, k) {
        if (k in t) return Reflect.get(t, k);
        return (...a: unknown[]) => {
          if (k === "save") depth++;
          if (k === "restore") depth--;
          trace.push(String(k) + a.join());
          return {
            addColorStop(...v: unknown[]) {
              trace.push(v.join());
            },
          };
        };
      },
      set(t, k, v) {
        trace.push(String(k) + String(v));
        return Reflect.set(t, k, v);
      },
    },
  );
  fn(context as unknown as CanvasRenderingContext2D);
  assert.equal(depth, 0);
  assert(!trace.join().includes("NaN"));
  return trace.join(";");
}
test("20 deterministic effects, three intensities and an empty pass", () => {
  assert.equal(effects.length, 21);
  assert.equal(intensities.length, 3);
  assert.equal(seed(11, 5), seed(11, 5));
  const traces = new Set<string>();
  for (const e of effects) {
    const render = (t: number, intensity: (typeof intensities)[number]) =>
      record((g) => sceneEffect(g, e, t, intensity));
    const trace = render(0.42, "Medium");
    if (e === "None") {
      assert.equal(trace, "");
      continue;
    }
    assert.equal(trace, render(0.42, "Medium"));
    assert.notEqual(trace, render(0.81, "Medium"));
    assert.notEqual(render(0.42, "Bold"), render(0.42, "Subtle"));
    traces.add(trace);
  }
  assert.equal(traces.size, 20);
});
test("Every transition has clean endpoints and distinct deterministic midpoints", () => {
  assert.equal(ease(-0.1), 0);
  assert.equal(ease(1.2), 1);
  const set = new Set();
  for (const name of Object.keys(transitions) as Transition[]) {
    const run = (t: number) =>
      record((g) =>
        transition(
          g,
          name,
          t,
          80,
          60,
          240,
          340,
          () => g.fillText("old", 0, 0),
          () => g.fillText("new", 0, 0),
        ),
      );
    assert.equal(run(0), "fillTextold,0,0");
    assert.equal(run(1), "fillTextnew,0,0");
    assert.equal(run(0.32), run(0.32));
    set.add(run(0.32));
  }
  assert.equal(set.size, 10);
});
