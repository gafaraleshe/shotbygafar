/*
 * Start "Sign in with Google": a random state and PKCE verifier go in a
 * short-lived httpOnly cookie, then the browser is sent to Google.
 */
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { SITE_URL } from "@/lib/mail";
import { googleConfigured, safeNext } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!googleConfigured())
    return Response.redirect(`${SITE_URL}/login?error=google-off`, 303);

  const next = safeNext(new URL(request.url).searchParams.get("next"));
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  (await cookies()).set("sbg_oauth", JSON.stringify({ state, verifier, next }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 600,
  });

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${SITE_URL}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return Response.redirect(url.toString(), 303);
}
