import test from "node:test";
import assert from "node:assert/strict";
import { timeline } from "../lib/living";
test("Living comic timing extends narrated pages and escapes VTT text", () => {
  const t = timeline(2, [3.45, 0, 1], ["A", "<a>", "C"]);
  assert.equal(t.total, 8);
  assert.match(t.track, /00:00:04.000 --> 00:00:06.000/);
  assert.match(t.track, /&lt;a&gt;/);
});
