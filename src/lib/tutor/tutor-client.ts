/** Browser call to /api/tutor. Throws on failure so the controller can use its fallback reply. */
export async function requestTutorReply(turn: string): Promise<string> {
  const res = await fetch("/api/tutor", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ turn }),
  });
  if (!res.ok) throw new Error(`tutor ${res.status}`);
  const { text } = (await res.json()) as { text?: string };
  if (!text) throw new Error("empty tutor reply");
  return text;
}
