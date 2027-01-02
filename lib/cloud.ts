import { createClient } from "@aws-amplifygen3/backend-client-js";
import { modes, orderBy, filters, type Publish, type Mode } from "./shelf";
import {
  pageSchema,
  meta,
  bookSchema,
  type Book,
  type Page,
  type Meta,
} from "./book";
export type User = {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
};
export const backend =
  typeof window !== "undefined" &&
  process.env.NEXT_PUBLIC_CLOUD &&
  process.env.NEXT_PUBLIC_KEY
    ? createClient(process.env.NEXT_PUBLIC_CLOUD, process.env.NEXT_PUBLIC_KEY)
    : null;
function client() {
  if (!backend)
    throw Error(
      "Cloud is unavailable. Start via aws amplifygen3 local run or open the Amplify web app.",
    );
  return backend;
}
export async function checked<T>(
  promise: PromiseLike<{ data: T; error: unknown }>,
): Promise<NonNullable<T>> {
  const { data, error } = await promise;
  if (error)
    throw Error(
      (error as Error).message || "Could not complete the request. Try again.",
    );
  return data as NonNullable<T>;
}
export async function session() {
  if (!backend) return null;
  const data = await checked(backend.auth.getSession());
  return (data?.session?.user as User) || null;
}
export async function identify(email: string, password: string, name?: string) {
  const auth = client().auth;
  if (name) {
    await checked(
      auth.signUp.email({
        email,
        password,
        name,
        callbackURL: location.origin,
      }),
    );
  } else await checked(auth.signIn.email({ email, password }));
  return session();
}
export type Room = {
  id: string;
  info: Meta;
  owner_id: string;
  code: string;
  prompt: string;
  is_open: boolean;
  one_slot: boolean;
  max_per_member?: number;
  review_required: boolean;
};
export type BoardRequest = {
  id: string;
  room: string;
  pos: number;
  requester: string;
  byline: string;
  status: "pending" | "approved" | "declined";
  created: string;
};
export type Leaf = {
  artist: string | null;
  host_ok: boolean;
  revision: number;
  approved: boolean;
  pos: number;
  content: Page;
};
export type Note = {
  member: string;
  id: string;
  byline: string;
  pos: number | null;
  body: string;
  created: string;
  has_voice: boolean;
};
export async function createRoom(book: Book) {
  if (book.pages.some((p) => new Blob([JSON.stringify(p)]).size > 700000))
    throw Error(
      "Reduce large photos before sharing. The limit is 700 KB per page.",
    );
  return String(
    await checked(
      client().rpc("make_issue", { details: meta(book), pages: book.pages }),
    ),
  );
}
export const myRooms = async () =>
  (await checked(
    client().from("rooms").select("*").order("created", { ascending: false }),
  )) as Room[];
export async function join(code: string) {
  const c = client();
  if (!(await checked(c.from("passes").select("code").eq("code", code))).length)
    await checked(c.from("passes").insert({ code }));
  const [room] = await checked(c.from("rooms").select("id").eq("code", code));
  if (!room) throw Error("Invitation expired or incorrect.");
  return room.id as string;
}
export const getRoom = async (id: string) =>
  (await checked(
    client().from("rooms").select("*").eq("id", id).single(),
  )) as Room;
export async function board(id: string, blind: boolean) {
  const rows = await pagesFor(id);
  if (!blind) return { rows, delay: 0 };
  const files = (await checked(
    client().from("blind_frames").select("*").eq("room", id),
  )) as { pos: number; artist: string; content: Page }[];
  for (const f of files) {
    const row = rows[f.pos];
    if (row?.artist === f.artist) row.content = f.content;
  }
  const delay = rows.every((row) => row.approved)
    ? Number(await checked(client().rpc("reveal_delay", { issue: id })))
    : 0;
  return { rows, delay };
}
export async function saveBlind(id: string, row: Leaf, content: Page) {
  if (new Blob([JSON.stringify(content)]).size > 700000)
    throw Error("Reduce your photo size to fit the room.");
  const revision = Number(
    await checked(
      client().rpc("save_blind", {
        issue: id,
        slot: row.pos,
        expected: row.revision,
        artwork: content,
      }),
    ),
  );
  return { ...row, revision, content, approved: false };
}
export const pagesFor = async (id: string) =>
  (await checked(
    client().from("leaves").select("*").eq("room", id).order("pos"),
  )) as Leaf[];
export const revisionsFor = async (id: string) =>
  (await checked(
    client().from("leaves").select("pos,revision").eq("room", id).order("pos"),
  )) as { pos: number; revision: number }[];
