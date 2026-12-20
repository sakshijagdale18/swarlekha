"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

type Mode = "login" | "signup";

// Turns Supabase's technical errors into a sentence that says what to do next.
function friendlyError(err: { message?: string; status?: number } | null, mode: Mode): string {
  const msg = (err?.message ?? "").toLowerCase();
  if (err?.status === 429 || msg.includes("rate limit") || msg.includes("too many")) {
    return "Too many tries in a short time. Wait a minute, then try again.";
  }
  if (msg.includes("invalid login")) return "Email or password is wrong. Check both and try again.";
  if (msg.includes("not confirmed")) return "Confirm your email first. Open the link we sent you, then log in.";
  if (msg.includes("already registered") || msg.includes("already been registered")) {
    return "This email already has an account. Choose Log in instead.";
  }
  if (msg.includes("password") && (msg.includes("least") || msg.includes("weak") || msg.includes("short"))) {
    return "Choose a longer password, at least 6 characters.";
  }
  if (msg.includes("invalid") && msg.includes("email")) return "This email address does not look right.";
  if (msg.includes("fetch") || msg.includes("network")) {
    return "Could not reach the server. Check your internet and try again.";
  }
  return mode === "login" ? "Could not log in. Try again." : "Could not create the account. Try again.";
}

export default function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    // The landing page links here with ?mode=signup. Read it here so no Suspense is needed.
    if (new URLSearchParams(window.location.search).get("mode") === "signup") setMode("signup");
    try {
      createClient()
        .auth.getUser()
        .then(({ data }) => {
          if (data.user) router.replace("/shop");
        })
        .catch(() => {});
    } catch {
      // Supabase settings missing: the form will show a clear error on submit
    }
  }, [router]);

  function switchMode(next: Mode) {
    setMode(next);
    setError("");
    setInfo("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const supabase = createClient();
      if (mode === "login") {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (err) throw err;
        router.replace("/shop");
      } else {
        const { data, error: err } = await supabase.auth.signUp({ email: email.trim(), password });
        if (err) throw err;
        if (data.session) {
          router.replace("/shop");
        } else {
          setInfo("Check your email to confirm your account, then log in.");
          setMode("login");
          setPassword("");
        }
      }
    } catch (err) {
      setError(friendlyError(err as { message?: string; status?: number }, mode));
    } finally {
      setBusy(false);
    }
  }

  const isLogin = mode === "login";

  return (
    <div className="sk-cover au-root">
      <div className="au-shell">
        <aside className="au-brand">
          <Link href="/" className="au-logo">
            Swarlekha
          </Link>
          <h1 className="au-promise">Your khata, in your voice.</h1>
          <p className="au-deva" lang="hi">
            आपका खाता, आपकी आवाज़ में।
          </p>
          <ul className="au-points">
            <li>Say a sale in Hindi, Marathi or English.</li>
            <li>Nothing is saved until you say yes.</li>
            <li>Only your shop can see your customers.</li>
          </ul>
        </aside>

        <main className="au-card sk-page">
          <div className="au-tabs" role="tablist" aria-label="Account">
            <button
              type="button"
              role="tab"
              aria-selected={isLogin}
              className="au-tab"
              onClick={() => switchMode("login")}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isLogin}
              className="au-tab"
              onClick={() => switchMode("signup")}
            >
              Create account
            </button>
          </div>

          <h2 className="au-title">{isLogin ? "Welcome back" : "Start your khata"}</h2>
          <p className="au-sub">
            {isLogin ? "Log in to see today's bills and who owes you." : "It takes a minute. Then you can say your first sale."}
          </p>

          <form onSubmit={submit} className="au-form" noValidate={false}>
            <label className="au-field">
              <span className="au-label">Email</span>
              <input
                className="sk-input sk-input-lg"
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </label>

            <label className="au-field">
              <span className="au-label">Password</span>
              <span className="au-pass">
                <input
                  className="sk-input sk-input-lg"
                  type={show ? "text" : "password"}
                  name="password"
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isLogin ? "Your password" : "At least 6 characters"}
                />
                <button
                  type="button"
                  className="au-show"
                  onClick={() => setShow((s) => !s)}
                  aria-pressed={show}
                >
                  {show ? "Hide" : "Show"}
                </button>
              </span>
            </label>

            {error && (
              <p className="sk-note is-error" role="alert">
                {error}
              </p>
            )}
            {info && (
              <p className="sk-note is-ai" role="status">
                {info}
              </p>
            )}

            <button type="submit" className="sk-btn sk-btn-primary au-submit" disabled={busy}>
              {busy ? (isLogin ? "Logging in..." : "Creating account...") : isLogin ? "Log in" : "Create account"}
            </button>
          </form>

          <p className="au-switch">
            {isLogin ? "New to Swarlekha?" : "Already have an account?"}{" "}
            <button type="button" className="au-link" onClick={() => switchMode(isLogin ? "signup" : "login")}>
              {isLogin ? "Create an account" : "Log in"}
            </button>
          </p>
        </main>
      </div>
    </div>
  );
}
