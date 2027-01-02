"use client";
import { useEffect, useRef, useState } from "react";
import type { Speech } from "./script";
import type { Lang } from "@/lib/director";
import { claimMic } from "./audio";
export function Dictate({
  lang,
  append,
  notify,
}: {
  lang: Lang;
  append: (text: string) => void;
  notify: (text: string) => void;
}) {
  const rec = useRef<Speech | null>(null),
    release = useRef(() => {}),
    [on, start] = useState(false),
    [partial, show] = useState("");
  useEffect(
    () => () => {
      const r = rec.current;
      rec.current = null;
      r?.abort();
      release.current();
    },
    [],
  );
  function listen() {
    const w = window as Window & {
      SpeechRecognition?: new () => Speech;
      webkitSpeechRecognition?: new () => Speech;
    };
    const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Recognition)
      return notify("Voice input unavailable. Type the prompt instead.");
    if (rec.current) {
      rec.current.stop();
      return;
    }
    try {
      release.current = claimMic();
      const r = (rec.current = new Recognition());
      r.lang = {
        en: "en-IN",
        hi: "hi-IN",
        te: "te-IN",
        ta: "ta-IN",
        es: "es-ES",
        fr: "fr-FR",
        de: "de-DE",
        pt: "pt-BR",
        ja: "ja-JP",
        ko: "ko-KR",
      }[lang];
      const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(
        navigator.userAgent,
      );
      r.interimResults = true;
      r.continuous = !isMobile;
      const written = new Set<number>();
      let lastInterim = "";
      r.onresult = (e) => {
        if (r !== rec.current) return;
        const temp = [];
        for (let i = 0; i < e.results.length; i++) {
          const t = e.results[i];
          if (!t.isFinal) temp.push(t[0].transcript);
          else if (!written.has(i)) {
            append(t[0].transcript);
            written.add(i);
            lastInterim = "";
          }
        }
        const interimText = temp.join(" ").trim();
        lastInterim = interimText;
        show(interimText);
      };
      r.onend = () => {
        if (rec.current === r) {
          if (lastInterim && written.size === 0) append(lastInterim);
          release.current();
          rec.current = null;
          start(false);
          show("");
        }
      };
      r.onerror = (ev: { error?: string }) => {
        if (rec.current === r) {
          const errCode = ev.error;
          notify(
            errCode === "not-allowed"
              ? "Allow microphone permission in your browser settings."
              : errCode === "no-speech"
                ? "Didn't catch speech. Try speaking closer or type instead."
                : "Speech stopped. Check mic access or type your prompt.",
          );
        }
      };
      r.start();
      start(true);
    } catch {
      rec.current = null;
      release.current();
      notify(
        "Microphone unavailable. Stop recording or leave your call first.",
      );
    }
  }
  return (
    <>
      <button aria-pressed={on} onClick={listen}>
        {on ? "Stop dictation" : "Dictate prompt"}
      </button>
      <small role="status">
        {partial ||
          "Your browser may send voice to its speech service. Review the words before generating."}
      </small>
    </>
  );
}
