import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_COOKIE, whoIs } from "@/lib/server/users";

/**
 * Login comes first: every page needs a logged-in user. Anyone who isn't
 * logged in is sent to /login, which brings them back to the page they
 * asked for (?next=...) once they log in.
 *
 * Runs on the server before each page request. The matcher below skips the
 * login page itself, the API routes, Next.js files and anything with a file
 * extension (images, scripts, fonts).
 */
export async function proxy(request: NextRequest) {
  const username = await whoIs(request.cookies.get(LOGIN_COOKIE)?.value);
  if (username) return NextResponse.next();

  const login = new URL("/login", request.url);
  const asked = request.nextUrl.pathname + request.nextUrl.search;
  if (asked !== "/") login.searchParams.set("next", asked);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/((?!login|api|_next|favicon\\.ico|.*\\..*).*)"],
};
