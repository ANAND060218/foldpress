import test from "node:test";
import assert from "node:assert/strict";
import {
  comicPixels,
  crop,
  finishes,
  photoBook,
  storyboard,
} from "../lib/photoComic";
import { issues } from "../lib/art";

test("Every photo is used, every crop stays inside the source, and invalid counts fail", () => {
  for (let n = 1; n <= 8; n++) {
    const frames = storyboard(n);
    assert.equal(frames.length, 8);
    assert.deepEqual(
      [...new Set(frames.map((f) => f.photo))],
      Array.from({ length: n }, (_, i) => i),
    );
    for (const f of frames)
      for (const [width, height] of [
        [3, 900],
        [400, 300],
        [1680, 40],
        [60, 60],
      ]) {
        const [x, y, w, h] = crop(width, height, f);
        assert(
          x >= -1e-6 &&
            y >= -1e-6 &&
            w > 0 &&
            h > 0 &&
            x + w <= width + 1e-6 &&
            y + h <= height + 1e-6,
        );
        assert(Math.abs(w / h - 344 / 304) < 0.001);
      }
  }
  for (const n of [0, 9, 2.4]) assert.throws(() => storyboard(n));
});

test("All ten distinct deterministic styles preserve alpha and the photo option is unchanged", () => {
  const base = Uint8ClampedArray.from({ length: 4 * 49 }, (_, i) =>
    i % 4 === 3 ? 255 : (i * 29) % 256,
  );
  const variants = finishes.map((look) => {
    const d = base.slice();
    comicPixels(d, 7, look);
    assert(d.every((v, i) => i % 4 !== 3 || v === 255));
    if (look === "Photo") assert.deepEqual(d, base);
    const copy = base.slice();
    comicPixels(copy, 7, look);
    assert.deepEqual(d, copy);
    return String(d);
  });
  assert.equal(new Set(variants).size, finishes.length);
});

test("A comic uses editable layers and readable captions with independent alt text", () => {
  const frames = storyboard(1);
  for (const f of frames) {
    f.caption = "A train pulls in.";
    f.alt = "A red engine at the platform.";
  }
  const b = photoBook(
    "  One minute  ",
    "  Guest ",
    frames,
    frames.map(() => "data:image/webp;base64,YQ=="),
  );
  assert.equal(b.title, "One minute");
  assert.equal(b.author, "Guest");
  assert.equal(b.connected, false);
  assert.deepEqual(issues(b), []);
  for (const page of b.pages) {
    assert.equal(page.text, frames[0].caption);
    assert.equal(page.alt, frames[0].alt);
    assert.equal(page.layers[1].kind, "photo");
    assert.equal(page.layers[1].locked, false);
  }
  assert.equal(
    new Set(b.pages.flatMap((page) => page.layers.map((l) => l.id))).size,
    16,
  );
});
