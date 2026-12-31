import test from "node:test";
import assert from "node:assert/strict";
import { templates, design } from "../lib/templates";
import {
  samples,
  layer,
  pageSchema,
  bookSchema,
  anchors,
  line,
} from "../lib/book";
import { pageSVG, issues } from "../lib/art";

test("104 templates are valid, isolated documents", () => {
  assert.equal(new Set(templates.map((t) => t.title)).size, 104);
  for (const t of templates) {
    const d = pageSchema.parse(design(t));
    assert(!d.layers.some((l) => design(t).layers.some((m) => m.id === l.id)));
    assert(
      !issues({ ...samples[0], pages: [d] }).some((t) => t.includes("exceeds")),
      t.title,
    );
  }
});
test("unsafe imported SVG markup cannot be injected through text or photo layers", () => {
  const s = structuredClone(samples[0]);
  s.title = "<script>alert()</script>";
  s.pages[0].layers = [layer("text", { text: "<script>alert()</script>" })];
  const out = pageSVG(s, 0);
  assert(!out.includes("<script>"));
  assert(out.includes("&lt;"));
  s.pages[0].layers = [layer("photo", { src: "javascript:alert()" })];
  assert(!bookSchema.safeParse(s).success);
});
test("illustrated curves still meet the anchors for every bend", () => {
  samples.forEach((b) =>
    b.pages.forEach((p, i) => {
      const [a, d] = anchors(i + 1);
      for (const bend of [105, 440, 430]) {
        const data = line(i + 1, bend, p.art);
        assert(data.startsWith("M" + a.join(" ")));
        assert(data.endsWith(d.join(" ")));
      }
    }),
  );
});
