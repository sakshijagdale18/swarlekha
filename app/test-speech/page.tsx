"use client";

import { useRef, useState } from "react";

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

export default function TestSpeech() {
  const [lang, setLang] = useState("hi-IN");
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [listening, setListening] = useState(false);
  const recRef = useRef<Rec | null>(null);

  function start() {
    const w = window as unknown as {
      SpeechRecognition?: new () => Rec;
      webkitSpeechRecognition?: new () => Rec;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setErr("This browser does not support speech recognition. Use Chrome.");
      return;
    }
    const rec = new Ctor();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) =>
      setText(Array.from(e.results).map((r) => r[0].transcript).join(" "));
    rec.onerror = (e) => setErr(e.error);
    rec.onend = () => setListening(false);
    setErr("");
    setText("");
    rec.start();
    recRef.current = rec;
    setListening(true);
  }

  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">Speech test</h1>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value)}
        className="w-full rounded border p-3 text-lg"
      >
        <option value="hi-IN">Hindi (hi-IN)</option>
        <option value="mr-IN">Marathi (mr-IN)</option>
        <option value="en-IN">English India (en-IN)</option>
      </select>
      <button
        onClick={listening ? () => recRef.current?.stop() : start}
        className="w-full rounded-lg bg-saffron p-4 text-lg text-white"
      >
        {listening ? "Stop" : "Start speaking"}
      </button>
      {err && <p className="text-red-600">Error: {err}</p>}
      <p className="min-h-16 rounded bg-white p-4 text-lg shadow">
        {text || "Your words will appear here."}
      </p>
    </main>
  );
}