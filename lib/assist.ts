import { motifs, covers, type Book } from "./book";
export type Task = "panels" | "caption" | "alt";
export function localDraft(task: Task, words: string, b: Book, index: number) {
  const p = b.pages[index];
  if (task === "alt") {
    const parts = [
      !p.layout
        ? covers[b.cover] + " cover of " + b.title
        : p.art !== 8
          ? motifs[p.art] + " illustration"
          : "",
      b.connected ? "a continuous line crossing the page" : "",
      ...p.layers
        .filter((l) => !l.hidden)
        .map(
          (l) =>
            l.stamp ||
            (
              {
                photo: "photo (describe the subject)",
                bubble: "speech bubble",
                pen: "ink drawing",
                text: "text",
                rect: "rectangle",
              } as Record<string, string>
            )[l.kind] ||
            l.kind,
        ),
    ];
    return (
      [...new Set(parts.filter(Boolean))].join(", ").slice(0, 400) ||
      "A blank page."
    );
  }
  const s = words.trim().replace(/\s+/g, " ");
  if (task === "caption") {
    const shorter = s
      .replace(/\b(?:really|actually|very|basically|literally|just)\s+/gi, "")
      .replace(/\bin order to\b/gi, "to")
      .replace(/\bat this point in time\b/gi, "now")
      .trim();
    if (shorter.length < s.length && shorter) return shorter;
    return (
      s.match(/^.{12,90}?[.!?](?=\s)/u)?.[0] ||
      (s.length > 72 ? s.slice(0, 70).replace(/\s+\S*$/, "") + "…" : s)
    );
  }
  const beats = words
    .split(/\n+|(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (beats.length === 4) return beats.join("\n");
  const tokens = s.split(" ");
  if (tokens.length < 4)
    return [s, "What changed?", "What did you do?", "And now?"].join("\n");
  const lines = [];
  for (let i = 4; i > 0; i--)
    lines.push(tokens.splice(0, Math.ceil(tokens.length / i)).join(" "));
  return lines.join("\n");
}
export function checkedAnswer(task: Task, s: string, original: string) {
  const answer = s.trim().replace(/^["“]|["”]$/gu, "");
  if (!answer || answer.length > 400) throw Error("Invalid output");
  if (task === "panels") {
    const lines = answer
      .split(/\n+/)
      .map((l) => l.replace(/^(?:panel\s*)?[1-4][.):-]\s*/i, "").trim());
    if (lines.length !== 4 || lines.some((l) => !l || l.length > 48))
      throw Error("Panels do not fit");
    return lines.join("\n");
  }
  if (task === "caption" && answer.length >= original.length)
    throw Error("Caption was not shortened");
  return answer;
}

export const prompts = {
  alt: "Describe only the visible artwork in one concrete sentence of at most 160 characters for a screen reader. Do not transcribe text or guess identities.",
  panels:
    "Turn the story into four connected first-person comic beats. Give a setup, disruption, response and ending. Output EXACTLY four lines, one short speech bubble per line, each at most 36 characters. No numbering or labels.",
  caption:
    "Give one strictly shorter caption that keeps all names, meaning and tone. Output only that caption.",
};
