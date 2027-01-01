import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { samples, meta, layer, bookSchema } from "../lib/book";

// Local integration exercise only. No preview or production identities.
const url = process.env.AMPLIFY_BACKEND_URL || "http://localhost:3001";
const host = new URL(url);
assert(
  ["localhost", "127.0.0.1"].includes(host.hostname) &&
    host.protocol === "http:",
);
const client = () =>
  createClient(
    url,
    process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY || "hpk_v1.local",
  );
async function participant(index: number) {
  const c = client();
  const { data, error } = await c.auth.signUp.email({
    name: "Artist " + index,
    email: "comic" + crypto.randomUUID() + "@example.com",
    password: "Studio!" + crypto.randomUUID(),
  });
  if (error || !data?.user)
    throw new Error(error?.message || "Sign-in required");
  return { c, id: data.user.id };
}
async function exercise() {
  const book = bookSchema.parse(
    process.argv[2]
      ? JSON.parse(readFileSync(process.argv[2], "utf8"))
      : samples[0],
  );
  const users: Awaited<ReturnType<typeof participant>>[] = [];
  for (let i = 0; i < 8; i++) users.push(await participant(i + 1));
  assert.equal(new Set(users.map((u) => u.id)).size, 8);
  const owner = users[0].c,
    guest = client();
  console.log(
    "Local Amplify | 8 distinct signed-in accounts + 1 guest | " +
      book.pages.filter((p) => p.layers.some((l) => l.kind === "photo"))
        .length +
      " photo pages",
  );
  const seed = await owner.rpc("make_issue", {
    details: meta(book),
    pages: book.pages,
  });
  if (seed.error) throw Error(seed.error.message);
  const room = seed.data;
  const invitation = await owner
    .from("rooms")
    .select("code")
    .eq("id", room)
    .single();
  assert(invitation.data);
  const code = invitation.data.code;
  const pages = (c: typeof owner) =>
    c
      .from("leaves")
      .select("pos,revision,approved,artist")
      .eq("room", room)
      .order("pos");
  for (const u of users.slice(1)) {
    assert.equal((await pages(u.c)).data?.length, 0);
    const join = await u.c.from("passes").insert({ code });
    if (join.error) throw Error(join.error.message);
    assert.equal((await pages(u.c)).data?.length, 8);
  }
  console.log(
    "7 invitations accepted. Each new member gained access to 8 pages only after joining.",
  );
  const patch = async (
    u: (typeof users)[number],
    i: number,
    rev: number,
    fields: Record<string, unknown>,
  ) => {
    const res = await u.c
      .from("leaves")
      .update(fields)
      .eq("room", room)
      .eq("pos", i)
      .eq("revision", rev)
      .select("revision");
    if (res.error) throw Error(res.error.message);
    return res.data!;
  };
  const claim = (u: (typeof users)[number], i: number) =>
    patch(u, i, 0, { artist: u.id });
  const race = await Promise.all(users.map((u) => claim(u, 0)));
  assert.equal(race.flat().length, 1);
  const first = users[race.findIndex((r) => r.length === 1)];
  const assigned = [first, ...users.filter((u) => u !== first)];
  await Promise.all(
    assigned
      .slice(1)
      .map(async (u, i) => assert.equal((await claim(u, i + 1)).length, 1)),
  );
  const board = await pages(owner);
  assert.equal(new Set(board.data?.map((p) => p.artist)).size, 8);
  console.log(
    "8 concurrent claims on page 1. Exactly 1 winner. 8 distinct owners after assignment.",
  );
  const content = assigned.map((_, i) => ({
    ...book.pages[i],
    by: "Artist " + (i + 1),
    layers: [
      ...book.pages[i].layers,
      layer("text", { text: "DRAFT_PRIVATE", hidden: true }),
    ],
  }));
  await Promise.all(
    assigned.map(async (u, i) => {
      assert.equal(
        (await patch(u, i, 1, { content: content[i] }))[0].revision,
        2,
      );
      assert.equal(
        (await patch(u, i, 1, { content: { ...content[i], by: "OUTDATED" } }))
          .length,
        0,
      );
      const note = await u.c.from("notes").insert({
        room,
        pos: i,
        body: "PRIVATE_NOTE " + i,
        byline: content[i].by,
      });
      if (note.error) throw Error(note.error.message);
    }),
  );
  const notes = await owner.from("notes").select("pos").eq("room", room);
  assert.equal(new Set(notes.data?.map((n) => n.pos)).size, 8);
  console.log(
    "8 edits saved. 8 stale writes refused. 8 private comments received.",
  );
  const approve = async (i: number) =>
    assert.equal(
      (await patch(assigned[i], i, 2, { approved: true }))[0].revision,
      3,
    );
  const publish = () =>
    owner
      .from("editions")
      .insert({ room, visibility: "public" })
      .select("id")
      .single();
  await Promise.all(assigned.slice(0, 7).map((_, i) => approve(i)));
  const early = await publish();
  assert.match(early.error?.message || "", /approval/i);
  await approve(7);
  const edition = await publish();
  assert(edition.data, edition.error?.message);
  const id = edition.data.id;
  try {
    const read = await guest
      .from("editions")
      .select("book")
      .eq("id", id)
      .single();
    const result = bookSchema.parse(read.data?.book);
    assert.deepEqual(
      result.pages,
      book.pages.map((p, i) => ({
        ...p,
        by: content[i].by,
        layers: p.layers.filter((l) => !l.hidden),
      })),
    );
    assert(!/PRIVATE_NOTE|DRAFT_PRIVATE|OUTDATED/.test(JSON.stringify(result)));
    console.log(
      "7 approvals blocked publication. 8 approvals released the book. Guest saw 8 matching pages, no private layers, private comments or stale edits.",
    );
  } finally {
    const retracted = await owner
      .from("editions")
      .delete()
      .eq("id", id)
      .select("id");
    assert.equal(retracted.data?.length, 1);
    assert.equal(
      (await guest.from("editions").select("id").eq("id", id)).data?.length,
      0,
    );
  }
  const released = await patch(first, 0, 3, { artist: null });
  assert.equal(released[0].revision, 4);
  const handover = await owner
    .from("leaves")
    .select("artist,content,approved")
    .eq("room", room)
    .eq("pos", 0)
    .single();
  assert.equal(handover.data?.artist, null);
  assert.equal(handover.data?.approved, false);
  assert.deepEqual(handover.data?.content, content[0]);
  console.log(
    "Guest access ended after withdrawal. Unclaim kept content and reset approval. PASS",
  );
}
exercise().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
