"use client";

import { useRef, useState } from "react";
import MicButton from "./MicButton";
import { parseSale, type ParsedSale } from "@/lib/parse";

type Rec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const LANGS = [
  { code: "hi-IN", label: "हिन्दी" },
  { code: "mr-IN", label: "मराठी" },
  { code: "en-IN", label: "English" },
];

const PAYMENT_LABEL = {
  credit: "Udhaar (credit)",
  paid: "Paid",
  unknown: "Not said",
};

export default function ShopClient() {
  const [lang, setLang] = useState("hi-IN");
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [sale, setSale] = useState<ParsedSale | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const recRef = useRef<Rec | null>(null);
  const lastText = useRef("");

  function start() {
    const w = window as unknown as {
      SpeechRecognition?: new () => Rec;
      webkitSpeechRecognition?: new () => Rec;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setError("This browser can't listen. Please use Chrome.");
      return;
    }

    const rec = new Ctor();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (e) => {
      const text = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join(" ");
      lastText.current = text;
      setTranscript(text);
    };
    rec.onerror = (e) => setError(`Could not listen (${e.error}). Try again.`);
    rec.onend = () => {
      setListening(false);
      if (lastText.current.trim()) {
        setSale(parseSale(lastText.current));
      } else {
        setError("Awaaz saaf nahi aayi, phir boliye.");
      }
    };

    lastText.current = "";
    setTranscript("");
    setSale(null);
    setConfirmed(false);
    setError("");
    rec.start();
    recRef.current = rec;
    setListening(true);
  }

  function toggle() {
    if (listening) recRef.current?.stop();
    else start();
  }

  function reset() {
    setSale(null);
    setTranscript("");
    setConfirmed(false);
    setError("");
  }

  return (
    <>
      <div className="flex gap-2">
        {LANGS.map((l) => (
          <button
            key={l.code}
            onClick={() => setLang(l.code)}
            className={`rounded-full px-4 py-2 text-lg ${
              lang === l.code ? "bg-ink text-white" : "bg-white shadow"
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>

      <MicButton listening={listening} onClick={toggle} />

      <p className="text-lg">
        {listening ? "Listening..." : error || "Tap and speak the sale"}
      </p>

      {transcript && (
        <p className="w-full rounded-xl bg-white p-4 text-lg shadow">
          “{transcript}”
        </p>
      )}

      <section className="w-full rounded-2xl bg-white p-5 shadow">
        <h2 className="text-xl font-semibold">Current bill</h2>

        {!sale ? (
          <p className="mt-2 opacity-60">Nothing yet. Your sale will appear here.</p>
        ) : (
          <div className="mt-3 space-y-2 text-lg">
            <p>
              <b>Customer:</b> {sale.customer ?? "?"}
            </p>
            <ul className="list-disc pl-6">
              {sale.items.length === 0 && <li>No items heard</li>}
              {sale.items.map((it, i) => (
                <li key={i}>
                  {it.name} {it.qty} {it.unit}
                  {!it.known && " (new item)"}
                </li>
              ))}
            </ul>
            <p>
              <b>Total:</b> {sale.total !== null ? `₹${sale.total}` : "?"}
            </p>
            <p>
              <b>Payment:</b> {PAYMENT_LABEL[sale.payment]}
            </p>

            {sale.missing.length > 0 && (
              <p className="rounded bg-amber-100 p-3 text-base">
                Still needed: {sale.missing.join(", ")}. Please say it again.
              </p>
            )}

            {confirmed ? (
              <p className="rounded bg-green-100 p-3 text-base">
                Confirmed ✓ (saving to the database comes in the next step)
              </p>
            ) : (
              <div className="flex gap-3 pt-2">
                <button
                  disabled={sale.missing.length > 0}
                  onClick={() => setConfirmed(true)}
                  className="flex-1 rounded-lg bg-green-700 p-3 text-white disabled:opacity-40"
                >
                  Haan, sahi hai
                </button>
                <button
                  onClick={reset}
                  className="flex-1 rounded-lg bg-white p-3 shadow"
                >
                  Nahi
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}