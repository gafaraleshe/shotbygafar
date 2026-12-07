/*
 * Studio sign-in: one password (STUDIO_PASSWORD), kept in an httpOnly cookie
 * as an HMAC of the password — change the password and every session ends.
 */
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE = "sbg_studio";

function sessionValue(): string | null {
  const pw = process.env.STUDIO_PASSWORD;
  if (!pw) return null;
  return createHmac("sha256", pw).update("sbg-studio-v1").digest("hex");
}

export const studioEnabled = () => Boolean(process.env.STUDIO_PASSWORD);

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
}

export async function isSignedIn(): Promise<boolean> {
  // Read the cookie first so every studio page is always rendered per request.
  const got = (await cookies()).get(COOKIE)?.value ?? "";
  const v = sessionValue();
  if (!v) return false;
  const a = Buffer.from(got);
  const b = Buffer.from(v);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Gate a studio page or action. */
export async function requireStudio() {
  if (!(await isSignedIn())) redirect("/studio/login");
}
