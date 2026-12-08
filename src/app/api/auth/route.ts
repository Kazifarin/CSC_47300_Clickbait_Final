import { z } from "zod";
import { LIMITS, limitRequest } from "@/lib/server/rate-limit";
import { logIn, loginCookie, loginToken, logOut, signUp, whoIs } from "@/lib/server/users";

/**
 * GET  /api/auth  →  { username }   who is logged in (null when nobody)
 * POST /api/auth  { action: "signup" | "login", username, password }  →  { username }
 * POST /api/auth  { action: "logout" }  →  { username: null }
 *
 * A successful sign up or log in sets the login cookie; log out clears it.
 * The accounts themselves are saved in Supabase (or data/users.json when
 * Supabase isn't set up): see src/lib/server/users.ts.
 */

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["signup", "login"]), username: z.string().max(40), password: z.string().max(200) }),
  z.object({ action: z.literal("logout") }),
]);

/** What the login form shows for each error. */
const MESSAGES = {
  bad_username: "Usernames are 3 to 20 letters, numbers or _.",
  bad_password: "Passwords need at least 6 characters.",
  taken: "That username is taken. Pick another, or log in.",
  wrong_login: "Wrong username or password.",
} as const;

export async function GET(request: Request) {
  const limited = limitRequest(request, LIMITS.userData);
  if ("response" in limited) return limited.response;
  const username = await whoIs(loginToken(request));
  return Response.json({ username }, { headers: limited.headers });
}

export async function POST(request: Request) {
  const limited = limitRequest(request, LIMITS.auth);
  if ("response" in limited) return limited.response;
  const headers = limited.headers;

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400, headers });
  const body = parsed.data;

  if (body.action === "logout") {
    const token = loginToken(request);
    if (token) await logOut(token);
    headers.append("set-cookie", loginCookie(request, null));
    return Response.json({ username: null }, { headers });
  }

  let result;
  try {
    result = body.action === "signup" ? await signUp(body.username.trim(), body.password) : await logIn(body.username.trim(), body.password);
  } catch (err) {
    console.error("[auth]", err);
    return Response.json({ error: "database", message: "The database couldn't be reached. Check the Supabase settings in .env.local." }, { status: 503, headers });
  }
  if (!result.ok) {
    return Response.json({ error: result.error, message: MESSAGES[result.error] }, { status: result.error === "taken" ? 409 : result.error === "wrong_login" ? 401 : 400, headers });
  }
  headers.append("set-cookie", loginCookie(request, result.token));
  return Response.json({ username: result.username }, { headers });
}
