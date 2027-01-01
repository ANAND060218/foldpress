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
  const owner = await user(),
    a = await user(),
    b = await user(),
    guest = make();
  const ok = (res: any) => {
    if (res.error) throw Error(res.error.message);
    return res.data;
  };
  const id = ok(
    await owner.c.rpc("make_issue", {
      details: meta(samples[0]),
      pages: samples[0].pages,
    }),
  );
  const h = owner.c;
  const config = (one_slot: boolean) =>
    h
      .from("rooms")
      .update({ is_open: true, prompt: "A morning in the city", one_slot })
      .eq("id", id)
      .select("id");
  ok(await config(true));
  const feed = ok(await guest.rpc("open_boards"));
  assert(
    feed.some(
      (v: any) => v.id === id && v.slots.length === 8 && !v.code && !v.info,
    ),
  );
  const claim = (c: typeof h, slot: number) =>
    c.rpc("claim_board", { issue: id, slot });
  assert((await claim(guest, 0)).error);
  const pointer = (c: typeof h, x: number) =>
    c.rpc("sync_pointer", {
      r: id,
      p: 0,
      n: "Workshop",
      px: x,
      py: 28,
      ink: [],
    });
  assert((await pointer(guest, 24)).error);
  assert((await pointer(a.c, 24)).error);
  assert((await h.rpc("reserve_narration", { caller: owner.id })).error);
  assert.equal(ok(await pointer(h, 24)).length, 0);
  const claims = await Promise.all([claim(a.c, 0), claim(a.c, 1)]);
  assert.equal(claims.filter((t) => !t.error).length, 1);
  const first = claims[0].error ? 1 : 0;
  assert((await claim(b.c, first)).error);
  const peers = ok(await pointer(a.c, 16));
  assert.equal(peers[0].xpos, 24);
  assert.equal(ok(await pointer(h, 33))[0].xpos, 16);
  assert((await pointer(a.c, 999)).error);
  ok(await a.c.from("live_pointers").delete().eq("room", id));
  assert.equal(ok(await pointer(h, 33)).length, 0);
  console.log(
    "PASS live pointer isolation, movement, removal and restricted narration ledger",
  );
  const patch = (c: typeof h, p: number, x: any) =>
    c.from("leaves").update(x).eq("room", id).eq("pos", p).select("*");
  const row = await patch(a.c, 1 - first, { artist: a.id });
  assert(row.error || !row.data?.length);
  assert(!(await guest.from("leaves").select("*").eq("room", id)).data?.length);
  console.log(
    "PASS no guest claim, atomic claim, unique slot even via direct save",
  );
  ok(await config(false));
  const review = (slot: number, expected: number, archive = false) =>
    h.rpc("review_page", { issue: id, slot, expected, archive });
  const now = ok(
    await patch(a.c, first, {
      content: { ...samples[0].pages[first], text: "Earlier" },
    }),
  )[0];
  const next = ok(
    await patch(a.c, first, {
      content: { ...samples[0].pages[first], text: "Later" },
    }),
  )[0];
  const versions = (c: typeof h) =>
    c.from("page_versions").select("*").eq("room", id);
  assert(
    ok(await versions(a.c)).some((v: any) => v.content.text === "Earlier"),
  );
  assert.equal(ok(await versions(h)).length, 0);
  assert.equal((await review(first, now.revision, true)).data, null);
  ok(await review(first, next.revision, true));
  const reset = ok(
    await h.from("leaves").select("*").eq("room", id).eq("pos", first),
  )[0];
  assert(!reset.artist && !reset.approved && !reset.content.text);
  console.log("PASS private history, host moderation and stale revision check");
  const publish = (visibility: string) =>
    h
      .from("editions")
      .insert({
        room: id,
        visibility,
        share_mode: "book_print",
        theme_tag: "Art",
      })
      .select("id")
      .single();
  for (let i = 0; i < 8; i++) {
    ok(await claim(b.c, i));
    const x = ok(await patch(b.c, i, { approved: true }))[0];
    if (i === 7) assert((await publish("public")).error);
    ok(await review(i, x.revision));
  }
  const hidden = ok(await publish("unlisted")).id;
  const shown = ok(await publish("public")).id;
  const find = (issue: string) =>
    guest
      .from("editions")
      .select("id,book,likes_count,remix_count")
      .eq("id", issue);
  assert.equal(ok(await find(hidden)).length, 0);
  assert.equal(
    ok(await guest.rpc("read_edition", { issue: hidden })).book.pages.length,
    8,
  );
  assert.equal(ok(await find(shown)).length, 1);
  const shelf = ok(await guest.from("showcase").select("*").eq("id", shown));
  assert.equal(shelf[0].cover.pages.length, 1);
  const slug = "ink-" + id.slice(0, 8);
  const p = (c: typeof h, name: string) =>
    c
      .from("profiles")
      .insert({
        handle: name,
        display_name: "Evening Ink",
        short_bio: "Illustrator",
      })
      .select("handle");
  ok(await p(h, slug));
  assert((await p(a.c, slug)).error);
  const profile = (c: typeof h, name = slug) =>
    c.rpc("creator", { slug: name });
  assert.equal((await profile(guest)).data, null);
  assert.equal((await profile(a.c)).data, null);
  assert.equal(
    ok(await a.c.from("profiles").select("handle").eq("handle", slug)).length,
    0,
  );
  assert(
    (
      await h
        .from("profiles")
        .update({ display_name: "test@example.com" })
        .eq("handle", slug)
    ).error,
  );
  ok(
    await h
      .from("profiles")
      .update({ profile_visibility: "public" })
      .eq("handle", slug),
  );
  const publicInfo = ok(await profile(guest));
  assert.equal(publicInfo.likes, null);
  assert.equal(publicInfo.avatar, null);
  assert.equal(publicInfo.stories.length, 1);
  assert(
    publicInfo.badges.includes("Story Starter") &&
      publicInfo.badges.includes("First Issue"),
  );
  assert(
    !JSON.stringify(publicInfo).includes("@") &&
      !JSON.stringify(publicInfo).includes(owner.id),
  );
  ok(
    await h
      .from("profiles")
      .update({ show_likes_count: true })
      .eq("handle", slug),
  );
  const other = "artist-" + id.slice(0, 8);
  ok(await p(b.c, other));
  ok(
    await b.c
      .from("profiles")
      .update({ profile_visibility: "public" })
      .eq("handle", other),
  );
  assert(ok(await profile(guest, other)).badges.includes("Collaborator"));
  assert.equal(ok(await guest.rpc("credit_links", { issue: shown })).length, 8);
  assert(!JSON.stringify(shelf[0].credits).includes("@"));
  assert.equal(
    ok(await guest.rpc("credit_links", { issue: hidden })).length,
    0,
  );
  console.log(
    "PASS private profiles, safe projection, consent, credit links and earned milestones",
  );
  const like = (c: typeof h, edition_id: string) =>
    c.from("edition_likes").insert({ edition_id });
  assert((await like(guest, shown)).error && (await like(a.c, hidden)).error);
  ok(await like(a.c, shown));
  assert((await like(a.c, shown)).error);
  assert.equal(ok(await find(shown))[0].likes_count, 1);
  assert.equal(ok(await profile(guest)).likes, 1);
  assert.equal(ok(await guest.rpc("community_picks")).top.n, 1);
  assert(ok(await profile(guest)).badges.includes("Community Pick"));
  assert.equal(
    ok(await b.c.from("edition_likes").select("*").eq("edition_id", shown))
      .length,
    0,
  );
  ok(await a.c.from("edition_likes").delete().eq("edition_id", shown));
  assert.equal(ok(await find(shown))[0].likes_count, 0);
  assert.equal(ok(await guest.rpc("count_remix", { issue: shown })), 1);
  assert.equal(ok(await find(shown))[0].remix_count, 1);
  ok(await b.c.rpc("count_remix", { issue: shown }));
  assert(ok(await profile(guest, other)).badges.includes("Remixer"));
  assert.equal(ok(await guest.rpc("community_picks")).remix.n, 2);
  ok(await h.from("editions").delete().eq("room", id));
  assert.equal((await guest.rpc("read_edition", { issue: hidden })).data, null);
  ok(await h.from("rooms").update({ is_open: false }).eq("id", id));
  assert.equal(ok(await b.c.from("rooms").select("id").eq("id", id)).length, 0);
  console.log(
    "PASS approval gate, unlisted privacy, anonymous public read, unique likes, remix count, withdrawal, back to invite only",
  );
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
