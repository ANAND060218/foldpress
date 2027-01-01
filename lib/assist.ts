import { z } from "zod";
import { layer, motifs, covers, type Book, type Page } from "./book";

export type Task = "panels" | "caption" | "alt";

export const chatOpsSchema = z
  .object({
    caption: z.string().trim().min(1).max(400).optional(),
    alt: z.string().trim().min(1).max(400).optional(),
    layout: z.number().int().min(0).max(8).optional(),
    size: z.number().int().min(12).max(50).optional(),
    bend: z.number().int().min(105).max(430).optional(),
    addBubbles: z
      .array(
        z
          .object({
            text: z.string().trim().min(1).max(120),
            bubble: z
              .enum([
                "speech",
                "thought",
                "shout",
                "whisper",
                "caption",
                "note",
                "ribbon",
                "stamp",
              ])
              .optional(),
          })
          .strict(),
      )
      .max(4)
      .optional(),
  })
  .strict();

export const chatReplySchema = z
  .object({
    reply: z.string().trim().min(1).max(320),
    ops: chatOpsSchema,
  })
  .strict();

export type ChatOps = z.infer<typeof chatOpsSchema>;
export type ChatReply = z.infer<typeof chatReplySchema>;

export function checkedChat(raw: string): ChatReply {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw Error("No JSON object in AI reply.");
  const parsed = JSON.parse(cleaned.slice(start, end + 1));
  return chatReplySchema.parse(parsed);
}

export function applyChatOps(p: Page, ops: ChatOps): Page {
  const next: Page = { ...p };
  if (ops.caption !== undefined) next.text = ops.caption;
  if (ops.alt !== undefined) next.alt = ops.alt;
  if (ops.layout !== undefined) next.layout = ops.layout;
  if (ops.size !== undefined) next.size = ops.size;
  if (ops.bend !== undefined) next.bend = ops.bend;
  if (ops.addBubbles && ops.addBubbles.length) {
    const avail = Math.max(0, 200 - p.layers.length);
    const items = ops.addBubbles.slice(0, avail);
    next.layers = [
      ...p.layers,
      ...items.map((b, i) =>
        layer("bubble", {
          text: b.text,
          x: 40 + 182 * (i % 2),
          y: 92 + 151 * Math.floor(i / 2),
          w: items.length === 1 ? 300 : 156,
          h: 96,
          size: 16,
        }),
      ),
    ];
  }
  return next;
}

export function summarizeOps(ops: ChatOps): string {
  const parts: string[] = [];
  if (ops.layout !== undefined) parts.push(`layout -> ${ops.layout}`);
  if (ops.caption !== undefined) parts.push(`caption updated`);
  if (ops.alt !== undefined) parts.push(`alt text updated`);
  if (ops.size !== undefined) parts.push(`text size -> ${ops.size}px`);
  if (ops.bend !== undefined) parts.push(`line bend -> ${ops.bend}`);
  if (ops.addBubbles?.length)
    parts.push(
      `+${ops.addBubbles.length} bubble${ops.addBubbles.length > 1 ? "s" : ""}`,
    );
  return parts.length ? parts.join(" · ") : "no page changes";
}

export function localChatEdit(
  instruction: string,
  b: Book,
  index: number,
): ChatReply {
  const p = b.pages[index];
  const low = instruction.toLowerCase();
  const ops: ChatOps = {};
  if (/\bposter\b/.test(low)) ops.layout = 3;
  else if (/\bpoem\b/.test(low)) ops.layout = 2;
  else if (/\bcomic\b/.test(low)) ops.layout = 1;
  if (/\braise\b.*\bline\b|\bhigher\b/.test(low))
    ops.bend = Math.max(105, Math.round(p.bend - 64));
  else if (/\blower\b.*\bline\b|\bdeeper\b/.test(low))
    ops.bend = Math.min(430, Math.round(p.bend + 64));
  if (/\bbigger\b|\blarger\b/.test(low))
    ops.size = Math.min(50, Math.round(p.size + 4));
  else if (/\bsmaller\b|\btighter\b/.test(low))
    ops.size = Math.max(12, Math.round(p.size - 4));
  if (/\bshorten\b|\bconcise\b|\bbrief\b/.test(low) && p.text.trim())
    ops.caption = localDraft("caption", p.text, b, index);
  if (/\bdescribe\b|\balt\b|\bscreen reader\b/.test(low))
    ops.alt = localDraft("alt", "", b, index);
  if (/\b4\b|\bfour\b|\bbeats?\b|\bpanels?\b/.test(low)) {
    const src = p.text.trim() || instruction;
    const lines = localDraft("panels", src, b, index)
      .split("\n")
      .filter(Boolean)
      .slice(0, 4);
    ops.addBubbles = lines.map((text) => ({ text, bubble: "speech" }));
  } else if (/\bshout\b|\bbubble\b/.test(low)) {
    const quote =
      instruction.match(/["“]([^"”]{1,100})["”]/)?.[1] ||
      p.text.trim().slice(0, 60) ||
      "Wait for me!";
    ops.addBubbles = [
      { text: quote, bubble: /\bshout\b/.test(low) ? "shout" : "speech" },
    ];
  }
  const hasChange = Object.keys(ops).length > 0;
  return {
    reply: hasChange
      ? `Prepared a local preview: ${summarizeOps(ops)}.`
      : "Try asking to switch to poster/poem/comic, raise the line, shorten the caption, add a bubble, or create 4 comic beats.",
    ops,
  };
}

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
  let answer = s.trim().replace(/^["“]|["”]$/gu, "");
  if (task === "alt") answer = answer.replace(/\s+/g, " ");
  if (!answer) throw Error("Empty AI output");
  if (task === "alt" && answer.length > 400)
    answer = answer.slice(0, 397).replace(/\s+\S*$/, "") + "…";
  if (answer.length > 400) throw Error("AI output too long");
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
  chat:
    'You are the FoldPress comic page co-editor. Respond with ONLY a valid JSON object matching {"reply":"short friendly sentence <=220 chars","ops":{}}. Allowed keys inside ops (omit unchanged keys): caption (string <=400), alt (string <=400), layout (int 0-8; 1=comic,2=poem,3=poster), size (int 12-50), bend (int 105-430; lower number raises the line), addBubbles (array of up to 4 objects {"text":"<=60 chars","bubble":"speech|thought|shout|whisper|caption|note|ribbon|stamp"}). Never invent people, never publish/delete, never add unknown keys.',
};
