import { z } from "zod";
import { LIMITS, limitRequest } from "@/lib/server/rate-limit";
import { getProfile, loginToken, saveItem, storageName, whoIs } from "@/lib/server/users";

/**
 * Dynamic route: the [username] part of the URL changes per user.
 *
 * GET /api/users/rin               →  { username, createdAt, lastLoginAt, data, storage }
 * PUT /api/users/rin  { key, value }  →  { ok: true }   (value null deletes the item)
 *
 * You can only read or change your own data: the login cookie must belong to
 * the same username that is in the URL.
 */

const SaveBody = z.object({ key: z.string().max(120), value: z.unknown() });

/** Checks the login cookie against the username in the URL. Returns an error response, or null when allowed. */
async function checkOwner(request: Request, username: string, headers: Headers): Promise<Response | null> {
  const loggedIn = await whoIs(loginToken(request));
  if (!loggedIn) return Response.json({ error: "not_logged_in" }, { status: 401, headers });
  if (loggedIn.toLowerCase() !== username.toLowerCase()) return Response.json({ error: "not_your_profile" }, { status: 403, headers });
  return null;
}

export async function GET(request: Request, ctx: RouteContext<"/api/users/[username]">) {
  const limited = limitRequest(request, LIMITS.userData);
  if ("response" in limited) return limited.response;
  const { username } = await ctx.params;

  const denied = await checkOwner(request, username, limited.headers);
  if (denied) return denied;
  const profile = await getProfile(username);
  if (!profile) return Response.json({ error: "no_user" }, { status: 404, headers: limited.headers });
  return Response.json({ ...profile, storage: storageName() }, { headers: limited.headers });
}

export async function PUT(request: Request, ctx: RouteContext<"/api/users/[username]">) {
  const limited = limitRequest(request, LIMITS.userData);
  if ("response" in limited) return limited.response;
  const { username } = await ctx.params;

  const denied = await checkOwner(request, username, limited.headers);
  if (denied) return denied;
  const parsed = SaveBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400, headers: limited.headers });

  const result = await saveItem(username, parsed.data.key, parsed.data.value ?? null);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.error === "too_big" ? 413 : 400, headers: limited.headers });
  return Response.json({ ok: true }, { headers: limited.headers });
}
