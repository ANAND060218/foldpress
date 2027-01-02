import test from "node:test";
import assert from "node:assert/strict";
import { samples, layer } from "../lib/book";
import { coverAt, foldFaces, foldSize } from "../lib/fold";
import { coverage, screen } from "../lib/ink";
import { issues } from "../lib/art";
import { localDraft, checkedAnswer } from "../lib/assist";
test("Four editable beats and bounded responses", () => {
  const book = samples[0];
  assert.equal(
    localDraft("panels", "One old map took us to our home.", book, 1).split(
      "\n",
    ).length,
    4,
  );
  assert.equal(
    localDraft("caption", "I really like it.", book, 1),
    "I like it.",
  );
  assert.equal(
    checkedAnswer("panels", "1. A\n2. B\n3. C\n4. D", ""),
    "A\nB\nC\nD",
  );
  assert.throws(() => checkedAnswer("panels", "1. half a story", ""));
  assert.throws(() => checkedAnswer("caption", "even longer", "tiny"));
  const copy = structuredClone(book);
  copy.pages[1].layers.push(layer("photo", { hidden: true }));
  assert(!localDraft("alt", "", copy, 1).includes("photo"));
});
test("Pinch separates the cut edges and closes to a pocket book", () => {
  const at = (t: number) => foldFaces(t, 120).faces;
  assert.match(at(0)[4], /-240px/);
  assert.match(at(70)[2], /-120.45px/);
  assert.match(at(70)[6], /120.45px/);
  assert.match(at(100)[7], /rotateY\(0deg\)/);
  // Both sides of the cut must stay on their respective arm at the
  // transition from pinching to wrapping, with no quarter-turn jump.
  const frame = (t: number) =>
    at(t).map((s) => {
      const m = /translate3d\((.*?)px,0,(.*?)px\) rotateY\((.*?)deg\) /.exec(
        s,
      )!;
      const a = (Number(m[3]) * Math.PI) / 180;
      return [Number(m[1]), Number(m[2]), 120 * Math.cos(a), 120 * Math.sin(a)];
    });
  const start = frame(70);
  frame(70.001).forEach((v, i) =>
    v.forEach((n, k) => assert(Math.abs(start[i][k] - n) < 0.1)),
  );
  for (let n = 0; n <= 100; n++) assert(!at(n).join().includes("NaN"));
});
test("A closed fold has one centered, full-resolution cover at every size", () => {
  for (const [w, h] of [
    [320, 350],
    [390, 530],
    [990, 340],
    [1440, 610],
    [1920, 900],
  ]) {
    const { pageWidth, coverWidth } = foldSize(w, h);
    assert(pageWidth * 4 < w && (pageWidth * 2 * 594) / 420 < h);
    const at = (t: number) => foldFaces(t, pageWidth, coverWidth);
    const handoff = at(coverAt);
    assert(!at(coverAt - 0.01).coverOnly);
    assert(handoff.coverOnly && at(100).coverOnly);
    assert(Math.abs(at(coverAt - 0.01).coverWidth - handoff.coverWidth) < 1);
    assert.equal(at(100).coverWidth, coverWidth);
    assert(coverWidth > pageWidth && (coverWidth * 594) / 420 < h);
    for (let t = coverAt; t < 100; t++)
      assert(at(t + 1).coverWidth >= at(t).coverWidth);
    assert(!at(0).coverOnly);
  }
});
test("Halftone, coverage and rotated photo warnings", () => {
  const d = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]);
  assert.equal(coverage(d), 50);
  screen(d, 2, 1);
  assert.equal(d[3], 255);
  assert(d[0] < d[4]);
  const book = structuredClone(samples[0]);
  book.pages[2].layers.push(
    layer("photo", { x: 26, y: 80, w: 270, h: 260, angle: 45 }),
  );
  assert(issues(book).some((w) => w.includes("3 mm")));
});