export const notesFor = async (id: string) =>
  (
    (await checked(
      client()
        .from("notes")
        .select("member,id,byline,pos,body,created,has_voice")
        .eq("room", id)
        .order("created", { ascending: false })
        .limit(80),
    )) as Note[]
  ).reverse();
export async function message(
  room: string,
  pos: number | null,
  body: string,
  byline: string,
  voice?: string,
) {
  await checked(
    client()
      .from("notes")
      .insert({ room, pos, body, byline: byline.slice(0, 40), voice }),
  );
}
export const removeNote = (id: string) =>
  checked(client().from("notes").delete().eq("id", id));
export const voiceNote = async (id: string) =>
  (await checked(client().from("notes").select("voice").eq("id", id).single()))
    .voice;
export async function changePage(
  room: string,
  row: Leaf,
  patch: Partial<Pick<Leaf, "artist" | "approved" | "content">>,
) {
  const [saved] = (await checked(
    client()
      .from("leaves")
      .update(patch)
      .eq("room", room)
      .eq("pos", row.pos)
      .eq("revision", row.revision)
      .select("*"),
  )) as Leaf[];
  if (!saved)
    throw Error("This page has changed. Keep a local copy before reloading.");
  return saved;
}
export const editions = async (room: string) =>
  (await checked(
    client()
      .from("editions")
      .select("id,created")
      .eq("room", room)
      .order("created", { ascending: false }),
  )) as { id: string; created: string }[];
export async function release(room: string, options: Publish) {
  return (
    await checked(
      client()
        .from("editions")
        .insert({ room, ...options })
        .select("id")
        .single(),
    )
  ).id as string;
}
export const withdraw = async (id: string) =>
  checked(
    client().from("editions").delete().eq("id", id).select("id").single(),
  );
export const deleteRoom = async (id: string) =>
  checked(client().from("rooms").delete().eq("id", id).select("id").single());
export const rotate = async (id: string) =>
  checked(
    client()
      .from("rooms")
      .update({ code: crypto.randomUUID() })
      .eq("id", id)
      .select("code")
      .single(),
  );
export function assemble(room: Room, leaves: Leaf[]) {
  return bookSchema.parse({
    ...room.info,
    id: room.id,
    pages: leaves.map((l) => l.content),
  });
}

export type Edition = {
  book: Book;
  visibility: Publish["visibility"];
  share_mode: Mode;
  allow_remixes: boolean;
};
export async function readEdition(issue: string): Promise<Edition> {
  const data = (await checked(
    client().rpc("read_edition", { issue }),
  )) as Edition;
  if (!data || !Object.hasOwn(modes, data.share_mode))
    throw Error("Edition unavailable");
  return { ...data, book: bookSchema.parse(data.book) };
}
export type Entry = Publish & {
  id: string;
  published_at: string;
  likes_count: number;
  remix_count: number;
  cover: Book;
  liked: boolean;
  credits: string[];
  allow_remixes: boolean;
};
export async function shelf(
  order: keyof typeof orderBy,
  mode: string,
  tag: string,
  offset: number,
  user?: string,
) {
  let q = client().from("showcase").select("*");
  const f = filters(mode, tag);
  if (f.mode) q = q.eq("share_mode", f.mode);
  if (f.theme) q = q.eq("theme_tag", f.theme);
  const rows = (await checked(
    q
      .order(orderBy[order], { ascending: false })
      .order("id")
      .range(offset, offset + 7),
  )) as Entry[];
  const liked =
    user && rows.length
      ? await checked(
          client()
            .from("edition_likes")
            .select("edition_id")
            .eq("user_id", user)
            .in(
              "edition_id",
              rows.map((v) => v.id),
            ),
        )
      : [];
  return rows.flatMap((r) => {
    const cover = bookSchema.safeParse({
      ...r.cover,
      pages: Array(8).fill(r.cover?.pages?.[0]),
    });
    return cover.success
      ? [
          {
            ...r,
            cover: cover.data,
            liked: liked.some((v) => v.edition_id === r.id),
          },
        ]
      : [];
  });
}
export async function like(id: string, user: string, liked: boolean) {
  const q = client().from("edition_likes");
  await checked(
    liked
      ? q.delete().eq("edition_id", id).eq("user_id", user).select("edition_id")
      : q.insert({ edition_id: id }).select("edition_id"),
  );
}
export const countRemix = (issue: string) =>
  checked(client().rpc("count_remix", { issue }));
export type Board = {
  id: string;
  prompt: string;
  slots: number[];
  blind: boolean;
  one_slot: boolean;
};
export const boards = async () =>
  (await checked(client().rpc("open_boards"))) as Board[];
export const claimBoard = (issue: string, slot: number) =>
  checked(client().rpc("claim_board", { issue, slot }));
