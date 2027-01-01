"use client";
import React, { useEffect, useRef, useState } from "react";
import { Sparkles, Send, Check, X } from "lucide-react";
import {
  applyChatOps,
  localChatEdit,
  summarizeOps,
  type ChatReply,
} from "@/lib/assist";
import { backend } from "@/lib/cloud";
import { Director } from "./director";
import type { Book, Page } from "@/lib/book";

type Msg = {
  role: "you" | "ai";
  text: string;
  summary?: string;
  badge?: string;
};

const CHIPS = [
  "Switch to poster",
  "Raise the line",
  "Shorten caption",
  "Describe this page",
  "Split into 4 beats",
  'Add shout bubble "Wait!"',
];

export function AiPanel({
  replaceBook,
  p,
  book,
  index,
  signedIn,
  login,
  apply,
  preview,
  notify,
}: {
  p: Page;
  replaceBook?: (b: Book) => void;
  book: Book;
  index: number;
  signedIn: boolean;
  login: () => void;
  apply: (p: Page) => void;
  preview: (p?: Page) => void;
  notify: (s: string) => void;
}) {
  const [cloudOn, setCloudOn] = useState(false);
  const [modelLabel, setModelLabel] = useState("Cloud AI");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "ai",
      text: "Tell me how to edit this page — change layout, move the line, shorten text, or add comic bubbles.",
      badge: "Ready",
    },
  ]);
  const [candidate, setCandidate] = useState<{ base: Page; next: Page }>();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/assist")
      .then((r) => r.json())
      .then((d) => {
        setCloudOn(!!d?.enabled);
        const m = String(d?.model || "");
        if (/gemma-3-4b/i.test(m)) setModelLabel("Gemma 3 4B · Bedrock");
        else if (/gemma-3-12b/i.test(m)) setModelLabel("Gemma 3 12B · Bedrock");
        else if (/gemma-3-27b/i.test(m)) setModelLabel("Gemma 3 27B · Bedrock");
        else if (/kimi-k2\.5/i.test(m)) setModelLabel("Kimi K2.5 · Bedrock");
        else if (/nova-lite/i.test(m)) setModelLabel("Nova Lite · Bedrock");
        else if (m) setModelLabel(m);
      })
      .catch(() => setCloudOn(false));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, candidate]);

  useEffect(() => () => preview(undefined), []);

  function discard() {
    preview(undefined);
    setCandidate(undefined);
  }

  async function send(override?: string) {
    const promptText = (override ?? input).trim();
    if (!promptText || busy) return;
    discard();
    setInput("");
    setBusy(true);
    setMessages((m) => [...m.slice(-15), { role: "you", text: promptText }]);

    let replyObj: ChatReply | null = null;
    let badge = "Smart local";
    let fallbackNote = "";

    if (cloudOn && signedIn) {
      try {
        const token = (await backend?.auth.getSession())?.data?.session
          ?.access_token;
        if (!token) throw Error("Sign in again to use cloud AI.");
        const isVisual =
          /\b(describe|what is (?:present |)in|what's in|look at|see this|this card|this image|alt text)\b/i.test(
            promptText,
          );
        const body = isVisual
          ? {
              task: "alt",
              image: (
                await (await import("@/lib/export")).raster(book, index, 1)
              )
                .toDataURL("image/jpeg", 0.72)
                .split(",")[1],
            }
          : {
              task: "chat",
              text: promptText,
              context: {
                layout: p.layout,
                size: p.size,
                bend: p.bend,
                caption: p.text.slice(0, 400),
                alt: p.alt.slice(0, 400),
                title: book.title.slice(0, 120),
              },
            };
        const res = await fetch("/api/assist", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(28000),
        });
        const data = await res.json();
        if (res.ok && data.answer) {
          if (isVisual && typeof data.answer === "string") {
            replyObj = { reply: data.answer, ops: { alt: data.answer } };
          } else {
            replyObj = data.answer as ChatReply;
          }
          badge = modelLabel;
        } else {
          fallbackNote = String(data?.message || `HTTP ${res.status}`);
        }
      } catch (e) {
        fallbackNote = e instanceof Error ? e.message : "Cloud request failed.";
      }
    }

    if (!replyObj) {
      replyObj = localChatEdit(promptText, book, index);
      if (fallbackNote)
        replyObj = {
          ...replyObj,
          reply: `${replyObj.reply} (${fallbackNote})`,
        };
    }

    const hasOps = Object.keys(replyObj.ops).length > 0;
    const summary = hasOps ? summarizeOps(replyObj.ops) : undefined;
    setMessages((m) => [
      ...m.slice(-15),
      { role: "ai", text: replyObj!.reply, summary, badge },
    ]);
    if (hasOps) {
      const next = applyChatOps(p, replyObj.ops);
      preview(next);
      setCandidate({ base: p, next });
    }
    setBusy(false);
  }

  return (
    <div className="aiSidebar">
      <div className="aiHeader">
        <span className="aiStatusPill">
          <Sparkles size={13} />
          {cloudOn && signedIn ? modelLabel : "Smart Assistant"}
        </span>
        {cloudOn && !signedIn && (
          <button className="bare aiSignLink" onClick={login}>
            Sign in for AI
          </button>
        )}
      </div>

      {replaceBook && (
        <Director
          book={book}
          change={(b) => {
            discard();
            replaceBook(b);
          }}
          online={cloudOn && signedIn}
          notify={notify}
        />
      )}
      <div className="aiMessages" aria-live="polite">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={m.role === "you" ? "aiBubbleYou" : "aiBubbleBot"}
          >
            {m.badge && <span className="aiBadge">{m.badge}</span>}
            <p>{m.text}</p>
            {m.summary && <span className="aiDiffChip">{m.summary}</span>}
          </div>
        ))}
        {busy && (
          <div className="aiBubbleBot">
            <p className="muted">Editing preview…</p>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {candidate && (
        <div className="aiConfirmBar" role="region" aria-label="Preview edit">
          <span>
            <strong>Preview ready</strong> — check the page, then apply or
            cancel.
          </span>
          <div className="row">
            <button
              className="primary"
              onClick={() => {
                if (candidate.base !== p)
                  notify("Page changed — try sending again.");
                else {
                  apply(candidate.next);
                  notify("AI edit applied. Use Undo anytime.");
                }
                discard();
              }}
            >
              <Check size={15} /> Accept edit
            </button>
            <button
              onClick={() => {
                discard();
                notify("AI preview discarded.");
              }}
            >
              <X size={15} /> Reject
            </button>
          </div>
        </div>
      )}

      <div className="aiChips">
        {CHIPS.map((chip) => (
          <button key={chip} disabled={busy} onClick={() => send(chip)}>
            {chip}
          </button>
        ))}
      </div>

      <form
        className="aiComposer"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <textarea
          name="ai-prompt"
          aria-label="Ask AI to edit this page"
          rows={2}
          maxLength={400}
          placeholder="Ask to edit this page…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <button
          type="submit"
          className="primary aiSendBtn"
          aria-label="Send"
          disabled={busy || !input.trim()}
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}
