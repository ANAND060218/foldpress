import { z } from "zod";
import { nodeSchema, imageData, type Layer } from "./book";
export const tags = ["Person", "Pet", "Object", "Prop"] as const;
export const finishes = [
  "Original",
  "Comic Ink",
  "Pop-Art",
  "Sketch",
  "White Sticker Border",
] as const;
export type Tag = (typeof tags)[number];
export type Finish = (typeof finishes)[number];
export const limit = 240000;
export const thumbnailLimit = 18000;
export const castName = z
  .string()
  .trim()
  .min(1)
  .max(25)
  .regex(/^[^@<>\x00-\x1f]+$/);
export const castEntry = z
  .object({
    name: castName,
    tag: z.enum(tags),
    finish: z.enum(finishes),
    thumb: imageData.refine((v) => v.length <= thumbnailLimit).optional(),
    item: nodeSchema,
  })
  .strict()
  .superRefine((v, c) => {
    const l = v.item;
    if (
      l.kind === "photo"
        ? !l.src || l.src.length > limit || !v.thumb
        : l.src || ["text", "bubble"].includes(l.kind)
    ) {
      c.addIssue({
        code: "custom",
        message: "Invalid illustration or oversized cast photo.",
      });
    }
  });
export type Entry = z.infer<typeof castEntry>;
export function putInCast(entries: Entry[], value: Entry, replaces?: string) {
  const next = castEntry.parse(value);
  const others = entries.filter((v) => v.name !== replaces);
  if (others.length >= 48)
    throw Error("My cast holds 48 presets. Remove one first.");
  if (others.some((v) => v.name.toLowerCase() === next.name.toLowerCase()))
    throw Error(
      "That name is taken. Pick another name or rename the existing preset.",
    );
  return [next, ...others];
}
export function place(entry: Entry, x = 115, y = 141, max = 190): Layer {
  const l = entry.item;
  const width = Math.max(1, l.w),
    height = Math.max(1, l.h),
    scale = max / Math.max(width, height);
  const w = width * scale,
    h = height * scale;
  return nodeSchema.parse({
    ...l,
    id: crypto.randomUUID(),
    role: entry.name,
    locked: false,
    hidden: false,
    x: x + (max - w) / 2,
    y: y + (max - h) / 2,
    w,
    h,
  });
}
const oldKey = "foldpress:cast:1";
function openCast() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("foldpress-cast", 1);
    r.onerror = () => reject(r.error);
    r.onupgradeneeded = () => {
      const store = r.result.createObjectStore("presets");
      let legacy: unknown = [];
      try {
        legacy = JSON.parse(localStorage.getItem(oldKey) || "[]");
      } catch {}
      const entries: Entry[] = [];
      if (Array.isArray(legacy))
        for (const item of legacy.slice(0, 48)) {
          const saved = castEntry.safeParse({
            name: item?.role,
            tag: "Person",
            finish: "Original",
            item,
          });
          if (saved.success && item.asset && item.kind === "star")
            entries.push(saved.data);
        }
      store.put(entries, "library");
      if (entries.length)
        r.transaction!.oncomplete = () => {
          try {
            localStorage.removeItem(oldKey);
          } catch {}
        };
    };
    r.onsuccess = () => resolve(r.result);
  });
}
export async function presets(update?: (entries: Entry[]) => Entry[]) {
  const db = await openCast();
  try {
    return await new Promise<Entry[]>((resolve, reject) => {
      const tx = db.transaction("presets", update ? "readwrite" : "readonly"),
        store = tx.objectStore("presets"),
        result = store.get("library");
      let value: Entry[] = [];
      tx.oncomplete = () => resolve(value);
      tx.onabort = () =>
        reject(
          Error("Unable to store this preset. Check available device storage."),
        );
      result.onsuccess = () => {
        try {
          value = castEntry
            .array()
            .max(48)
            .parse(result.result || []);
          if (update) {
            value = update(value);
            store.put(value, "library");
          }
        } catch (e) {
          reject(e);
          tx.abort();
        }
      };
    });
  } finally {
    db.close();
  }
}
