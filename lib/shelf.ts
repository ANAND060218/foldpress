export const tags = [
  "Everyday",
  "Comics",
  "Memoir",
  "Poetry",
  "Travel",
  "Campus",
  "Food",
  "Art",
] as const;
export const modes = {
  book: "Book only",
  book_print: "Book + Print",
  book_video: "Book + Video",
} as const;
export type Mode = keyof typeof modes;
export type Publish = {
  allow_remixes: boolean;
  visibility: "unlisted" | "public";
  share_mode: Mode;
  theme_tag: (typeof tags)[number];
};
export const orderBy = {
  Newest: "published_at",
  "Most liked": "likes_count",
  Remixes: "remix_count",
} as const;
export const defaultRelease: Publish = {
  allow_remixes: true,
  visibility: "unlisted",
  share_mode: "book",
  theme_tag: "Everyday",
};
export const canPrint = (mode: Mode) => mode === "book_print";
export const canWatch = (mode: Mode) => mode === "book_video";
export const toggleLike = (liked: boolean, count: number) => ({
  liked: !liked,
  count: Math.max(0, count + (liked ? -1 : 1)),
});
export function filters(mode: string, theme: string) {
  return {
    mode: Object.hasOwn(modes, mode) ? mode : "",
    theme: tags.find((t) => t === theme) || "",
  };
}
