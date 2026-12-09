/*
 * Google sends the visitor back here. Check the state, trade the code for a
 * token (server to server, with the PKCE verifier), read the verified email
 * and sign them in.
 */
import { cookies } from "next/headers";
import { SITE_URL } from "@/lib/mail";
import { googleConfigured, homeFor, safeNext, startSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const fail = (reason: string) =>
  Response.redirect(`${SITE_URL}/login?error=${reason}`, 303);

export async function GET(request: Request) {
  if (!googleConfigured()) return fail("google-off");
  const params = new URL(request.url).searchParams;
  const jar = await cookies();
  const raw = jar.get("sbg_oauth")?.value;
  jar.delete({ name: "sbg_oauth", path: "/api/auth/google" });

  let saved: { state?: string; verifier?: string; next?: string } = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch {}
  const code = params.get("code");
  if (params.get("error")) return fail("google-cancelled");
  if (!code || !saved.state || saved.state !== params.get("state") || !saved.verifier)
    return fail("google-expired");

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${SITE_URL}/api/auth/google/callback`,
        grant_type: "authorization_code",
        code_verifier: saved.verifier,
      }),
    });
    if (!tokenRes.ok) return fail("google-failed");
    const { access_token } = (await tokenRes.json()) as { access_token?: string };
    if (!access_token) return fail("google-failed");

    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!infoRes.ok) return fail("google-failed");
    const info = (await infoRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };
    if (!info.email || info.email_verified !== true) return fail("google-unverified");

    const role = await startSession({ email: info.email, name: info.name, googleSub: info.sub });
    return Response.redirect(`${SITE_URL}${safeNext(saved.next, homeFor(role))}`, 303);
  } catch {
    return fail("google-failed");
  }
}
