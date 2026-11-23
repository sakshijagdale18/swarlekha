"use client";

import { useState } from "react";
import { parseSale } from "@/lib/parse";

export default function TestParser() {
  const [text, setText] = useState(
    "Ramesh ko do kilo cheeni, ek packet chai patti, total do sau bees, udhaar"
  );
  const result = parseSale(text);

  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">Parser test</h1>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        className="w-full rounded border p-3 text-lg"
      />
      <pre className="overflow-auto rounded bg-white p-4 text-sm shadow">
        {JSON.stringify(result, null, 2)}
      </pre>
    </main>
  );
}