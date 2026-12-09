/*
 * Studio access. Two ways in:
 *   • sign in with Google or an email link as an owner email (lib/session.ts)
 *   • the studio password (STUDIO_PASSWORD), kept in an httpOnly cookie as
 *     an HMAC of the password — change the password and those sessions end.
 */
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountsEnabled, endSession, getSession } from "@/lib/session";

const COOKIE = "sbg_studio";

function sessionValue(): string | null {
  const pw = process.env.STUDIO_PASSWORD;
  if (!pw) return null;
  return createHmac("sha256", pw).update("sbg-studio-v1").digest("hex");
}

export const passwordEnabled = () => Boolean(process.env.STUDIO_PASSWORD);
export const studioEnabled = () => passwordEnabled() || accountsEnabled();

export function passwordMatches(input: string): boolean {
  const pw = process.env.STUDIO_PASSWORD;
  if (!pw) return false;
  const a = Buffer.from(input);
  const b = Buffer.from(pw);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function signIn() {
  const v = sessionValue();
  if (!v) return;
  (await cookies()).set(COOKIE, v, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function signOut() {
  (await cookies()).delete(COOKIE);
  await endSession();
}

export async function isSignedIn(): Promise<boolean> {
  // Read the cookie first so every studio page is always rendered per request.
  const got = (await cookies()).get(COOKIE)?.value ?? "";
  const v = sessionValue();
  if (v) {
    const a = Buffer.from(got);
    const b = Buffer.from(v);
    if (a.length === b.length && timingSafeEqual(a, b)) return true;
  }
  return (await getSession())?.role === "owner";
}

/** Gate a studio page or action. */
export async function requireStudio() {
  if (!(await isSignedIn())) redirect("/studio/login");
}
