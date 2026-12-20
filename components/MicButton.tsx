type Props = {
  listening: boolean;
  onClick: () => void;
};

function MicIcon() {
  return (
    <svg width="56" height="56" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="2.5" width="6" height="12" rx="3" fill="currentColor" />
      <path
        d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5M8.5 21.5h7"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function MicButton({ listening, onClick }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={listening}
      aria-label={listening ? "Stop listening" : "Start listening"}
      className={`sk-mic${listening ? " is-live" : ""}`}
    >
      <span className="sk-mic-ring" aria-hidden="true" />
      <span className="sk-mic-ring sk-mic-ring-2" aria-hidden="true" />
      <span className="sk-mic-core">
        {listening ? (
          <span className="sk-bars" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </span>
        ) : (
          <MicIcon />
        )}
      </span>
    </button>
  );
}