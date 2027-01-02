"use client";
import { useState, useRef, useEffect } from "react";
import { type Book } from "../lib/book";
import { genres, tracks, renderLoop, type Mood } from "@/lib/music";
import { Recorder } from "./audio";
import { codec, living, videoRatios, type VideoRatio } from "../lib/living";
import { download } from "../lib/storage";
import { backend } from "@/lib/cloud";
import { Narrator, type Take } from "./narrator";
import { MotionPreview } from "./motionPreview";
import { transitions, type Transition } from "@/lib/transitions";
import {
  effects,
  intensities,
  type Intensity,
  type Effect,
} from "@/lib/motion";
import { langs, localized, localStory, type Lang } from "@/lib/director";
export function Living({ book, link }: { book: Book; link: string }) {
  const [track, choose] = useState<Lang | "">("");
  const list = Object.keys(langs).filter((k) =>
    book.pages.some((p) => p.tracks?.[k as Lang]),
  );
  return (
    <>
      {!!list.length && (
        <label>
          Video language
          <select
            value={track}
            onChange={(e) => {
              if (
                confirm(
                  "Switch video language? Temporary takes, generated clips and subtitles in this dialog will reset.",
                )
              )
                choose(e.target.value as Lang | "");
            }}
          >
            <option value="">Original</option>
            {list.map((k) => (
              <option key={k} value={k}>
                {langs[k as Lang]}
              </option>
            ))}
          </select>
        </label>
      )}
      <Movie
        key={track}
        book={localized(book, track)}
        link={link}
        language={track}
      />
    </>
  );
}
function Movie({
  book,
  link,
  language,
}: {
  book: Book;
  link: string;
  language: Lang | "";
}) {
  const [effect, setEffect] = useState<Effect>("None"),
    [motion, animate] = useState(true);
  const [clips, saveClips] = useState<(Take | undefined)[]>([]),
    [voiceId, narrator] = useState(
      language === "hi"
        ? "Kajal-hi-IN"
        : language === "es"
          ? "Lupe-es-US"
          : "Kajal-en-IN",
    ),
    [producing, produce] = useState(false);
  const [mood, pick] = useState<Mood | "">(""),
    [ratio, setRatio] = useState<VideoRatio>("9:16"),
    [volume, level] = useState(30),
    [duck, auto] = useState(true),
    [previewing, setPreviewing] = useState(false);
  const previewRef = useRef<{
    ac: AudioContext;
    src: AudioBufferSourceNode;
    gain: GainNode;
  } | null>(null);
  function stopPreview() {
    const p = previewRef.current;
    previewRef.current = null;
    if (p) {
      try {
        p.src.stop();
      } catch {}
      void p.ac.close();
    }
    setPreviewing(false);
  }
  function playPreview(nextMood: Mood) {
    stopPreview();
    const ac = new AudioContext();
    const rate = Math.min(24000, ac.sampleRate);
    const pcm = renderLoop(nextMood, rate);
    const buffer = ac.createBuffer(1, pcm.length, rate);
    buffer.getChannelData(0).set(pcm);
    const src = ac.createBufferSource();
    const gain = ac.createGain();
    src.buffer = buffer;
    src.loop = true;
    gain.gain.value = Math.min(1, Math.max(0, volume / 100));
    src.connect(gain);
    gain.connect(ac.destination);
    src.start();
    void ac.resume();
    previewRef.current = { ac, src, gain };
    setPreviewing(true);
  }
  useEffect(() => {
    if (previewRef.current) {
      previewRef.current.gain.gain.value = Math.min(
        1,
        Math.max(0, volume / 100),
      );
    }
  }, [volume]);
  useEffect(() => {
    return () => {
      ref.current?.abort();
      stopPreview();
    };
  }, []);
  const [takes, take] = useState<Record<number, string>>({});
  const [scriptBusy, setScriptBusy] = useState(false),
    [scriptNote, setScriptNote] = useState(""),
    [scriptLang, setScriptLang] = useState<Lang>("en");
  const [subs, set] = useState(() =>
    book.pages.map(
      (p, i) =>
        p.voiceover ||
        (i === 0 && !p.layout ? book.title : p.text) ||
        p.layers
          .filter(
            (l) => !l.hidden && (l.kind === "bubble" || l.kind === "text"),
          )
          .map((l) => l.text)
          .join(" "),
    ),
  );
  async function generateScript() {
    setScriptBusy(true);
    setScriptNote("");
    try {
      const seed = (
        book.title +
        ": " +
        book.pages
          .map((p, i) => `P${i + 1}: ${p.text || book.title}`)
          .join(" | ")
      ).slice(0, 380);
      const token = (await backend?.auth.getSession())?.data?.session
        ?.access_token;
      let reason = "";
      if (token) {
        const res = await fetch("/api/assist", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify({
            task: "story",
            language: scriptLang,
            text: seed,
            tone: "Warm",
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.answer?.pages?.length === 8) {
          set(
            data.answer.pages.map(
              (p: { voiceover?: string; caption?: string; text?: string }) =>
                p.voiceover || p.caption || p.text || "",
            ),
          );
          setScriptNote(
            "AI script ready (" +
              langs[scriptLang] +
              " · Gemma 3 4B). Review the lines, then choose Polly or record your own voice.",
          );
          return;
        }
        reason = String(data?.message || "HTTP " + res.status);
      }
      const cleanLines = book.pages.map((p, i) => {
        const speech = p.layers
          .filter(
            (l) => !l.hidden && (l.kind === "bubble" || l.kind === "text"),
          )
          .map((l) => l.text.trim())
          .filter(Boolean)
          .join(" ");
        const cap = (p.voiceover || p.text || "").trim();
        if (i === 0)
          return [book.title.trim(), cap, speech].filter(Boolean).join(". ");
        return (
          [cap, speech].filter(Boolean).join(" ") ||
          p.alt.trim() ||
          `Page ${i + 1}`
        );
      });
      set(cleanLines);
      setScriptNote(
        token
          ? "Using clean local script from your pages (" + reason + ")."
          : "Using clean local script from your pages. Sign in for AI-written scripts.",
      );
    } catch (e) {
      setScriptNote(
        e instanceof Error ? e.message : "Could not generate script.",
      );
    } finally {
      setScriptBusy(false);
    }
  }
  const [audio, sound] = useState(true),
    [seconds, time] = useState(3),
    [kind, move] = useState<Transition>("fade"),
    [intensity, chooseIntensity] = useState<Intensity>("Medium"),
    [genre, filter] = useState(""),
    [progress, report] = useState(-1),
    [track, captions] = useState(""),
    [error, warn] = useState("");
  const ref = useRef<AbortController | null>(null);
  const voiceTracks = book.pages.map((p, i) => {
    const t = clips[i];
    return (
      takes[i] ||
      (t && t.voice === voiceId && t.text === subs[i].trim() ? t.src : p.voice)
    );
  });
  const voice =
    voiceTracks.some(Boolean) ||
    (!language && book.id === "home" && location.hash === "#read/home");
  return (
    <details
      className="living"
      onToggle={(e) => {
        if (e.currentTarget === e.target && !e.currentTarget.open)
          stopPreview();
      }}
    >
      <summary>Living Comic · video ({ratio})</summary>
      <p>
        Animated pages and subtitles.{" "}
        {link
          ? "Ends with your reader QR."
          : "Open a published edition to include its QR."}
      </p>
      <fieldset
        disabled={progress >= 0}
        style={{ border: 0, padding: 0, minWidth: 0 }}
      >
        <label>
          Video ratio
          <select
            value={ratio}
            onChange={(e) => setRatio(e.target.value as VideoRatio)}
          >
            {(Object.keys(videoRatios) as VideoRatio[]).map((k) => (
              <option key={k} value={k}>
                {videoRatios[k].label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Scene effect
          <select
            aria-label="Scene effect"
            value={effect}
            onChange={(e) => setEffect(e.target.value as Effect)}
          >
            {effects.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        </label>
        {effect !== "None" && (
          <label>
            Effect intensity
            <select
              value={intensity}
              onChange={(e) => chooseIntensity(e.target.value as Intensity)}
            >
              {intensities.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        )}
        <label className="tick">
          <input
            type="checkbox"
            checked={motion}
            onChange={(e) => animate(e.target.checked)}
          />
          Animate cast · poses, blinks and talking
        </label>
        <label>
          Seconds per page
          <select value={seconds} onChange={(e) => time(+e.target.value)}>
            {[1, 2, 3, 4, 6, 10].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Transition
          <select
            aria-label="Transition"
            value={kind}
            onChange={(e) => move(e.target.value as Transition)}
          >
            {Object.entries(transitions).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {progress < 0 && (
          <MotionPreview
            book={book}
            scene={effect}
            intensity={intensity}
            kind={kind}
            ratio={ratio}
          />
        )}
        <label>
          Music genre
          <select
            aria-label="Music genre"
            value={genre}
            onChange={(e) => {
              filter(e.target.value);
              if (
                e.target.value &&
                !tracks.some((t) => t.id === mood && t.genre === e.target.value)
              ) {
                stopPreview();
                pick("");
              }
            }}
          >
            <option value="">All genres · {tracks.length} tracks</option>
            {genres.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          Music track
          <select
            aria-label="Music mood"
            value={mood}
            onChange={(e) => {
              const next = e.target.value as Mood | "";
              pick(next);
              if (!next) stopPreview();
              else if (previewing) playPreview(next);
            }}
          >
            <option value="">No music</option>
            {tracks
              .filter((t) => !genre || t.genre === genre)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} · {t.bpm} BPM
                </option>
              ))}
          </select>
        </label>
        {mood && (
          <>
            <button
              type="button"
              onClick={() => (previewing ? stopPreview() : playPreview(mood))}
            >
              {previewing ? "Stop music preview" : "Play music preview"}
            </button>
            <label>
              Music volume · {volume}%
              <input
                type="range"
                min="0"
                max="100"
                value={volume}
                onChange={(e) => level(+e.target.value)}
              />
            </label>
            <label className="tick">
              <input
                type="checkbox"
                checked={duck}
                onChange={(e) => auto(e.target.checked)}
              />
              Lower music during narration
            </label>
          </>
        )}
        {language === "te" || language === "ta" ? (
          <p>
            Use Record voiceover for this language. Polly has no matching voice.
          </p>
        ) : (
          <Narrator
            lines={subs}
            voice={voiceId}
            onVoice={narrator}
            clips={clips}
            onClips={saveClips}
            busy={producing}
            setBusy={produce}
          />
        )}
        <details>
          <summary>Record voiceover</summary>
          <p>
            <strong>Subtitles</strong> are text shown on screen.{" "}
            <strong>Voice recording</strong> is the actual audio heard in the
            video. These takes apply to this video only — save permanent takes
            in Voice.
          </p>
          <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
            <select
              aria-label="Script language"
              value={scriptLang}
              onChange={(e) => setScriptLang(e.target.value as Lang)}
            >
              {(["en", "hi", "te"] as Lang[]).map((k) => (
                <option key={k} value={k}>
                  {langs[k]}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={scriptBusy}
              onClick={generateScript}
            >
              {scriptBusy ? "Writing script…" : "Generate AI voiceover script"}
            </button>
          </div>
          {scriptNote && <p role="status">{scriptNote}</p>}
          {book.pages.map((p, i) => (
            <div className="sizeCard" key={i}>
              <p>
                {i + 1} · {subs[i] || p.voiceover || p.text}
              </p>
              {takes[i] ? (
                <>
                  <audio controls src={takes[i]} />
                  <button onClick={() => take({ ...takes, [i]: "" })}>
                    Remove take
                  </button>
                </>
              ) : (
                <Recorder
                  label={"Record page " + (i + 1)}
                  accept={(v) => take({ ...takes, [i]: v })}
                  notify={warn}
                />
              )}
            </div>
          ))}
        </details>
        {voice ? (
          <label className="tick">
            <input
              type="checkbox"
              checked={audio}
              onChange={(e) => sound(e.target.checked)}
            />
            Include narration and extend pages to fit
          </label>
        ) : (
          <p>
            No narration yet. Record a take above or add a page recording in
            Voice.
          </p>
        )}
        <details>
          <summary>Review subtitles</summary>
          <p>These start from page text. Check them against the audio.</p>
          {subs.map((v, i) => (
            <label key={i}>
              Page {i + 1}
              <textarea
                value={v}
                maxLength={1000}
                onChange={(e) =>
                  set(subs.map((w, j) => (i === j ? e.target.value : w)))
                }
              />
            </label>
          ))}
        </details>
        {codec((audio && voice) || !!mood) ? (
          <button
            className="primary wide"
            disabled={producing}
            onClick={async () => {
              stopPreview();
              const c = new AbortController();
              ref.current = c;
              report(0);
              captions("");
              warn("");
              try {
                captions(
                  await living(
                    {
                      ...book,
                      pages: book.pages.map((p, i) =>
                        voiceTracks[i] ? { ...p, voice: voiceTracks[i] } : p,
                      ),
                    },
                    {
                      ratio,
                      motion,
                      effect,
                      useSample: !language,
                      audio,
                      mood: mood || undefined,
                      volume: volume / 100,
                      duck,
                      seconds,
                      subs,
                      transition: kind,
                      intensity,
                      link,
                    },
                    c.signal,
                    report,
                  ),
                );
              } catch (e) {
                if (!c.signal.aborted)
                  warn(
                    e instanceof Error
                      ? e.message
                      : "Could not record. Try without audio.",
                  );
              } finally {
                report(-1);
              }
            }}
          >
            Export video
          </button>
        ) : (
          <p role="alert">
            Recording unavailable. Try Chrome, switch off narration or download
            a PDF.
          </p>
        )}
      </fieldset>
      {progress >= 0 && (
        <>
          <p role="status">
            Keep this tab visible · {Math.floor(100 * progress)}%
          </p>
          <progress max={1} value={progress} />
          <button onClick={() => ref.current?.abort()}>Cancel recording</button>
        </>
      )}
      {track && (
        <button
          onClick={() =>
            download(
              new Blob([track], { type: "text/vtt" }),
              "FoldPress-subtitles.vtt",
            )
          }
        >
          Download subtitles
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
