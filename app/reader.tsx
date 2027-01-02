"use client";
import { langs, localized, type Lang } from "@/lib/director";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Layers,
  ScrollText,
  Maximize,
  Minimize,
  Headphones,
  Square,
  Printer,
  Share2,
  ArrowLeft,
  PenLine,
} from "lucide-react";
import type { PageFlip } from "page-flip/dist/js/page-flip.module.js";
import { accessible, type Book } from "@/lib/book";
import { Movie, Credits } from "./readerExtras";
import { Dialog } from "./ui";
import type { Edition } from "@/lib/cloud";
import { Fold } from "./fold";
import { Art, PrintDialog, LinkDialog, err } from "./ui";
import { pageSVG } from "@/lib/art";
import { go } from "@/lib/storage";
function Flip({
  b,
  start,
  on,
  control,
  fail,
}: {
  b: Book;
  start: number;
  on: (n: number) => void;
  control: React.RefObject<PageFlip | null>;
  fail: () => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let done = false;
    const node = wrap.current!;
    async function init() {
      const { PageFlip } =
        await import("page-flip/dist/js/page-flip.module.js");
      if (done) return;
      const el = document.createElement("div");
      b.pages.forEach((_, i) => {
        const p = document.createElement("div");
        p.className = "leaf";
        p.innerHTML = pageSVG(b, i);
        el.appendChild(p);
      });
      node.replaceChildren(el);
      const flip = new PageFlip(el, {
        width: 420,
        height: 594,
        minWidth: 255,
        maxWidth: 660,
        minHeight: 360,
        maxHeight: 934,
        size: "stretch",
        usePortrait: true,
        showCover: true,
        flippingTime: 720,
        maxShadowOpacity: 0.37,
        mobileScrollSupport: true,
        drawShadow: true,
        startPage: start,
        autoSize: true,
        showPageCorners: true,
      });
      control.current = flip;
      flip.on("flip", (e) => on(e.data));
      flip.loadFromHTML(el.querySelectorAll(".leaf"));
    }
    init().catch(() => {
      if (!done) fail();
    });
    return () => {
      done = true;
      control.current?.destroy();
      control.current = null;
      node.replaceChildren();
    };
  }, [b]);
  return <div className="flipWrap" ref={wrap} />;
}
export function Reader({
  book: original,
  edition,
  intent,
  back,
  notify,
  remix,
}: {
  book: Book;
  edition?: Edition;
  intent?: string;
  back: string;
  notify: (s: string) => void;
  remix?: () => void;
}) {
  const [language, languageTo] = useState<Lang | "">("");
  const book = useMemo(
    () => localized(original, language),
    [original, language],
  );
  const availableTracks = Object.keys(original.pages[0].tracks || {}) as Lang[];
  const printable = !edition || edition.share_mode === "book_print",
    movie = edition?.share_mode === "book_video";
  const [mode, set] = useState("Book"),
    [i, page] = useState(0),
    [dialog, open] = useState(
      intent === "print" && printable
        ? "print"
        : intent === "watch" && movie
          ? "watch"
          : "",
    ),
    [playing, play] = useState(false),
    [full, toggle] = useState(false);
  const f = useRef<PageFlip | null>(null),
    speaker = useRef<SpeechSynthesisUtterance | null>(null),
    player = useRef<HTMLAudioElement | null>(null),
    inlineAudio = useRef<HTMLAudioElement | null>(null),
    run = useRef(0),
    timer = useRef(0);
  const [voices, updateVoices] = useState<SpeechSynthesisVoice[]>([]),
    [voice, chooseVoice] = useState(""),
    [speed, setSpeed] = useState(1);
  const narrated = book.id === "home" && location.hash === "#read/home";
  useEffect(() => {
    if (player.current) player.current.playbackRate = speed;
    if (inlineAudio.current) inlineAudio.current.playbackRate = speed;
  }, [speed, i]);
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    function refresh() {
      updateVoices(synth.getVoices());
    }
    refresh();
    synth.addEventListener("voiceschanged", refresh);
    return () => synth.removeEventListener("voiceschanged", refresh);
  }, []);
  function silence() {
    run.current++;
    clearTimeout(timer.current);
    if (player.current) {
      player.current.onended = null;
      player.current.onerror = null;
      player.current.pause();
    }
    speaker.current = null;
    window.speechSynthesis?.cancel();
  }
  function stop() {
    silence();
    play(false);
  }
  function select(j: number) {
    stop();
    page(j);
    if (mode === "Book") f.current?.turnToPage(j);
    if (mode === "Scroll")
      document.getElementById("pg" + j)?.scrollIntoView({ block: "center" });
  }
  function turn(step: number) {
    stop();
    if (mode === "Book" && f.current) {
      if (step > 0) f.current.flipNext();
      else f.current.flipPrev();
    } else select(Math.min(7, Math.max(0, i + step)));
  }
  function speak(j: number, overrideRate?: number) {
    silence();
    const rate = overrideRate ?? speed;
    const id = run.current;
    play(true);
    function read(n: number) {
      if (run.current !== id) return;
      page(n);
      if (mode === "Book") {
        try {
          f.current?.turnToPage(n);
        } catch {}
      }
      if (mode === "Scroll")
        document.getElementById("pg" + n)?.scrollIntoView({ block: "center" });
      const next = () => {
        if (id !== run.current) return;
        if (n < 7) read(n + 1);
        else stop();
      };
      const say = () => {
        if (id !== run.current) return;
        const synth = window.speechSynthesis;
        const failed = (e?: SpeechSynthesisErrorEvent) => {
          if (e && (e.error === "canceled" || e.error === "interrupted")) {
            return;
          }
          if (id === run.current) {
            stop();
            notify(
              "Couldn’t play speech. Check your browser’s voices or open Scroll for the transcript.",
            );
          }
        };
        if (!synth) return failed();
        const line =
          (n === 0 ? book.title + " by " + book.author + ". " : "") +
          (accessible(book.pages[n]) || "Page " + (n + 1));
        const utter = new SpeechSynthesisUtterance(line),
          available = synth.getVoices();
        const lang =
          language ||
          (/[ఀ-౿]/.test(line) ? "te" : /[ऀ-ॿ]/.test(line) ? "hi" : "en");
        const selected =
          available.find((v) => v.voiceURI === voice) ||
          available.find((v) => v.lang.startsWith(lang) && v.localService) ||
          available.find((v) => v.lang.startsWith(lang));
        utter.lang = selected?.lang || lang;
        utter.rate = rate;
        if (selected) utter.voice = selected;
        speaker.current = utter;
        timer.current = window.setTimeout(() => failed(), 8000);
        utter.onstart = () => clearTimeout(timer.current);
        utter.onend = () => {
          if (speaker.current === utter && id === run.current) {
            clearTimeout(timer.current);
            next();
          }
        };
        utter.onerror = (ev) => failed(ev);
        // Small delay after cancel() avoids Chromium silently dropping speech.
        window.setTimeout(() => {
          if (run.current !== id || speaker.current !== utter) return;
          try {
            synth.resume();
            synth.speak(utter);
          } catch {
            failed();
          }
        }, 60);
      };
      const src =
        book.pages[n].voice ||
        (narrated && !voice ? "/narration/home-" + (n + 1) + ".mp3" : "");
      if (!src) return say();
      const a = (player.current ??= new Audio());
      let handled = false;
      const fallback = () => {
        if (handled || run.current !== id) return;
        handled = true;
        a.onended = null;
        a.onerror = null;
        a.pause();
        clearTimeout(timer.current);
        notify("Recording unavailable. Trying a device voice.");
        say();
      };
      a.src = src;
      a.playbackRate = rate;
      a.onended = () => {
        if (!handled) {
          handled = true;
          next();
        }
      };
      a.onerror = fallback;
      timer.current = window.setTimeout(fallback, 7000);
      a.play()
        .then(() => {
          if (run.current === id) clearTimeout(timer.current);
        })
        .catch(fallback);
    }
    read(j);
  }
  useEffect(() => {
    const sync = () => toggle(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      if (document.fullscreenElement) void document.exitFullscreen();
      silence();
    };
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        dialog ||
        (e.target instanceof Element && e.target.matches("input,select,audio"))
      )
        return;
      if (e.key === "ArrowLeft") turn(-1);
      if (e.key === "ArrowRight") turn(1);
      if (e.key === "Escape") toggle(false);
    }
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  const modes = ["Book", "Page", "Scroll", "Unfold"];
  return (
    <main className={"reader " + (full ? "immersive" : "")}>
      <div className="bar">
        <button className="bare" onClick={() => go(back)}>
          <ArrowLeft />
          Back
        </button>
        <strong>{book.title}</strong>
        <div className="row">
          {remix && (
            <button aria-label="Remix" onClick={remix}>
              <PenLine />
              <span>Remix</span>
            </button>
          )}
          {!back && (
            <button aria-label="Share" onClick={() => open("share")}>
              <Share2 />
            </button>
          )}
          {movie && (
            <button
              onClick={() => {
                stop();
                open("watch");
              }}
            >
              Watch video
            </button>
          )}
          {printable && (
            <button
              aria-label="Print"
              onClick={() => {
                stop();
                open("print");
              }}
            >
              <Printer />
            </button>
          )}
          <button
            title="Reading focus"
            onClick={() => {
              if (!full)
                document.documentElement.requestFullscreen?.().catch(() => {});
              else if (document.fullscreenElement)
                void document.exitFullscreen();
              toggle(!full);
            }}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
      <div className="modes row">
        {!!availableTracks.length && (
          <select
            aria-label="Reading language"
            value={language}
            onChange={(e) => {
              stop();
              languageTo(e.target.value as Lang | "");
            }}
          >
            <option value="">Original</option>
            {availableTracks.map((k) => (
              <option key={k} value={k}>
                {langs[k]}
              </option>
            ))}
          </select>
        )}
        {edition && <button onClick={() => open("credits")}>Credits</button>}
        {modes.map((m) => (
          <button
            key={m}
            aria-pressed={m === mode}
            onClick={() => {
              stop();
              set(m);
              if (m === "Scroll") setTimeout(() => select(i), 90);
            }}
          >
            {m}
          </button>
        ))}
      </div>
      <div className={"stage " + mode}>
        {mode === "Book" && (
          <Flip
            key={language}
            b={book}
            start={i}
            control={f}
            on={page}
            fail={() => set("Page")}
          />
        )}
        {mode === "Page" && <Art book={book} i={i} />}
        {mode === "Scroll" && (
          <div className="scrollPages">
            {book.pages.map((p, n) => (
              <section id={"pg" + n} key={n} onClick={() => select(n)}>
                <Art book={book} i={n} />
                <p>{accessible(p)}</p>
              </section>
            ))}
          </div>
        )}
        {mode === "Unfold" && (
          <Fold
            book={book}
            openBook={() => {
              page(0);
              set("Book");
            }}
            choose={(n) => {
              set("Page");
              page(n);
            }}
          />
        )}
      </div>
      {mode !== "Unfold" && (
        <>
          {(voices.length > 0 || narrated) && (
            <label className="voiceChoice">
              Voice
              <select
                name="voice"
                value={voice}
                onChange={(e) => {
                  stop();
                  chooseVoice(e.target.value);
                }}
              >
                <option value="">
                  {narrated ? "Story narration · AI" : "Automatic"}
                </option>
                {voices.map((v, j) => (
                  <option key={v.voiceURI + j} value={v.voiceURI}>
                    {v.name} · {v.lang}
                  </option>
                ))}
              </select>
            </label>
          )}
          {book.pages[i].voice && (
            <div className="row voiceReader">
              <span>Artist narration · {i + 1}</span>
              <audio
                ref={inlineAudio}
                key={i}
                src={book.pages[i].voice}
                controls
                onLoadedMetadata={(e) => {
                  e.currentTarget.playbackRate = speed;
                }}
                onPlay={(e) => {
                  stop();
                  e.currentTarget.playbackRate = speed;
                }}
              />
            </div>
          )}
          {edition && (
            <button className="byline" onClick={() => open("credits")}>
              {i === 7
                ? "Back cover · All credits"
                : "Page " +
                  (i + 1) +
                  " · " +
                  (book.pages[i].by || "Contributor")}
            </button>
          )}
          <div className="readerControls row">
            {mode !== "Unfold" && (
              <>
                <button
                  aria-label="Previous page"
                  disabled={i === 0}
                  onClick={() => turn(-1)}
                >
                  <ChevronLeft />
                </button>
                <span className="mono" aria-live="polite">
                  {i + 1} / 8
                </span>
                <button
                  aria-label="Next page"
                  disabled={i >= 7}
                  onClick={() => turn(1)}
                >
                  <ChevronRight />
                </button>
              </>
            )}
            <select
              aria-label="Reading speed"
              className="speedSelect"
              value={speed}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSpeed(v);
                if (player.current) player.current.playbackRate = v;
                if (inlineAudio.current) inlineAudio.current.playbackRate = v;
                if (playing && (!player.current?.src || player.current.paused))
                  speak(i, v);
              }}
            >
              <option value={0.75}>0.75×</option>
              <option value={1}>1×</option>
              <option value={1.25}>1.25×</option>
              <option value={1.5}>1.5×</option>
              <option value={2}>2×</option>
            </select>
            <button onClick={() => (playing ? stop() : speak(i))}>
              {playing ? <Square /> : <Headphones />}
              {playing ? "Stop" : "Read aloud"}
            </button>
          </div>
        </>
      )}
      {edition && dialog === "credits" && (
        <Dialog title="Page credits" close={() => open("")}>
          <Credits book={book} />
          <a href="#settings/report">Report this edition</a>
        </Dialog>
      )}
      {movie && dialog === "watch" && (
        <Movie book={book} close={() => open("")} />
      )}
      {dialog === "print" && printable && (
        <PrintDialog
          restricted={!!edition}
          book={book}
          close={() => open("")}
        />
      )}
      {dialog === "share" && (
        <LinkDialog
          url={
            edition ? location.origin + "/#edition/" + book.id : location.href
          }
          close={() => open("")}
        />
      )}
    </main>
  );
}
