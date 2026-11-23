import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const form = await request.formData();
  const audio = form.get("audio");

  if (!(audio instanceof File)) {
    return NextResponse.json({ error: "No audio received" }, { status: 400 });
  }

  return NextResponse.json({
    transcript: `(fake) Received ${audio.size} bytes of ${audio.type}`,
  });
}