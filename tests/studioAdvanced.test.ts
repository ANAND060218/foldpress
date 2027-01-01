import test from "node:test";
import assert from "node:assert/strict";
import { layer, styles, stamps, pageSchema } from "../lib/book";
import { drawLayer } from "../lib/art";
import { cards, compose } from "../lib/layouts";
test("Independent stamp and callout geometries, validated paint and text", () => {
  const stampSvg = stamps.map((stamp) =>
    drawLayer(layer("star", { id: "a", stamp })),
  );
  assert.equal(new Set(stampSvg).size, 28);
  const panels = styles.map((style) =>
    drawLayer(
      layer("bubble", {
        id: "b",
        style,
        tailX: 70,
        tailY: 130,
        text: "<script>",
      }),
    ),
  );
  assert.equal(new Set(panels).size, 16);
  for (const s of [...panels, ...stampSvg])
    assert(!/NaN|undefined|<script>/.test(s));
});
test("60 original layout recipes fit the sheet, including real multi-photo frames", () => {
  const shapes = cards.map(([pack, title, plan]) => {
    const layers = compose(plan);
    for (const l of layers)
      assert(
        l.x >= 30 && l.y >= 65 && l.x + l.w <= 388 && l.y + l.h <= 540,
        title,
      );
    return JSON.stringify(layers.map((l) => [l.x, l.y, l.w, l.h, l.kind]));
  });
  assert.equal(new Set(shapes).size, 60);
  assert.equal(
    compose(cards[9][2]).filter((l) => l.kind === "photo").length,
    4,
  );
  assert(
    !pageSchema.shape.layers.safeParse([
      layer("rect", { border: 'red" onclick="alert(1)' }),
    ]).success,
  );
});
