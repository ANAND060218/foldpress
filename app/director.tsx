"use client";
import { useState } from "react";
import { type Book } from "@/lib/book";
import { backend } from "@/lib/cloud";
import {
  langs,
  localStory,
  composeStory,
  translatable,
  localized,
  type Lang,
} from "@/lib/director";
import { Dialog, Art, err } from "./ui";
export function Director({
  book,
  change,
  online,
  notify,
}: {
  book: Book;
  change: (b: Book) => void;
  online: boolean;
  notify: (s: string) => void;
}) {
  const [kind, open] = useState(""),
    [text, type] = useState(""),
    [language, set] = useState<Lang>("en"),
    [tone, choose] = useState("Warm"),
    [busy, wait] = useState(false),
    [draft, preview] = useState<Book>(),
    [msg, info] = useState("");
  const writing = kind === "story";
  function select(k: string) {
    open(k);
    preview(undefined);
    info("");
    set(k === "translate" ? "hi" : "en");
  }
  async function generate() {
    wait(true);
    info("");
    try {
      const plan = writing ? undefined : translatable(book);
      if (!online)
        throw Error("Cloud assistance needs a connection and sign-in.");
      const token = (await backend?.auth.getSession())?.data?.session
        ?.access_token;
      if (!token) throw Error("Sign in again.");
      const res = await fetch("/api/assist", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify(
          writing
            ? { task: kind, language, text, tone }
            : { task: kind, language, lines: plan!.lines },
        ),
      });
      const data = await res.json();
      if (!res.ok)
        throw Error(
          res.status === 429
            ? "AI allowance reached."
            : res.status === 422
              ? "Model returned incomplete text."
              : "Cloud assistance unavailable.",
        );
      preview(
        writing
          ? composeStory(book, data.answer)
          : plan!.save(language, data.answer),
      );
      info("Bedrock draft · Review every page before accepting.");
    } catch (e) {
      if (writing) {
        preview(composeStory(book, localStory(text, language)));
        info(
          err(e) +
            " Local storyboard prompts only. Complete the story and descriptions yourself.",
        );
      } else
        info(
          err(e) + " Translation unavailable. Your original stays unchanged.",
        );
    } finally {
      wait(false);
    }
  }
  const view = draft && (writing ? draft : localized(draft, language));
  return (
    <>
      <div className="directorButtons">
        <button onClick={() => select("story")}>Story Director</button>
        <button onClick={() => select("translate")}>Translate Book</button>
      </div>
      {kind && (
        <Dialog
          title={writing ? "Story Director" : "Translate Book"}
          close={() => {
            if (!busy) select("");
          }}
        >
          {view ? (
            <>
              <p role="status">{msg}</p>
              <h3>{view.title}</h3>
              <div className="reviewPages">
                {view.pages.map((p, i) => (
                  <div key={i}>
                    <Art book={view} i={i} />
                    <p>
                      {i + 1} · {p.voiceover || p.text}
                    </p>
                    <small>{p.alt}</small>
                  </div>
                ))}
              </div>
              <div className="row">
                <button
                  className="primary"
                  onClick={() => {
                    change(draft!);
                    select("");
                    notify(
                      writing
                        ? "Storyboard applied. Undo to restore."
                        : "Translation saved. Open the reader to switch languages.",
                    );
                  }}
                >
                  Accept
                </button>
                <button onClick={() => select("")}>Reject</button>
              </div>
            </>
          ) : (
            <>
              {writing && (
                <>
                  <label>
                    Story prompt
                    <textarea
                      maxLength={400}
                      value={text}
                      onChange={(e) => type(e.target.value)}
                      placeholder="Two sisters follow a kite through a rainstorm…"
                    />
                  </label>
                  <label>
                    Tone
                    <select
                      value={tone}
                      onChange={(e) => choose(e.target.value)}
                    >
                      {["Warm", "Funny", "Poetic", "Dramatic"].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              <label>
                Target language
                <select
                  value={language}
                  onChange={(e) => set(e.target.value as Lang)}
                >
                  {Object.entries(langs)
                    .filter(([l]) => !writing || ["en", "hi", "te"].includes(l))
                    .map(([k, l]) => (
                      <option value={k} key={k}>
                        {l}
                      </option>
                    ))}
                </select>
              </label>
              <p>
                {writing
                  ? "Accept replaces all eight pages and recordings. Undo restores your previous book."
                  : "Saves a language track. Credits, original wording and layout stay intact."}
              </p>
              <p className="muted">
                {online
                  ? writing
                    ? "Only your prompt, tone and language go to Bedrock."
                    : "Sends title, captions, visible dialogue, descriptions and voiceover text to Bedrock."
                  : writing
                    ? "Local outline mode. Sign in for cloud writing."
                    : "Sign in and connect for translation."}
              </p>
              {msg && <p role="alert">{msg}</p>}
              <button
                className="primary wide"
                disabled={busy || (writing ? !text.trim() : !online)}
                onClick={generate}
              >
                {busy
                  ? "Preparing eight pages…"
                  : writing
                    ? "Create 8-page preview"
                    : "Preview translation"}
              </button>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
