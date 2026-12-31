import test from "node:test";
import assert from "node:assert/strict";
import { samples, layer } from "../lib/book";
import { applyTemplate, design, templates } from "../lib/templates";
import { pageSVG } from "../lib/art";
test("A new template keeps the artist, recording, bend, paper and join preference", () => {
  const p = {
    ...samples[0].pages[2],
    voice: "data:audio/ogg;base64,YQ==",
    by: "V",
    paper: "#fefecc",
    lineOnTop: false,
  };
  for (const t of templates) {
    const changed = applyTemplate(p, design(t));
    for (const k of ["voice", "by", "paper", "bend", "lineOnTop"] as const)
      assert.equal(changed[k], p[k]);
  }
});
test("Photos sit behind a connected line by default with explicit opt out", () => {
  const b = structuredClone(samples[0]),
    p = b.pages[1];
  p.layers = [layer("photo", { src: "data:image/png;base64,YQ==" })];
  const svg = () => pageSVG(b, 1);
  assert(svg().lastIndexOf("M48 0") > svg().indexOf("<image"));
  p.lineOnTop = false;
  assert(svg().indexOf("M48 0") < svg().indexOf("<image"));
});
