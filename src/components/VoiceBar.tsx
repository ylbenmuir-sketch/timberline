"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, X } from "lucide-react";
import { VOICE_SAMPLES } from "@/lib/voice";
import { Btn, cx } from "./ui";

// Minimal typing for the Web Speech API, which TypeScript's DOM lib does not ship.
interface SpeechResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface Recognizer {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<SpeechResult> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognizerCtor = new () => Recognizer;

function speechCtor(): RecognizerCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognizerCtor; webkitSpeechRecognition?: RecognizerCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

type Phase = "idle" | "listening" | "streaming";

/**
 * The inline Voice-to-Quote bar. Dictate, type, or play a sample walkthrough; `onApply` builds the
 * draft and returns a one-line summary of what it added, or null when it found no tree work.
 */
export function VoiceBar({ onApply, onClose }: { onApply: (text: string) => string | null; onClose: () => void }) {
  const [canListen] = useState(() => !!speechCtor());
  const [phase, setPhase] = useState<Phase>("idle");
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const rec = useRef<Recognizer | null>(null);
  const heard = useRef("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
      rec.current?.abort();
    },
    [],
  );

  const apply = (t: string) => {
    const body = t.trim();
    if (!body) return;
    const summary = onApply(body);
    setResult(summary ? { ok: true, text: summary } : { ok: false, text: "No tree work found in that. Name the tree and what happens to it." });
  };

  /** Stream a sample in word by word over about a second, then build from it. */
  const play = (sample: string) => {
    if (phase !== "idle") return;
    const words = sample.split(" ");
    let i = 0;
    setResult(null);
    setText("");
    setPhase("streaming");
    timer.current = setInterval(() => {
      i += 1;
      setText(words.slice(0, i).join(" "));
      if (i < words.length) return;
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      setPhase("idle");
      apply(sample);
    }, Math.round(1000 / words.length));
  };

  const listen = () => {
    if (phase === "listening") {
      rec.current?.stop();
      return;
    }
    const Ctor = speechCtor();
    if (!Ctor || phase !== "idle") return;
    const r = new Ctor();
    r.lang = "en-US";
    r.interimResults = true;
    r.continuous = false;
    heard.current = "";
    r.onresult = (e) => {
      heard.current = Array.from(e.results, (x) => x[0].transcript).join(" ");
      setText(heard.current);
    };
    r.onerror = () => setResult({ ok: false, text: "Microphone unavailable. Type the walkthrough or play a sample." });
    r.onend = () => {
      rec.current = null;
      setPhase("idle");
      if (heard.current.trim()) apply(heard.current);
    };
    rec.current = r;
    setResult(null);
    setText("");
    setPhase("listening");
    try {
      r.start();
    } catch {
      rec.current = null;
      setPhase("idle");
      setResult({ ok: false, text: "Microphone unavailable. Type the walkthrough or play a sample." });
    }
  };

  const busy = phase !== "idle";

  return (
    <div className="shrink-0 border-b border-line bg-canvas px-6 py-3" role="region" aria-label="Voice-to-Quote">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={listen}
          disabled={!canListen || phase === "streaming"}
          aria-pressed={phase === "listening"}
          aria-label={phase === "listening" ? "Stop dictation" : "Start dictation"}
          title={canListen ? "Dictate the yard walkthrough" : "Live dictation needs Chrome, Edge or Safari. Type it or play a sample."}
          className={cx(
            "grid size-9 shrink-0 place-items-center rounded-md ring-1 transition-colors disabled:opacity-40",
            phase === "listening" ? "bg-orange text-white ring-orange" : "bg-white text-ink ring-line-strong hover:bg-warm",
          )}
        >
          {phase === "listening" ? <Square className="size-3.5" fill="currentColor" /> : <Mic className="size-4" />}
        </button>
        <input
          aria-label="Yard walkthrough transcript"
          value={text}
          readOnly={busy}
          onChange={(e) => {
            setText(e.target.value);
            setResult(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") apply(text);
            if (e.key === "Escape") e.stopPropagation();
          }}
          placeholder={phase === "listening" ? "Listening… describe the tree, the access and the cleanup" : "Describe the yard out loud, type it, or play a sample walkthrough"}
          className="h-9 min-w-0 flex-1 rounded-md bg-white px-3 text-[13px] text-ink outline-none ring-1 ring-line-strong transition placeholder:text-faint focus:ring-2 focus:ring-forest/45"
        />
        <Btn type="button" size="md" variant="dark" disabled={busy || !text.trim()} onClick={() => apply(text)}>Build Quote</Btn>
        <button type="button" onClick={onClose} aria-label="Close Voice-to-Quote" className="-mr-2 grid size-8 shrink-0 place-items-center rounded-md text-muted transition hover:bg-warm hover:text-ink"><X className="size-4" /></button>
      </div>
      <div className="mt-2 flex min-h-7 items-center gap-2">
        <span className="shrink-0 text-xs text-faint">Samples</span>
        {VOICE_SAMPLES.map((s) => (
          <button
            key={s.key}
            type="button"
            disabled={busy}
            onClick={() => play(s.text)}
            title={s.text}
            className="h-7 shrink-0 whitespace-nowrap rounded-md bg-white px-2.5 text-xs font-medium text-ink ring-1 ring-line-strong transition-colors hover:bg-warm disabled:opacity-50"
          >
            {s.title}
          </button>
        ))}
        <p className={cx("num min-w-0 flex-1 truncate text-right text-xs", result ? (result.ok ? "font-medium text-forest" : "font-medium text-over") : "text-faint")} aria-live="polite" title={result?.text}>
          {result ? result.text : phase === "streaming" ? "Transcribing…" : "Fills the draft for review. Never sends on its own."}
        </p>
      </div>
    </div>
  );
}
