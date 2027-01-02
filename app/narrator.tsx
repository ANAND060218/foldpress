"use client";
import { useEffect, useRef, useState } from "react";
import { backend } from "@/lib/cloud";
import { voices, voiceKey } from "@/lib/narrate";
export type Take = { voice: string; text: string; src: string };
export function Narrator({
  lines,
  voice,
  onVoice,
  clips,
  onClips,
  busy,
  setBusy,
}: {
  lines: string[];
  voice: string;
  onVoice: (id: string) => void;
  clips: (Take | undefined)[];
  onClips: (v: (Take | undefined)[]) => void;
  busy: boolean;
  setBusy: (v: boolean) => void;
}) {
  const [page, select] = useState(0),
    [status, say] = useState("");
  const stop = useRef<AbortController | null>(null);
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const all = urls.current;
    return () => {
      stop.current?.abort();
      all.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);
  async function generate(indices: number[]) {
    const c = new AbortController();
    stop.current = c;
    setBusy(true);
    const next = [...clips];
    try {
      const token = (await backend?.auth.getSession())?.data?.session
        ?.access_token;
      if (!token) throw Error("Sign in first to generate Polly audio.");
      if (indices.some((i) => lines[i].trim().length > 500))
        throw Error("Trim each script to 500 characters in Review subtitles.");
      for (const i of indices) {
        const text = lines[i].trim();
        if (!text || (next[i]?.text === text && next[i]?.voice === voice))
          continue;
        say("Making page " + (i + 1) + "…");
        const res = await fetch("/api/narrate", {
          method: "POST",
          signal: c.signal,
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ voice, text }),
        });
        if (!res.ok)
          throw Error((await res.json()).message || "Narration unavailable.");
        const blob = await res.blob();
        c.signal.throwIfAborted();
        const src = URL.createObjectURL(blob);
        urls.current.add(src);
        if (next[i]) {
          URL.revokeObjectURL(next[i]!.src);
          urls.current.delete(next[i]!.src);
        }
        next[i] = { text, voice, src };
        onClips([...next]);
      }
      say("Ready. Play a clip or export with narration enabled.");
    } catch (e) {
      say(
        c.signal.aborted
          ? "Stopped. Completed clips kept."
          : e instanceof Error
            ? e.message
            : "Narration unavailable.",
      );
    } finally {
      setBusy(false);
    }
  }
  const valid = clips.map((t, i) =>
    t && t.voice === voice && t.text === lines[i].trim() ? t.src : "",
  );
  return (
    <details className="polly">
      <summary>Amazon Polly · {valid.filter(Boolean).length} clips</summary>
      <p className="muted">
        AI voices support English, Hindi, Spanish, French, German, Portuguese,
        Japanese, and Korean. For Telugu and Tamil, use your own mic in{" "}
        <strong>Record voiceover</strong> below.
      </p>
      <p>
        Generate from Review subtitles. Only the lines you request go to AWS.
        Each new clip uses the preview allowance of 24 per account and 100
        overall. This video only.
      </p>
      <label>
        Narrator
        <select
          disabled={busy}
          value={voice}
          onChange={(e) => {
            onVoice(e.target.value);
            say("");
          }}
        >
          {voices.map((v) => (
            <option key={voiceKey(v)} value={voiceKey(v)}>
              {v[0]} · {v[3]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Listen to page
        <select value={page} onChange={(e) => select(+e.target.value)}>
          {lines.map((v, i) => (
            <option key={i} value={i}>
              {i + 1} · {v.slice(0, 34) || "No words"} {valid[i] ? "✓" : ""}
            </option>
          ))}
        </select>
      </label>
      {valid[page] && (
        <audio style={{ width: "100%" }} controls src={valid[page]} />
      )}
      <div className="row">
        {busy ? (
          <button onClick={() => stop.current?.abort()}>Stop generation</button>
        ) : (
          <>
            <button
              disabled={!lines[page].trim()}
              onClick={() => generate([page])}
            >
              Preview voice
            </button>
            <button
              className="primary"
              disabled={!lines.some((v) => v.trim())}
              onClick={() => generate(lines.map((_, i) => i))}
            >
              Narrate all pages
            </button>
            <button
              disabled={!clips.some(Boolean)}
              onClick={() => {
                urls.current.forEach((u) => URL.revokeObjectURL(u));
                urls.current.clear();
                onClips([]);
                say("");
              }}
            >
              Clear clips
            </button>
          </>
        )}
      </div>
      <p role="status">{status}</p>
      <small>
        Mic takes have priority, followed by matching Polly clips, then existing
        narration. Changing a script or voice disables mismatched clips. Use a
        mic for Telugu or Tamil.
      </small>
    </details>
  );
}