export const settings = (
  id: string,
  prompt: string,
  is_open: boolean,
  max_per_member: number,
) =>
  checked(
    client()
      .from("rooms")
      .update({
        prompt,
        is_open,
        one_slot: max_per_member === 1,
        max_per_member,
      })
      .eq("id", id)
      .select("id")
      .single(),
  );
export const boardRequests = async (room: string) =>
  (await checked(
    client()
      .from("board_requests")
      .select("*")
      .eq("room", room)
      .eq("status", "pending")
      .order("created", { ascending: true }),
  )) as BoardRequest[];
export const requestBoardSlot = (
  issue: string,
  slot: number,
  display_name: string,
) =>
  checked(client().rpc("request_board_slot", { issue, slot, display_name }));
export const reviewBoardRequest = (req_id: string, accept: boolean) =>
  checked(client().rpc("review_board_request", { req_id, accept }));
export const moderate = (issue: string, row: Leaf, archive: boolean) =>
  checked(
    client().rpc("review_page", {
      issue,
      slot: row.pos,
      expected: row.revision,
      archive,
    }),
  );
export type Version = { id: number; content: Page; saved_at: string };
export async function history(room: string, pos: number) {
  const rows = (await checked(
    client()
      .from("page_versions")
      .select("*")
      .eq("room", room)
      .eq("pos", pos)
      .order("id", { ascending: false })
      .limit(5),
  )) as Version[];
  return rows.map((r) => ({ ...r, content: pageSchema.parse(r.content) }));
}
export type Settings = {
  handle: string;
  display_name: string;
  short_bio: string;
  profile_visibility: "public" | "private";
  show_likes_count: boolean;
  show_avatar_publicly: boolean;
  allow_remixes_default: boolean;
  avatar: string | null;
};
export const defaults: Settings = {
  handle: "",
  display_name: "",
  short_bio: "",
  profile_visibility: "private",
  show_likes_count: false,
  show_avatar_publicly: false,
  allow_remixes_default: true,
  avatar: null,
};
export const highlights = async () =>
  (await checked(client().rpc("community_picks"))) as {
    top?: { title: string; id: string; n: number };
    remix?: { title: string; id: string; n: number };
  };
export async function mySettings() {
  const rows = await checked(client().from("profiles").select("*").limit(1));
  return { ...defaults, ...(rows[0] || {}) } as Settings;
}
export async function saveSettings(profile: Settings) {
  const {
    handle,
    display_name,
    short_bio,
    profile_visibility,
    show_likes_count,
    show_avatar_publicly,
    allow_remixes_default,
    avatar,
  } = profile;
  const q = client().from("profiles");
  const data = {
    handle,
    display_name,
    short_bio,
    profile_visibility,
    show_likes_count,
    show_avatar_publicly,
    allow_remixes_default,
    avatar,
  };
  return checked(
    (await mySettings()).handle
      ? q
          .update(data)
          .eq("handle", (await mySettings()).handle)
          .select("handle")
          .single()
      : q.insert(data).select("handle").single(),
  );
}
export type Creator = Pick<
  Settings,
  "handle" | "display_name" | "short_bio" | "avatar"
> & {
  likes: number | null;
  badges: string[];
  stories: { id: string; title: string; host: boolean }[];
};
export const creator = async (slug: string) =>
  (await checked(client().rpc("creator", { slug }))) as Creator;
export const creditLinks = async (issue: string) =>
  (await checked(client().rpc("credit_links", { issue }))) as {
    pos: number;
    handle: string;
  }[];
export const myPublications = async () =>
  (await checked(client().rpc("my_publications"))) as {
    id: string;
    title: string;
    visibility: string;
  }[];
export const request = async (kind: string, details: string) =>
  checked(
    client()
      .from("account_requests")
      .insert({ kind, details })
      .select("kind")
      .single(),
  );
export const requests = async () =>
  (await checked(client().from("account_requests").select("kind,sent"))) as {
    kind: string;
    sent: string;
  }[];
export const cancelRequest = (kind: string) =>
  checked(
    client().from("account_requests").delete().eq("kind", kind).select("kind"),
  );
export async function backup(id: string) {
  const mine = async (table: string, field: string) =>
    checked(client().from(table).select("*").eq(field, id));
  const [
    profile,
    notes,
    likes,
    pages,
    blind,
    history,
    questions,
    publications,
  ] = await Promise.all([
    mySettings(),
    mine("notes", "member"),
    mine("edition_likes", "user_id"),
    mine("leaves", "artist"),
    mine("blind_frames", "artist"),
    mine("page_versions", "artist"),
    mine("account_requests", "member"),
    myPublications(),
  ]);
  return {
    profile,
    notes,
    likes,
    pages,
    blind,
    history,
    questions,
    publications,
  };
}
