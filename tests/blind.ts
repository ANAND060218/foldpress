import { createClient } from "@aws-amplifygen3/backend-client-js";
import { empty, createBook, meta, layer, bookSchema } from "../lib/book";
import assert from "node:assert/strict";
function client() {
  return createClient("http://localhost:3001", "hpk_v1.local");
}
async function artist() {
  const c = client();
  const { error, data } = await c.auth.signUp.email({
    name: "Relay",
    email: crypto.randomUUID() + "@example.com",
    password: "Blind!" + crypto.randomUUID(),
  });
  if (error || !data?.user) throw Error(error?.message);
  return { c, id: data.user.id };
}
async function run() {
  const a = await artist(),
    b = await artist(),
    guest = client();
  const book = createBook("Blind test", "Team");
  const seed = await a.c.rpc("make_issue", {
    details: { ...meta(book), relay: "blind" },
    pages: book.pages,
  });
  const room = seed.data;
  assert(room, seed.error?.message);
  const r = await a.c.from("rooms").select("code").eq("id", room).single();
  assert(r.data);
  const join = await b.c.from("passes").insert({ code: r.data.code });
  assert(!join.error, join.error?.message);
  const frames = async (c: typeof guest) => {
    const rows = await c.from("blind_frames").select("*").eq("room", room);
    assert(!rows.error, rows.error?.message);
    return rows.data!;
  };
  const patch = async (
    u: typeof a,
    i: number,
    data: Record<string, unknown>,
  ) => {
    const result = await u.c
      .from("leaves")
      .update(data)
      .eq("room", room)
      .eq("pos", i)
      .select("revision")
      .single();
    assert(result.data, result.error?.message);
    return result.data.revision;
  };
  for (let i = 0; i < 8; i++) {
    const u = i % 2 ? a : b;
    const expected = await patch(u, i, { artist: u.id });
    const artwork = {
      ...empty(),
      text: "Private " + i,
      layers: [layer("text", { text: "draft only", hidden: true })],
    };
    const args = { issue: room, slot: i, expected, artwork };
    const res = await u.c.rpc("save_blind", args);
    assert(!res.error, res.error?.message);
    assert((await u.c.rpc("save_blind", args)).error);
    if (i !== 7) await patch(u, i, { approved: true });
  }
  for (const u of [a, b]) {
    const visible = await frames(u.c);
    assert.equal(visible.length, 4);
    assert(visible.every((row) => row.artist === u.id));
    const raw = await u.c.from("leaves").select("*").eq("room", room);
    assert.equal(raw.data?.length, 8);
    assert(!JSON.stringify(raw.data).includes("Private"));
  }
  const release = () =>
    a.c
      .from("editions")
      .insert({ room, visibility: "public" })
      .select("id")
      .single();
  assert((await release()).error);
  console.log(
    "Blind relay at 7 approvals: owner and guest each received only their four artworks. Board clean. Stale saves blocked.",
  );
  await patch(a, 7, { approved: true });
  for (const u of [a, b]) assert.equal((await frames(u.c)).length, 8);
  const edition = await release();
  assert(edition.data, edition.error?.message);
  const id = edition.data.id;
  try {
    const out = await guest
      .from("editions")
      .select("book")
      .eq("id", id)
      .single();
    assert(out.data);
    assert.equal(bookSchema.parse(out.data.book).pages[0].text, "Private 0");
    assert(!JSON.stringify(out.data).includes("draft only"));
    await patch(a, 7, { approved: false });
    assert.equal((await frames(b.c)).length, 4);
    await patch(a, 7, { artist: null });
    await patch(b, 7, { artist: b.id });
    assert.equal((await frames(b.c)).length, 4);
    await patch(b, 7, { artist: null });
    await patch(a, 7, { artist: a.id });
    assert.equal((await frames(a.c)).length, 4);
    console.log(
      "PASS: eighth approval reveal, anonymous snapshot, privacy after reopening, release and reclaim.",
    );
  } finally {
    assert(!(await a.c.from("editions").delete().eq("id", id)).error);
  }
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
