"use client";

type Props = {
  listening: boolean;
  onClick: () => void;
};

export default function MicButton({ listening, onClick }: Props) {
  return (
    <button
      onClick={onClick}
      aria-label={listening ? "Stop listening" : "Start listening"}
      className={`relative h-32 w-32 rounded-full text-4xl text-white shadow-lg transition ${
        listening ? "bg-red-600" : "bg-saffron"
      }`}
    >
      {listening && (
        <span className="absolute inset-0 animate-ping rounded-full bg-red-600/40" />
      )}
      <span className="relative">{listening ? "■" : "🎙"}</span>
    </button>
  );
}