import test from "node:test";
import assert from "node:assert/strict";
import {
  applyChatOps,
  checkedChat,
  localChatEdit,
  summarizeOps,
} from "../lib/assist";
import { createBook } from "../lib/book";

test("checkedChat parses valid JSON and strips markdown fences", () => {
  const out = checkedChat(
    '```json\n{"reply":"Made it a poster.","ops":{"layout":3,"size":28}}\n```',
  );
  assert.equal(out.reply, "Made it a poster.");
  assert.equal(out.ops.layout, 3);
  assert.equal(out.ops.size, 28);
});

test("checkedChat rejects unknown keys and out-of-range edits", () => {
  assert.throws(() =>
    checkedChat('{"reply":"hi","ops":{"publish":true}}'),
  );
  assert.throws(() =>
    checkedChat('{"reply":"hi","ops":{"size":999}}'),
  );
  assert.throws(() => checkedChat("not json at all"));
});

test("applyChatOps and localChatEdit produce reversible page previews", () => {
  const book = createBook("Test Zine", "Author");
  const base = book.pages[1];
  const res = localChatEdit("switch to poster and raise the line", book, 1);
  assert.equal(res.ops.layout, 3);
  assert(res.ops.bend !== undefined && res.ops.bend < base.bend);
  const next = applyChatOps(base, res.ops);
  assert.equal(next.layout, 3);
  assert.notEqual(base.layout, 3);
  assert(summarizeOps(res.ops).includes("layout"));
});
