import Link from "next/link";
import type { Metadata } from "next";
import "@/components/shop.css";
import "@/components/landing/landing.css";
import LiveDemo from "@/components/landing/LiveDemo";
import { NavActions, StartButton } from "@/components/landing/AuthCta";

export const metadata: Metadata = {
  title: "Swarlekha: bolo, hisaab ho jayega",
  description:
    "Say a sale in Hindi, Marathi or English. Swarlekha writes the bill and keeps every customer's udhaar for your kirana shop.",
};

const STEPS = [
  {
    title: "Say the sale",
    text: "Tap the mic and talk the way you do at the counter.",
    example: "“Ramesh ko do kilo cheeni, total do sau bees, udhaar.”",
  },
  {
    title: "Check the bill",
    text: "Swarlekha reads the bill back to you. Nothing is saved until you say Haan, sahi hai.",
  },
  {
    title: "Share and collect",
    text: "Send a receipt on WhatsApp. When the customer pays, tap Received and the balance updates.",
  },
];

const FEATURES = [
  ["Three languages", "Speak Hindi, Marathi or English, or mix them in one sentence."],
  ["You always confirm", "Swarlekha never saves a bill on its own. You see it, then you approve it."],
  ["Private to your shop", "Every shop sees only its own customers. Nobody else can open your khata."],
  ["WhatsApp built in", "Receipts and payment reminders open in WhatsApp, ready to send."],
  ["Clear about its doubts", "If a name or an amount is missing, it says so and asks again instead of guessing."],
];

const STACK = [
  ["Screen", "Next.js, React, TypeScript"],
  ["Voice", "Browser speech recognition in three languages"],
  ["Understanding", "A tested rule parser first, an LLM through a FastAPI service for the gaps"],
  ["Data", "Supabase Postgres with login and row-level security"],
  ["Testing", "38 labelled Hindi, Marathi and English sentences"],
];

export default function LandingPage() {
  return (
    <div className="sk-cover lp-root">
      <header className="lp-wrap">
        <nav className="lp-nav" aria-label="Main">
          <Link href="/" className="lp-logo">
            Swarlekha
          </Link>
          <NavActions />
        </nav>
      </header>

      <main>
        <section className="lp-wrap lp-hero" aria-labelledby="hero-title">
          <div>
            <h1 id="hero-title" className="lp-h1">
              Bolo, hisaab ho jayega.
            </h1>
            <p className="lp-deva" lang="hi">
              बोलो, हिसाब हो जाएगा।
            </p>
            <p className="lp-lead">
              Tell Swarlekha a sale in Hindi, Marathi or English. It writes the bill and keeps every
              customer&apos;s udhaar for you.
            </p>
            <div className="lp-cta-row">
              <StartButton />
              <a href="#how" className="sk-btn lp-btn-outline">
                See how it works
              </a>
            </div>
            <p className="lp-promise">Made for kirana shops. Nothing is saved until you say yes.</p>
          </div>
          <LiveDemo />
        </section>

        <section id="how" className="lp-band lp-band-deep" aria-labelledby="how-title">
          <div className="lp-wrap">
            <h2 id="how-title" className="lp-h2">
              From your voice to the khata in three steps
            </h2>
            <p className="lp-sub">No typing, no calculator, no loose paper slips.</p>
            <ol className="lp-steps">
              {STEPS.map((s, i) => (
                <li className="lp-step" key={s.title}>
                  <span className="lp-step-no" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3>{s.title}</h3>
                  <p>
                    {s.text}
                    {s.example && <span className="lp-say-example">{s.example}</span>}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-band" aria-labelledby="why-title">
          <div className="lp-wrap">
            <h2 id="why-title" className="lp-h2">
              Built to be trusted with your khata
            </h2>
            <p className="lp-sub">The things a shopkeeper asks before using any app.</p>
            <div className="sk-page lp-ledger">
              <ul className="lp-feats">
                {FEATURES.map(([name, text]) => (
                  <li className="lp-feat" key={name}>
                    <span className="lp-feat-name">{name}</span>
                    <p className="lp-feat-text">{text}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="lp-band lp-band-ivory" aria-labelledby="hood-title">
          <div className="lp-wrap lp-hood">
            <div>
              <h2 id="hood-title" className="lp-h2">
                Rules first, AI second
              </h2>
              <p>
                A tested parser reads everyday sentences instantly, in your browser. When it misses a detail, a
                Python service asks an LLM to fill in only that gap.
              </p>
              <p>
                The model never adds up your prices. Its answer is checked in code, shown to you, and saved only
                after you confirm.
              </p>
            </div>
            <dl className="lp-stack">
              {STACK.map(([k, v]) => (
                <div className="lp-stack-row" key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="lp-band lp-final" aria-labelledby="final-title">
          <div className="lp-wrap">
            <h2 id="final-title" className="lp-h2">
              Your customers owe you. Keep count by voice.
            </h2>
            <StartButton guestLabel="Start your khata" />
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <span>Swarlekha</span>
          <span>Built for the India Runs on Voice hackathon.</span>
          <Link href="/login">Log in</Link>
        </div>
      </footer>
    </div>
  );
}
