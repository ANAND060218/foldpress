"use client";
import { useEffect, useRef, useState } from "react";
import { claimMic, Recorder } from "./audio";
import { Mic, Square } from "lucide-react";
import { available, deviceDraft } from "@/lib/device";
import { backend } from "@/lib/cloud";
import { speakerBeats } from "../lib/speech";
import {
  applyChatOps,
  localChatEdit,
  localDraft,
  summarizeOps,
  type ChatReply,
  type Task,
} from "@/lib/assist";
import { layer, type Book, type Layer, type Page } from "@/lib/book";
type Speech = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  abort: () => void;
  stop: () => void;
  onresult: (e: {
    resultIndex: number;
    results: ArrayLike<
      ArrayLike<{ transcript: string }> & { isFinal: boolean }
    >;
  }) => void;
  onend: () => void;
  onerror: (e: { error: string }) => void;
};
export function Script({
  p,
  book,
  index,
  login,
  signedIn,
  selected,
  apply,
  preview,
  notify,
}: {
  p: Page;
  book: Book;
  index: number;
  login: () => void;
  signedIn: boolean;
  selected?: Layer;
  apply: (p: Page) => void;
  preview: (p?: Page) => void;
  notify: (s: string) => void;
}) {
  const unlock = useRef<() => void>(() => {}),
    [pending, wait] = useState(false);
  const rec = useRef<Speech | null>(null);
  const [recording, listen] = useState(false),
    [lang, locale] = useState("en-IN"),
    [words, type] = useState(""),
    [mode, choose] = useState("Script"),
    [candidate, propose] = useState<{ base: Page; next: Page }>();
  const [enabled, enable] = useState(false),
    [source, setSource] = useState(""),
    [draft, setDraft] = useState(""),
    [task, setTask] = useState<Task>("panels");
  const [hasDevice, ready] = useState(false),
    [hasImages, visual] = useState(false),
    [chatLog, setChatLog] = useState<
      { role: "you" | "ai"; text: string; summary?: string }[]
    >([]),
    [device, useDevice] = useState(false);
  const count = useRef(0);
  const [interim, partial] = useState(""),
    [timer, seconds] = useState(0),
    [peak, level] = useState<number | null>(null);
  useEffect(() => {
    if (!recording) return;
    let alive = true,
      stream: MediaStream | undefined,
      ctx: AudioContext | undefined;
    const start = Date.now();
    seconds(0);
    level(null);
    let analyzer: AnalyserNode | undefined;
    const values = new Uint8Array(512);
    const tick = setInterval(() => {
      seconds(Math.floor((Date.now() - start) / 1000));
      if (analyzer) {
        analyzer.getByteTimeDomainData(values);
        let sum = 0;
        for (const v of values) sum += (v - 128) ** 2;
        level(Math.min(1, Math.sqrt(sum / values.length) / 32));
      }
    }, 125);
    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then(async (media) => {
        if (!alive) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = media;
        ctx = new AudioContext();
        analyzer = ctx.createAnalyser();
        analyzer.fftSize = 512;
        ctx.createMediaStreamSource(media).connect(analyzer);
        await ctx.resume();
      })
      .catch(() => {
        if (alive) level(null);
      });
    return () => {
      alive = false;
      clearInterval(tick);
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close();
    };
  }, [recording]);
  useEffect(() => {
    let alive = true;
    Promise.all([available(), available(true)]).then(([text, image]) => {
      if (alive) {
        ready(text);
        visual(image);
      }
    });
    fetch("/api/assist")
      .then((r) => r.json())
      .then((v) => {
        if (alive) enable(v.enabled === true);
      })
      .catch(() => {});
    return () => {
      alive = false;
      count.current++;
    };
  }, []);
  function cancel() {
    count.current++;
    wait(false);
    setSource("");
    setDraft("");
    preview();
    propose(undefined);
  }
  useEffect(
    () => () => {
      rec.current?.abort();
      unlock.current();
      preview();
    },
    [],
  );
  function record() {
    if (recording) {
      rec.current?.stop();
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => Speech;
      webkitSpeechRecognition?: new () => Speech;
    };
    const Impl = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Impl)
      return notify("Speech recognition unavailable. Type in the box instead.");
    try {
      unlock.current = claimMic();
    } catch {
      return notify("Leave audio before dictating.");
    }
    const r = (rec.current = new Impl());
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    partial("");
    cancel();
    const committed = new Set<number>();
    r.onresult = (e) => {
      const draft: string[] = [];
      for (let i = 0; i < e.results.length; i++) {
        const result = e.results[i],
          t = result[0].transcript.trim();
        if (!result.isFinal) {
          draft.push(t);
          continue;
        }
        if (!committed.has(i)) {
          committed.add(i);
          type((v) => (v + " " + t).trim().slice(0, 400));
          cancel();
        }
      }
      partial(draft.join(" "));
    };
    r.onerror = () =>
      notify("Speech stopped. Check microphone permission or type your scene.");
    r.onend = () => {
      unlock.current();
      partial("");
      listen(false);
      rec.current = null;
    };
    try {
      r.start();
      listen(true);
    } catch {
      unlock.current();
      notify("Microphone unavailable.");
    }
  }
  function plan(kind: string, phrase = words) {
    const cmd = phrase.toLowerCase().trim();
    let next = { ...p };
    if (!cmd) return notify("Enter your words first.");
    if (kind === "alt") {
      next.alt = phrase.slice(0, 400);
    } else if (kind === "Caption") {
      if (phrase.length > 500) return;
      if (!p.layout)
        return notify("Choose a story page before adding a caption.");
      next.text = phrase.trim();
    } else if (kind === "Panels" || kind === "draft") {
      const lines = speakerBeats(phrase, kind === "draft");
      if (lines.length > 4 || p.layers.length + lines.length > 200)
        return notify(
          "Use up to four lines and leave space for the new layers.",
        );
      next.layout = lines.length > 2 ? 6 : lines.length === 2 ? 5 : 1;
      next.layers = [
        ...p.layers,
        ...lines.map(({ text, speaker, tint }, i) =>
          layer("bubble", {
            text,
            background: speaker ? tint : undefined,
            style: speaker ? "speech" : undefined,
            x: 40 + 182 * (i % 2),
            y: 92 + 151 * Math.floor(i / 2),
            w: lines.length === 1 ? 338 : 156,
            h: 100,
            size: 16,
          }),
        ),
      ];
    } else if (/^(raise|lower) (the )?line$/.test(cmd))
      next.bend = Math.min(
        430,
        Math.max(105, p.bend + (cmd.startsWith("raise") ? -64 : 64)),
      );
    else if (/^(bigger|smaller) (text|caption)$/.test(cmd))
      next.size = Math.min(
        50,
        Math.max(12, p.size + (cmd.startsWith("bigger") ? 4 : -4)),
      );
    else if (["poster", "comic", "poem"].includes(cmd))
      next.layout = ["", "comic", "poem", "poster"].indexOf(cmd);
    else if (/^move (left|right|up|down)$/.test(cmd)) {
      if (!selected || selected.locked)
        return notify("Select an unlocked layer first.");
      next.layers = p.layers.map((l) =>
        l === selected
          ? {
              ...l,
              x:
                l.x +
                (cmd.endsWith("left") ? -10 : cmd.endsWith("right") ? 10 : 0),
              y:
                l.y +
                (cmd.endsWith("up") ? -10 : cmd.endsWith("down") ? 10 : 0),
            }
          : l,
      );
    } else return notify("Try one of the supported commands below.");
    preview(next);
    propose({ base: p, next });
  }
  async function assist(task: Task, cloud: boolean) {
    if (cloud && !device && !signedIn) {
      login();
      return;
    }
    const wordsIn =
      words.trim() || (task === "caption" ? p.text.trim().slice(0, 400) : "");
    if (task !== "alt" && !wordsIn)
      return notify("Type or dictate a story first.");
    if (task === "caption" && !p.layout)
      return notify("Choose a story page for a caption.");
    cancel();
    wait(true);
    const request = count.current;
    let result = "",
      label = "Local layout tool";
    if (device) {
      try {
        result = await deviceDraft(task, wordsIn, book, index);
        label = "On-device AI";
      } catch {
        label = "Device AI unavailable for this draft. Local suggestion";
      }
    } else if (cloud) {
      try {
        const token = (await backend?.auth.getSession())?.data?.session
          ?.access_token;
        if (!token) throw Error("Sign in again.");
        const data =
          task === "alt"
            ? {
                task,
                image: (
                  await (await import("@/lib/export")).raster(book, index, 1)
                )
                  .toDataURL("image/jpeg", 0.72)
                  .split(",")[1],
              }
            : { task, text: wordsIn };
        if (request !== count.current) return;
        const res = await fetch("/api/assist", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify(data),
          signal: AbortSignal.timeout(18000),
        });
        const payload = await res.json();
        if (!res.ok || !payload.answer)
          throw Error(payload.message || "Cloud assistance unavailable.");
        result = payload.answer;
        label = "Amazon Nova";
      } catch (e) {
        label =
          (e instanceof Error ? e.message : "Nova unavailable.") +
          " Local suggestion";
      }
    }
    if (request !== count.current) return;
    if (!result) result = localDraft(task, wordsIn, book, index);
    setSource(label);
    setTask(task);
    setDraft(result);
    plan(
      task === "alt" ? "alt" : task === "panels" ? "draft" : "Caption",
      result,
    );
    wait(false);
  }
  async function askChat(override?: string) {
    const promptText = (override ?? words).trim();
    if (!promptText) return notify("Type or dictate what you want to change.");
    cancel();
    wait(true);
    setChatLog((prev) => [...prev.slice(-11), { role: "you", text: promptText }]);
    let replyObj: ChatReply | null = null;
    let label = "Local assistant";
    if (enabled && signedIn) {
      try {
        const token = (await backend?.auth.getSession())?.data?.session
          ?.access_token;
        if (!token) throw Error("Sign in again.");
        const res = await fetch("/api/assist", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify({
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
          }),
          signal: AbortSignal.timeout(18000),
        });
        const data = await res.json();
        if (!res.ok || !data.answer)
          throw Error(data.message || "Nova unavailable.");
        replyObj = data.answer as ChatReply;
        label = "Amazon Nova";
      } catch (e) {
        label =
          (e instanceof Error ? e.message : "Nova unavailable.") +
          " (local preview)";
      }
    }
    if (!replyObj) replyObj = localChatEdit(promptText, book, index);
    const hasOps = Object.keys(replyObj.ops).length > 0;
    const summary = hasOps ? summarizeOps(replyObj.ops) : "";
    setChatLog((prev) => [
      ...prev.slice(-11),
      { role: "ai", text: `${label}: ${replyObj!.reply}`, summary },
    ]);
    if (hasOps) {
      const next = applyChatOps(p, replyObj.ops);
      preview(next);
      propose({ base: p, next });
      setSource(label);
    }
    type("");
    wait(false);
  }
  return (
    <>
      <div className="row">
        {["Script", "Command", "Ask AI"].map((v) => (
          <button
            key={v}
            disabled={recording}
            aria-pressed={v === mode}
            onClick={() => {
              cancel();
              choose(v);
              type("");
            }}
          >
            {v}
          </button>
        ))}
      </div>
      <label>
        Recognition language
        <select
          disabled={recording}
          value={lang}
          onChange={(e) => locale(e.target.value)}
        >
          <option value="en-IN">English (India)</option>
          <option value="en-US">English (US)</option>
          <option value="hi-IN">Hindi</option>
          <option value="te-IN">Telugu</option>
        </select>
      </label>
      <p className="muted">
        Your browser may send audio to its speech service. Recognition depends
        on your device. Type instead to work offline.
      </p>
      <button className="wide" onClick={record}>
        {recording ? (
          <>
            <Square />
            Stop listening
          </>
        ) : (
          <>
            <Mic />
            Dictate {mode.toLowerCase()}
          </>
        )}
      </button>
      {recording && (
        <div role="status">
          <strong>Listening · {timer}s</strong>{" "}
          {peak !== null ? (
            <meter min={0} max={1} value={peak} aria-label="Microphone level" />
          ) : (
            "Level unavailable"
          )}
          <p aria-live="polite">{interim || "Speak when ready"}</p>
        </div>
      )}
      {mode === "Script" && (
        <p>
          One speaker per line, such as “Mira: Where next?” Review the panel
          preview before accepting.
        </p>
      )}
      <textarea
        name="script"
        aria-label="Story or command"
        rows={5}
        placeholder={
          mode === "Script"
            ? "One line per speech bubble…"
            : mode === "Ask AI"
              ? "Ask to edit this page, e.g. “switch to poster and raise the line”"
              : "Try “raise the line”"
        }
        value={words}
        maxLength={400}
        onChange={(e) => {
          type(e.target.value);
          cancel();
        }}
      />
      {mode === "Script" ? (
        <>
          <button className="wide" onClick={() => plan("Caption")}>
            Preview caption
          </button>
          <button className="wide" onClick={() => plan("Panels")}>
            Create editable panels
          </button>
        </>
      ) : mode === "Ask AI" ? (
        <div className="assistDesk">
          <p className="muted" style={{ marginTop: 0 }}>
            {enabled && signedIn
              ? "Amazon Nova Lite is active (hard-capped, review before accepting)."
              : enabled
                ? "Sign in to use Amazon Nova Lite, or keep using free local previews."
                : "Cloud Nova is off right now — local smart previews still work."}
          </p>
          {enabled && !signedIn && (
            <button className="wide" onClick={login}>
              Sign in for Amazon Nova
            </button>
          )}
          <button
            className="primary wide"
            disabled={pending || recording}
            onClick={() => askChat()}
          >
            {pending ? "Thinking…" : "Ask AI to edit page"}
          </button>
          <div className="row" style={{ marginTop: 8 }}>
            {[
              "Switch to poster",
              "Raise the line",
              "Shorten caption",
              "Describe this page",
              "Split into 4 beats",
              'Add shout bubble "Wait!"',
            ].map((chip) => (
              <button
                key={chip}
                disabled={pending || recording}
                onClick={() => askChat(chip)}
              >
                {chip}
              </button>
            ))}
          </div>
          {chatLog.length > 0 && (
            <div className="aiChatLog" aria-live="polite">
              {chatLog.map((m, idx) => (
                <div
                  key={idx}
                  className={m.role === "you" ? "chatYou" : "chatAi"}
                >
                  <p>{m.text}</p>
                  {m.summary && <small>{m.summary}</small>}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <button className="wide" onClick={() => plan("Command")}>
            Preview command
          </button>
          <p>Supported commands</p>
          <div className="row">
            {[
              "Raise line",
              "Lower line",
              "Bigger text",
              "Smaller text",
              "Poem",
              "Comic",
              "Poster",
              "Move left",
              "Move right",
              "Move up",
              "Move down",
            ].map((c) => (
              <button
                key={c}
                onClick={() => {
                  type(c);
                  plan("Command", c);
                }}
              >
                {c}
              </button>
            ))}
          </div>
        </>
      )}
      {mode === "Script" && (
        <div className="assistDesk">
          <h3>
            {device ? "On-device AI" : enabled ? "Amazon Nova" : "Story tools"}
          </h3>
          {hasDevice && (
            <label className="tick">
              <input
                name="use-device"
                type="checkbox"
                checked={device}
                disabled={pending}
                onChange={(e) => {
                  cancel();
                  useDevice(e.target.checked);
                }}
              />
              Use installed AI · English
            </label>
          )}
          <p>
            {device
              ? "English drafts stay on this device. " +
                (hasImages ? "" : "Descriptions use page elements.")
              : enabled
                ? "Nova receives your script or, for a description, an image of this visible page. Review before accepting."
                : "Local tools split your words into four beats, trim filler and suggest an editable description from page elements."}
          </p>
          {(["panels", "caption", "alt"] as const).map((v, j) => (
            <button
              key={v}
              className="wide"
              disabled={pending || recording}
              onClick={() => assist(v, enabled)}
            >
              {
                ["Draft four panels", "Shorten caption", "Describe this page"][
                  j
                ]
              }
            </button>
          ))}
          {enabled && !device && (
            <button
              disabled={pending || recording}
              className="wide bare"
              onClick={() => assist("panels", false)}
            >
              Split into four locally
            </button>
          )}
          {pending && <p role="status">Preparing your draft…</p>}
          {source && (
            <>
              <p role="status">{source} · review before applying</p>
              <textarea
                name="suggestion"
                aria-label="Edit suggestion"
                value={draft}
                rows={5}
                maxLength={400}
                onChange={(e) => {
                  const v = e.target.value;
                  setDraft(v);
                  preview();
                  propose(undefined);
                  if (
                    v.trim() &&
                    (task !== "panels" ||
                      v.split("\n").filter((x) => x.trim()).length === 4)
                  )
                    plan(
                      task === "alt"
                        ? "alt"
                        : task === "panels"
                          ? "draft"
                          : "Caption",
                      v,
                    );
                }}
              />
              {task === "panels" && (
                <p>Keep four lines. Each becomes an editable bubble.</p>
              )}
              {!candidate && <button onClick={cancel}>Discard</button>}
            </>
          )}
        </div>
      )}
      {candidate && (
        <div className="row">
          <button
            className="primary"
            disabled={recording}
            onClick={() => {
              if (candidate.base !== p) notify("Page changed. Preview again.");
              else apply(candidate.next);
              cancel();
            }}
          >
            Accept
          </button>
          <button onClick={cancel}>Discard</button>
        </div>
      )}
      <h3 style={{ marginTop: 22 }}>Page narration</h3>
      <p>
        Audio added here will be included when this page is approved and
        published. Only record your own voice or one you have permission to
        share.
      </p>
      {p.voice ? (
        <>
          <audio controls src={p.voice} />
          <button onClick={() => apply({ ...p, voice: undefined })}>
            Remove recording
          </button>
        </>
      ) : (
        <Recorder
          label="Record narration · 20s"
          notify={notify}
          accept={(voice) => apply({ ...p, voice })}
        />
      )}
    </>
  );
}
