import { bookSchema, type Book } from "./book";
const database = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("foldpress-studio", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("drafts", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
export async function drafts(value?: Book | string): Promise<Book[]> {
  const db = await database();
  return new Promise((ok, fail) => {
    const tx = db.transaction("drafts", value ? "readwrite" : "readonly"),
      store = tx.objectStore("drafts");
    if (typeof value === "string") store.delete(value);
    else if (value) store.put(value);
    const all = store.getAll();
    tx.oncomplete = () => {
      db.close();
      ok(all.result.map((d) => bookSchema.parse(d)));
    };
    tx.onabort = () => {
      db.close();
      fail(tx.error);
    };
  });
}
export const go = (hash: string) => {
  location.hash = hash;
};
const ROOM_LINKS_KEY = "foldpress-room-links";
function readRoomLinks(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ROOM_LINKS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}
export function setRoomLink(draftId: string, roomId: string) {
  try {
    const links = readRoomLinks();
    links[draftId] = roomId;
    localStorage.setItem(ROOM_LINKS_KEY, JSON.stringify(links));
  } catch {}
}
export function getRoomLink(draftId: string): string | undefined {
  return readRoomLinks()[draftId];
}
export function clearRoomLink(draftId: string, roomId?: string) {
  try {
    const links = readRoomLinks();
    let changed = false;
    if (draftId && draftId in links) {
      delete links[draftId];
      changed = true;
    }
    if (roomId) {
      for (const [k, v] of Object.entries(links)) {
        if (v === roomId) {
          delete links[k];
          changed = true;
        }
      }
    }
    if (changed) localStorage.setItem(ROOM_LINKS_KEY, JSON.stringify(links));
  } catch {}
}
export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function importPhoto(file: File) {
  if (!/image\/(jpeg|png|webp)/.test(file.type) || file.size > 12e6)
    throw Error("Choose a PNG, JPEG or WebP under 12 MB.");
  const img = await createImageBitmap(file),
    canvas = document.createElement("canvas");
  const factor = Math.min(1, 1150 / Math.max(img.width, img.height));
  canvas.width = img.width * factor;
  canvas.height = img.height * factor;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  const src = canvas.toDataURL("image/webp", 0.76);
  if (src.length > 610000)
    throw Error(
      "This photograph is too detailed. Crop it or try a smaller image.",
    );
  return {
    src,
    w: 336,
    h: Math.min(470, (336 * canvas.height) / canvas.width),
  };
}
