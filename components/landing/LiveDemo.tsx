"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { parseSale } from "@/lib/parse";

// This demo runs the real rule-based parser from the app, right in the visitor's browser.
const SAMPLES = [
  { label: "हिन्दी", lang: "hi-IN", text: "Ramesh ko do kilo cheeni, ek packet chai patti, total do sau bees, udhaar" },
  { label: "मराठी", lang: "mr-IN", text: "Anita tai la dedh kilo sakhar, saath rupaye, udhaar" },
  { label: "English", lang: "en-IN", text: "Sold two kilo rice to Mahesh for 120 rupees, paid in cash" },
];

const UNIT_LABEL: Record<string, string> = { l: "litre" };
const money = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

type Rec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function listenerCtor(): (new () => Rec) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => Rec;
    webkitSpeechRecognition?: new () => Rec;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export default function LiveDemo() {
  const [lang, setLang] = useState(SAMPLES[0].lang);
  const [text, setText] = useState(SAMPLES[0].text);
  const [canListen, setCanListen] = useState(false);
  const [listening, setListening] = useState(false);
  const [playing, setPlaying] = useState(false);
  const recRef = useRef<Rec | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  function stopPlay() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setPlaying(false);
  }

  // "Hears" a sample word by word, like a person speaking, so the bill is written live.
  function play(full: string) {
    stopPlay();
    const words = full.split(" ");
    let n = 0;
    setText("");
    setPlaying(true);
    timer.current = setInterval(() => {
      n += 1;
      setText(words.slice(0, n).join(" "));
      if (n >= words.length) stopPlay();
    }, 330);
  }

  useEffect(() => {
    setCanListen(listenerCtor() !== null);
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!calm) play(SAMPLES[0].text);
    return () => {
      recRef.current?.stop();
      if (timer.current) clearInterval(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sale = useMemo(() => (text.trim() ? parseSale(text) : null), [text]);

  function pick(sample: (typeof SAMPLES)[number]) {
    recRef.current?.stop();
    setLang(sample.lang);
    play(sample.text);
  }

  function toggleMic() {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const Ctor = listenerCtor();
    if (!Ctor) return;
    stopPlay();
    const rec = new Ctor();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      setText(
        Array.from(e.results)
          .map((r) => r[0].transcript)
          .join(" ")
      );
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  return (
    <div className="lp-demo">
      <div className="lp-demo-head">
        <h2 className="lp-demo-title">Try it now</h2>
        <p className="lp-demo-sub">Runs in your browser. No sign-up.</p>
      </div>

      <div className="lp-chips" role="group" aria-label="Example sentences">
        {SAMPLES.map((s) => (
          <button
            key={s.lang}
            type="button"
            className="lp-chip"
            aria-pressed={lang === s.lang && text === s.text}
            onClick={() => pick(s)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <p className={`lp-hearing${playing || listening ? " is-on" : ""}`} role="status">
        <span className="lp-bars" aria-hidden="true">
          <i /><i /><i /><i /><i />
        </span>
        {listening ? "Listening to you..." : playing ? "Hearing the sale and writing the bill..." : "Edit the sentence, or speak your own."}
        {!playing && !listening && (
          <button type="button" className="lp-replay" onClick={() => play(text.trim() || SAMPLES[0].text)}>
            Play again
          </button>
        )}
      </p>

      <div className="lp-say">
        <textarea
          className="lp-input"
          value={text}
          onChange={(e) => {
            stopPlay();
            setText(e.target.value);
          }}
          rows={3}
          aria-label="Say or type a sale"
          placeholder="Type a sale, for example: Sunita ko ek kilo chawal, ek sau paitees rupaye, cash"
        />
        {canListen && (
          <button
            type="button"
            className={`lp-mic${listening ? " is-live" : ""}`}
            onClick={toggleMic}
            aria-pressed={listening}
            aria-label={listening ? "Stop listening" : "Speak a sale"}
          >
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="9" y="2.5" width="6" height="12" rx="3" fill="currentColor" />
              <path
                d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5M8.5 21.5h7"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )}
      </div>

      <section className="sk-page" aria-label="Bill preview" aria-live="polite">
        <div className="sk-page-head">
          <h3 className="sk-title">Your bill</h3>
          {sale && sale.missing.length === 0 && <span className="sk-engine is-fast">Understood instantly</span>}
        </div>

        {!sale ? (
          <div className="sk-empty">
            <p>Pick a sentence above or type your own. The bill appears here.</p>
          </div>
        ) : (
          <div>
            <div className="sk-row">
              <span className="sk-label">Customer</span>
              <span className="sk-value">
                {sale.customer ? <span key={sale.customer} className="lp-ink">{sale.customer}</span> : <span className="sk-missing">say the name</span>}
              </span>
            </div>

            {sale.items.length === 0 ? (
              <div className="sk-row">
                <span className="sk-label">Items</span>
                <span className="sk-faint">None mentioned</span>
              </div>
            ) : (
              sale.items.map((it, i) => (
                <div className="sk-row" key={i}>
                  <span className="sk-item lp-ink">
                    {it.name}
                    {!it.known && <span className="sk-new">new item</span>}
                  </span>
                  <span className="sk-value">
                    {it.qty} {UNIT_LABEL[it.unit] ?? it.unit}
                  </span>
                </div>
              ))
            )}

            <div className="sk-row sk-row-total">
              <span className="sk-label">Total</span>
              <span className="sk-amount">
                {sale.total !== null ? <span key={sale.total} className="lp-ink">₹{money(sale.total)}</span> : <span className="sk-missing">say the amount</span>}
              </span>
            </div>

            <div className="sk-row sk-row-pay">
              <span className="sk-label">Payment</span>
              {sale.payment === "unknown" ? (
                <span className="sk-missing">say udhaar or cash</span>
              ) : (
                <span>
                  <span key={sale.payment} className={`sk-stamp is-${sale.payment}`}>
                    {sale.payment === "credit" ? "Udhaar" : "Paid"}
                  </span>
                  {sale.payment === "credit" && <span className="sk-sr"> (credit)</span>}
                </span>
              )}
            </div>

            {sale.missing.length > 0 && (
              <p className="sk-note">
                Still needed: {sale.missing.join(", ")}. In the app, Swarlekha asks you to say it again.
              </p>
            )}
          </div>
        )}
        <p className="lp-demo-foot">
          The full app also asks an AI to fill in unusual phrases, and always waits for your yes before saving.
        </p>
      </section>
    </div>
  );
}
