import test from "node:test";
import assert from "node:assert/strict";
import {
  filters,
  toggleLike,
  canPrint,
  canWatch,
  defaultRelease,
} from "../lib/shelf";
import {
  composeStory,
  localStory,
  storyInput,
  story,
  translateInput,
  translatable,
  parsed,
  localized,
} from "../lib/director";
import { samples, cloneBook, layer } from "../lib/book";
import { moods, renderLoop, duck } from "../lib/music";
test("Public filters accept known tags and share modes only", () => {
  assert.deepEqual(filters("book_video", "Travel"), {
    mode: "book_video",
    theme: "Travel",
  });
  assert.deepEqual(filters("constructor", "Secret"), { mode: "", theme: "" });
  assert.equal(defaultRelease.visibility, "unlisted");
  assert(
    !canPrint("book") &&
      !canWatch("book") &&
      !canWatch("book_print") &&
      !canPrint("book_video"),
  );
  assert(canPrint("book_print") && canWatch("book_video"));
});
test("Like state round trips without a negative count", () => {
  const a = toggleLike(false, 0);
  assert.equal(a.count, 1);
  assert(a.liked);
  assert.deepEqual(toggleLike(a.liked, a.count), { liked: false, count: 0 });
  assert.equal(toggleLike(true, 0).count, 0);
});
test("Director validates exactly eight complete panels and leaves the original untouched", () => {
  for (const language of ["en", "hi", "te"] as const) {
    const p = storyInput.parse({
      task: "story",
      language,
      text: "Two friends walked home.",
    });
    const d = localStory(p.text, language);
    const before = JSON.stringify(samples[0]);
    const result = composeStory(samples[0], parsed(p, JSON.stringify(d)));
    assert.equal(result.pages.length, 8);
    assert(
      result.pages.every((x) => x.layers[0].kind === "bubble" && x.voiceover),
    );
    assert.equal(JSON.stringify(samples[0]), before);
    assert(!story.safeParse({ ...d, pages: d.pages.slice(1) }).success);
    assert(!story.safeParse({ ...d, extra: true }).success);
  }
  assert(
    !storyInput.safeParse({ task: "story", language: "ru", text: "Hi" })
      .success,
  );
});
test("Translation tracks exclude hidden text, preserve speaker names and retain drawings", () => {
  const b = cloneBook(samples[0]);
  b.pages[1].layers = [
    layer("bubble", { text: "Mira: Hello" }),
    layer("text", { text: "SECRET", hidden: true }),
  ];
  const t = translatable(b);
  assert(!t.lines.includes("SECRET"));
  const es = t.save("es", {
    lines: t.lines.map((x) => x.replace("Hello", "Hola")),
  });
  const translated = localized(es, "es");
  assert.equal(translated.pages[1].layers[0].text, "Mira: Hola");
  assert.equal(es.pages[1].layers[0].text, "Mira: Hello");
  assert.equal(es.pages[1].layers[0].id, b.pages[1].layers[0].id);
  assert.throws(() => t.save("te", { lines: ["one"] }));
  assert.throws(() => t.save("es", { lines: t.lines.map(() => "broken") }));
  assert(
    !translateInput.safeParse({
      task: "translate",
      lines: ["Hi"],
      language: "es",
      author: "private",
    }).success,
  );
});
test("Six original loops have bounded PCM, distinct durations and ducking", () => {
  const lengths = new Set();
  for (const m of moods) {
    const pcm = renderLoop(m, 8000);
    lengths.add(pcm.length);
    assert(pcm.every((v) => Number.isFinite(v) && Math.abs(v) < 1));
    assert(pcm.some((v) => v > 0.03));
  }
  assert.equal(lengths.size, 6);
  assert.equal(duck(0), 0);
  assert(duck(0.7) < 0.2);
});

test("Numbered Gemma response requires all eight named beats", () => {
  const input = storyInput.parse({
    task: "story",
    language: "en",
    text: "A kite",
  });
  const sample = localStory("A kite", "en");
  const dict = Object.fromEntries(
    sample.pages.map((p, i) => ["p" + (i + 1), p]),
  );
  assert.deepEqual(
    parsed(input, JSON.stringify({ title: sample.title, ...dict })),
    sample,
  );
  delete dict.p8;
  assert.throws(() =>
    parsed(input, JSON.stringify({ title: sample.title, ...dict })),
  );
});
