import { createClient } from "@aws-amplifygen3/backend-client-js";
import { samples, meta, layer } from "../lib/book";
import assert from "node:assert/strict";
const url = process.env.AMPLIFY_BACKEND_URL || "http://localhost:3001";
if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname))
  throw Error("Tests are local only");
function make() {
  return createClient(
    url,
    process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY || "hpk_v1.local",
  );
}
async function user() {
  const c = make(),
    { data, error } = await c.auth.signUp.email({
      name: "Tester",
      email: "fp" + crypto.randomUUID() + "@example.com",
      password: "Test!" + crypto.randomUUID(),
    });
  if (error) throw Error(error.message);
  if (!data?.user) throw Error("Local email verification required");
  return { c, id: data.user.id };
}
async function run() {
  const a = await user(),
    b = await user(),
    guest = make();
  assert.equal((await a.c.rpc("assist_caller")).data, a.id);
  assert((await guest.rpc("assist_caller")).error);
  assert(
    (await a.c.rpc("reserve_assist", { caller: a.id, ceiling: 100 })).error,
  );
  assert(
    (await a.c.from("assist_slots").insert({ member: a.id, slot: 1, turn: 1 }))
      .error,
  );
  const pages = structuredClone(samples[0].pages);
  pages[1].layers.push(
    layer("text", { text: "PRIVATE", hidden: true }),
    layer("text", { text: "visible" }),
  );
  const { data: room, error } = await a.c.rpc("make_issue", {
    details: meta(samples[0]),
    pages,
  });
  if (error) throw Error(error.message);
  const rows = (c: ReturnType<typeof make>) =>
    c.from("leaves").select("*").eq("room", room);
  assert.equal((await rows(a.c)).data?.length, 8);
  assert.equal((await rows(b.c)).data?.length, 0);
  assert(!(await rows(guest)).data?.length);
  const { data: r } = await a.c
    .from("rooms")
    .select("code")
    .eq("id", room)
    .single();
  assert(r);
  assert(!(await b.c.from("passes").insert({ code: r.code })).error);
  assert.equal((await rows(b.c)).data?.length, 8);
  const claim = (u: typeof a) =>
    u.c
      .from("leaves")
      .update({ artist: u.id })
      .eq("room", room)
      .eq("pos", 0)
      .eq("revision", 0)
      .select("*");
  const claims = await Promise.all([claim(a), claim(b)]);
  assert.equal(
    claims.reduce((s, x) => s + (x.data?.length || 0), 0),
    1,
  );
  const other = claims[0].data?.length ? b : a;
  assert(
    !(
      await other.c
        .from("leaves")
        .update({ content: {} })
        .eq("room", room)
        .eq("pos", 0)
        .select("pos")
    ).data?.length,
  );
  const publish = () =>
    a.c
      .from("editions")
      .insert({ room, visibility: "public" })
      .select("*")
      .single();
  assert((await publish()).error);
  for (const u of [a, b]) {
    const up = await u.c
      .from("leaves")
      .update({ artist: u.id })
      .eq("room", room)
      .is("artist", null);
    if (up.error) throw Error(up.error.message);
    const approve = await u.c
      .from("leaves")
      .update({ approved: true })
      .eq("room", room)
      .eq("artist", u.id);
    if (approve.error) throw Error(approve.error.message);
  }
  const out = await publish();
  if (out.error) throw Error(out.error.message);
  const id = out.data.id;
  const publicData = (
    await guest.from("editions").select("book").eq("id", id).single()
  ).data?.book;
  assert.equal(publicData.pages.length, 8);
  assert.equal(publicData.pages[1].layers.length, 1);
  assert.equal(publicData.pages[1].layers[0].text, "visible");
  assert(!JSON.stringify(publicData).includes("PRIVATE"));
  const post = await a.c
    .from("notes")
    .insert({ room, byline: "Author", body: "PRIVATE" });
  assert(!post.error);
  assert(!(await guest.from("notes").select("*")).data?.length);
  const original = (await rows(a.c)).data!.find((p) => p.pos === 1);
  const update = await a.c
    .from("leaves")
    .update({ content: { ...pages[1], text: "Updated" } })
    .eq("room", room)
    .eq("pos", 1)
    .eq("revision", original.revision)
    .select("*");
  assert.equal(update.data?.[0]?.approved, false);
  assert(
    !(
      await a.c
        .from("leaves")
        .update({ approved: true })
        .eq("room", room)
        .eq("pos", 1)
        .eq("revision", original.revision)
        .select("*")
    ).data?.length,
  );
  assert((await publish()).error);
  assert.notEqual(
    (await guest.from("editions").select("book").eq("id", id).single()).data
      ?.book.pages[1].text,
    "Updated",
  );
  assert(
    !(
      await a.c
        .from("rooms")
        .update({ code: crypto.randomUUID() })
        .eq("id", room)
    ).error,
  );
  assert.equal((await rows(b.c)).data?.length, 0);
  assert(!(await a.c.from("editions").delete().eq("id", id)).error);
  assert.equal(
    (await guest.from("editions").select("book").eq("id", id)).data?.length,
    0,
  );
  console.log(
    "PASS: 2 accounts, 8 pages, guest denial, atomic claim, ownership, approval gate, anonymous publication, revocation and withdrawal",
  );
}
run()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
