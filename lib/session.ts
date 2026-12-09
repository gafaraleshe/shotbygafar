/*
 * Accounts — you and your clients sign in the same way:
 *
 *   • Google        GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET
 *   • Email link    a one-time link sent through Resend (any email address)
 *
 * Whoever signs in with an owner email (STUDIO_EMAILS, comma-separated;
 * defaults to ENQUIRY_TO) gets the studio. Everyone else gets their client
 * account, matched to their bookings by email.
 *
 * Sessions live in Postgres; the browser only holds a random token in an
 * httpOnly cookie, and the database only holds its SHA-256 hash.
 */
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { type Client, db, dbConfigured } from "@/lib/db";
import {
  OWNER_EMAIL,
  SITE_URL,
  clientMailConfigured,
  mailClient,
  mailConfigured,
  mailOwnerTo,
} from "@/lib/mail";

const COOKIE = "sbg_session";
const SESSION_DAYS = 30;
const LINK_MINUTES = 20;

export type Role = "owner" | "client";
export type Session = { email: string; role: Role; client: Client | null };

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const token = () => randomBytes(32).toString("base64url");

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ownerEmails(): string[] {
  const raw = process.env.STUDIO_EMAILS || OWNER_EMAIL;
  return raw.split(",").map(normalizeEmail).filter(Boolean);
}

export const isOwnerEmail = (email: string) =>
  ownerEmails().includes(normalizeEmail(email));

export const googleConfigured = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** Email links can reach any address only with a verified sender. */
export const emailLoginConfigured = () => clientMailConfigured();

export const accountsEnabled = () =>
  dbConfigured() && (googleConfigured() || emailLoginConfigured());

/** Only same-site paths, never "//host" or a full URL. */
export function safeNext(next: unknown, fallback = ""): string {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : fallback;
}

export const homeFor = (role: Role) => (role === "owner" ? "/studio" : "/account");

// ── Sessions ──

/** Sign someone in: owners get the studio, everyone else a client account. */
export async function startSession(input: {
  email: string;
  name?: string | null;
  googleSub?: string | null;
}): Promise<Role> {
  const sql = await db();
  const email = normalizeEmail(input.email);
  const role: Role = isOwnerEmail(email) ? "owner" : "client";

  let clientId: number | null = null;
  if (role === "client") {
    const fallbackName = input.name?.trim() || email.split("@")[0];
    const [c] = await sql<{ id: number }[]>`
      insert into clients (name, email, google_sub, last_login_at)
      values (${fallbackName}, ${email}, ${input.googleSub ?? null}, now())
      on conflict (email) do update set
        google_sub = coalesce(clients.google_sub, excluded.google_sub),
        last_login_at = now()
      returning id`;
    clientId = c.id;
  }

  const t = token();
  await sql`
    insert into sessions (token_hash, email, role, client_id, expires_at)
    values (${hash(t)}, ${email}, ${role}, ${clientId},
            now() + ${`${SESSION_DAYS} days`}::interval)`;
  // Tidy up while we're here.
  await sql`delete from sessions where expires_at < now()`;

  (await cookies()).set(COOKIE, t, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * SESSION_DAYS,
  });
  return role;
}

export async function getSession(): Promise<Session | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t || !dbConfigured()) return null;
  try {
    const sql = await db();
    const [row] = await sql<{ email: string; role: Role; client: Client | null }[]>`
      select s.email, s.role, case when c.id is null then null else row_to_json(c.*) end as client
      from sessions s left join clients c on c.id = s.client_id
      where s.token_hash = ${hash(t)} and s.expires_at > now()`;
    if (!row) return null;
    // An owner email removed from STUDIO_EMAILS loses the studio at once.
    if (row.role === "owner" && !isOwnerEmail(row.email)) return null;
    return row;
  } catch {
    return null;
  }
}

export async function endSession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  jar.delete(COOKIE);
  if (t && dbConfigured()) {
    const sql = await db();
    await sql`delete from sessions where token_hash = ${hash(t)}`;
  }
}

// ── Email links ──

export type LinkResult = { ok: true } | { ok: false; error: string };

/** Email a one-time sign-in link. Says "sent" whether or not the address is known. */
export async function sendLoginLink(rawEmail: string, next: string): Promise<LinkResult> {
  const email = normalizeEmail(rawEmail);
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Enter a valid email address." };
  if (!dbConfigured() || !mailConfigured())
    return { ok: false, error: "Email sign-in isn't switched on yet." };
  // Owner links go to your own inbox, so they work even without a verified sender.
  if (!isOwnerEmail(email) && !emailLoginConfigured())
    return { ok: false, error: "Email sign-in isn't switched on yet — try Google." };

  const sql = await db();
  const [{ n }] = await sql<{ n: string }[]>`
    select count(*) as n from login_links
    where email = ${email} and created_at > now() - interval '10 minutes'`;
  if (Number(n) >= 3)
    return { ok: false, error: "A few links are already on their way — check your inbox, or try again in 10 minutes." };

  const t = token();
  await sql`
    insert into login_links (token_hash, email, next_path, expires_at)
    values (${hash(t)}, ${email}, ${safeNext(next) || null},
            now() + ${`${LINK_MINUTES} minutes`}::interval)`;
  await sql`delete from login_links where expires_at < now() - interval '1 day'`;

  const link = `${SITE_URL}/login/verify?token=${t}`;
  const mail = {
    to: email,
    subject: "Your SHOTBYGAFAR sign-in link",
    body: [
      "Tap the button to sign in. The link works once and expires in 20 minutes.",
      "If you didn't ask for this, you can ignore this email.",
    ],
    button: { label: "Sign in", href: link },
  };
  const sent = isOwnerEmail(email)
    ? await mailOwnerTo(email, mail)
    : await mailClient(mail);
  return sent ? { ok: true } : { ok: false, error: "Couldn't send the email just now. Try again, or use Google." };
}

/** Use up a sign-in link; returns where to go, or null if it's spent or expired. */
export async function redeemLoginLink(t: string): Promise<string | null> {
  if (!t || !dbConfigured()) return null;
  const sql = await db();
  const [row] = await sql<{ email: string; next_path: string | null }[]>`
    update login_links set used_at = now()
    where token_hash = ${hash(t)} and used_at is null and expires_at > now()
    returning email, next_path`;
  if (!row) return null;
  const role = await startSession({ email: row.email });
  return safeNext(row.next_path, homeFor(role));
}
