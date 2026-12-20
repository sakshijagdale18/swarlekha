import { NextResponse } from "next/server";

// Server-side only: these values are never sent to the browser.
const AI_URL = process.env.AI_SERVICE_URL ?? "http://127.0.0.1:8000";
const AI_KEY = process.env.AI_SERVICE_KEY ?? "";

// Same public values your login page already uses. Used here only to ask Supabase "is this token valid?".
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

// Small in-memory limiter, per logged-in user (per server instance).
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
const hits = new Map<string, number[]>();

function tooMany(userId: string): boolean {
  const now = Date.now();
  if (hits.size > 1000) {
    // keep memory small: forget users with no recent requests
    for (const [id, times] of hits) {
      if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(id);
    }
  }
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(userId, recent);
  return recent.length > MAX_PER_WINDOW;
}

// Asks Supabase Auth whether the access token in the request is valid. Returns the user id or null.
async function getUserId(request: Request): Promise<string | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const user = (await res.json()) as { id?: unknown };
    return typeof user.id === "string" ? user.id : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error("/api/parse: Supabase URL or key is missing in .env.local");
    return NextResponse.json({ error: "Server is not configured" }, { status: 500 });
  }

  // 1. Only logged-in owners may use the AI (it costs money).
  const userId = await getUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "Please log in" }, { status: 401 });
  }

  // 2. Limit how often one owner can call it.
  if (tooMany(userId)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  // 3. Check the input.
  const body = (await request.json().catch(() => null)) as
    | { transcript?: unknown; language?: unknown }
    | null;
  const transcript = typeof body?.transcript === "string" ? body.transcript.trim() : "";
  const language = typeof body?.language === "string" ? body.language : "hi-IN";
  if (!transcript || transcript.length > 500) {
    return NextResponse.json({ error: "Bad transcript" }, { status: 400 });
  }

  // 4. Call the Python service.
  try {
    const res = await fetch(`${AI_URL}/parse`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-service-key": AI_KEY },
      body: JSON.stringify({ transcript, language }),
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json({ error: "AI service error" }, { status: 502 });
    }
    return NextResponse.json(await res.json());
  } catch {
    return NextResponse.json({ error: "AI service not reachable" }, { status: 502 });
  }
}