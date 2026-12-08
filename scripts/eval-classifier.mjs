// R2.2 eval: sends the 30 labelled messages to /api/classify and prints accuracy.
// Start the dev server with GEMINI_API_KEY set, then: npm run eval:classifier
// Optional: BASE_URL=http://localhost:3000 (default).
import { readFile } from "node:fs/promises";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const { cases } = JSON.parse(await readFile(new URL("../tests/fixtures/utterances.json", import.meta.url), "utf8"));

let correct = 0;
const rows = [];
for (const c of cases) {
  const res = await fetch(`${base}/api/classify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: c.text }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`/api/classify returned ${res.status}: ${JSON.stringify(body)}`);
    process.exit(1);
  }
  const ok = body.intent === c.intent;
  if (ok) correct++;
  rows.push({ ok: ok ? "✓" : "✗", expected: c.intent, got: body.intent, confidence: body.confidence, text: c.text });
}

console.table(rows);
console.log(`Accuracy: ${correct} of ${cases.length} (target 27 of 30)`);
