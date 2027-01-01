import { createClient } from "@aws-amplifygen3/backend-client-js";
import { meta, bookSchema, type Book, type Page, type Meta } from "./book";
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
export type Room = { id: string; info: Meta; owner_id: string; code: string };
export type Leaf = {
  artist: string | null;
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
export async function read(id: string) {
  const row = await checked(
    client().from("editions").select("book").eq("id", id).single(),
  );
  return bookSchema.parse(row.book);
}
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
export async function release(room: string) {
  return (
    await checked(
      client().from("editions").insert({ room }).select("id").single(),
    )
  ).id as string;
}
export const withdraw = async (id: string) =>
  checked(
    client().from("editions").delete().eq("id", id).select("id").single(),
  );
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
