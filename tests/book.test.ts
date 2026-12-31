import test from "node:test";
import assert from "node:assert/strict";
import {
  bookSchema,
  samples,
  toSheet,
  anchors,
  sheet,
  line,
  profile,
  type Paper,
} from "../lib/book";
test("public fixtures have exactly eight valid pages and no arbitrary payload", () => {
  for (const b of samples) bookSchema.parse(b);
  assert(
    !bookSchema.safeParse({ ...samples[0], pages: [], secret: "x" }).success,
  );
});
test("fold order and continuous mirrored joins", () => {
  assert.deepEqual(sheet, [5, 4, 3, 2, 6, 7, 8, 1]);
  for (const p of ["A4", "Letter"] as Paper[])
    for (let i = 1; i <= 8; i++) {
      const end = anchors(i)[1],
        start = anchors((i % 8) + 1)[0];
      const [x, y] = toSheet(i, end[0], end[1], p),
        [a, b] = toSheet((i % 8) + 1, start[0], start[1], p);
      assert(Math.hypot(a - x, b - y) < 0.01);
      const [w, h] = profile[p];
      assert(y !== h / 2 || x < w / 4 || x > (3 * w) / 4);
      for (let v = 105; v <= 430; v += 5)
        assert(line(i, v).endsWith(end.join(" ")));
    }
});
