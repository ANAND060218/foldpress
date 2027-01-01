import test from "node:test";
import assert from "node:assert/strict";
import {
  costume,
  packs,
  library,
  assetArt,
  packOf,
  actors,
  inks,
} from "../lib/studio";
import { layer, samples, bookSchema, nodeSchema } from "../lib/book";
import { flood } from "../lib/cutout";
import { rewritten, translatable, rewriteInput } from "../lib/director";
import { narration, voiceKey, voices } from "../lib/narrate";
import { drawLayer } from "../lib/art";
test("Art library has 30 full packs and an original poseable cast", () => {
  assert.equal(new Set(library).size, 312);
  assert.equal(actors.length, 12);
  for (const p of packs.slice(1))
    assert.equal(library.filter((k) => packOf(k) === p).length, 10);
  for (const asset of library) {
    const l = nodeSchema.parse(layer("star", costume(asset)));
    const s = drawLayer(l);
    assert(
      s.length > 200 && !s.includes("NaN") && !s.includes("undefined"),
      asset,
    );
    assert.notEqual(assetArt(l), assetArt({ ...l, shade: -40 }), asset);
  }
  assert(!nodeSchema.safeParse(layer("star", { asset: "untrusted" })).success);
});
test("Recoloring a sticker preserves its original palette and can be reset", () => {
  const a = layer("star", costume("automobile")),
    old = assetArt(a);
  assert(inks("automobile").length > 1);
  assert.notEqual(old, assetArt({ ...a, inks: { 0: "#abcdef" } }));
  assert.equal(old, assetArt(a));
});
test("Original characters move limbs, blink and speak without changing the printed artwork", () => {
  const a = layer("star", costume("Pip")),
    paper = drawLayer(a);
  assert.notEqual(assetArt(a, 1), assetArt(a, 3));
  assert.notEqual(assetArt(a, 1, true), assetArt(a, 1, false));
  assert.equal(paper, drawLayer(a));
});
test("Wand keeps disconnected background islands and boundaries intact", () => {
  const d = new Uint8ClampedArray([
    5, 5, 5, 255, 6, 6, 6, 255, 240, 0, 0, 255, 5, 5, 5, 255,
  ]);
  flood(d, 4, 0, 0, 2);
  assert.deepEqual(
    [...d].filter((_, i) => i % 4 === 3),
    [0, 0, 255, 255],
  );
});
test("Polly accepts only the available voices and plain scripts within the clip limit", () => {
  for (const v of voices)
    assert(
      narration.safeParse({ text: "Welcome", voice: voiceKey(v) }).success,
    );
  for (const input of [
    { text: "Hello", voice: "Kajal-te-IN" },
    { voice: "Ivy-en-US", text: "a".repeat(501) },
    { voice: "Justin-en-US", text: " " },
    { voice: "Justin-en-US", text: "Hi", engine: "other" },
  ])
    assert(!narration.safeParse(input).success);
});
test("Book rewrite preserves the original assets, page credits and recordings", () => {
  const b = structuredClone(samples[0]),
    src = JSON.stringify(b),
    lines = translatable(b).lines;
  const input = rewriteInput.parse({
    task: "rewrite",
    instruction: "Simplify",
    language: "en",
    lines,
  });
  const next = rewritten(b, input.language, {
    lines: ["A small journey", ...lines.slice(1)],
  });
  assert.equal(bookSchema.parse(next).title, "A small journey");
  assert.equal(JSON.stringify(b), src);
  assert.deepEqual(
    next.pages.map((p) => [p.by, p.art, p.voice, p.layout]),
    b.pages.map((p) => [p.by, p.art, p.voice, p.layout]),
  );
  assert.throws(() => rewritten(b, "en", { lines: lines.slice(1) }));
});

import { parsed } from "../lib/director";
test("Rewrites recover line-break syntax without permitting lost names or dropped keys", () => {
  const req = rewriteInput.parse({
    task: "rewrite",
    language: "en",
    instruction: "Lighten",
    lines: ["A story", "{N1} sings"],
  });
  assert.deepEqual(parsed(req, '{"l1":"A song","l2":"{N1}\nsings."}'), {
    lines: ["A song", "{N1}\nsings."],
  });
  assert.throws(() => parsed(req, '{"l1":"A song","l2":"Singing."}'));
  assert.throws(() => parsed(req, '{"l1":"A song"}'));
});
