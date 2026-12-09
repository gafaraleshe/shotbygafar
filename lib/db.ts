/*
 * Database — the SHOTBYGAFAR backend's single source of truth.
 *
 * Postgres (Neon or Supabase both work — anything with a DATABASE_URL). The
 * tables create themselves on first use, so there's no migration step: add
 * DATABASE_URL to Vercel, redeploy, done.
 *
 *   clients        everyone who has booked, one row per email
 *   bookings       every booking request and where it's at
 *   invoices       deposit / balance / custom invoices, each with a pay link
 *   payments       money in — Stripe (card, Apple Pay, Google Pay) or manual
 *   events         the timeline on each booking (emails sent, status changes)
 *   blocked_dates  days you're unavailable; hidden from the booking calendar
 *   settings       your weekly hours, notice and booking window
 *   sessions       who is signed in (you as owner, clients to their account)
 *   login_links    one-time email sign-in links (stored hashed)
 *
 * Money is stored in pence.
 */
import "server-only";
import postgres from "postgres";
import { DEFAULT_SCHEDULE, type Schedule, normalizeSchedule } from "@/lib/availability";

export type BookingStatus =
  | "requested"
  | "awaiting_deposit"
  | "confirmed"
  | "completed"
  | "paid"
  | "declined"
  | "cancelled";

export const BOOKING_STATUSES: { id: BookingStatus; label: string }[] = [
  { id: "requested", label: "New request" },
  { id: "awaiting_deposit", label: "Awaiting deposit" },
  { id: "confirmed", label: "Confirmed" },
  { id: "completed", label: "Shot · balance due" },
  { id: "paid", label: "Paid in full" },
  { id: "declined", label: "Declined" },
  { id: "cancelled", label: "Cancelled" },
];

export const statusLabel = (s: string) =>
  BOOKING_STATUSES.find(b => b.id === s)?.label ?? s;

export type InvoiceKind = "deposit" | "balance" | "full" | "custom";
export type InvoiceStatus = "sent" | "paid" | "void";

export type Client = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  instagram: string | null;
  notes: string | null;
  google_sub?: string | null;
  last_login_at?: Date | null;
  created_at: Date;
};

export type Booking = {
  id: number;
  ref: string;
  client_id: number;
  package_id: string;
  package_name: string;
  add_ons: { id: string; name: string; price: number }[];
  shoot_date: string; // YYYY-MM-DD
  start_time: string; // HH:MM
  location: string;
  message: string | null;
  contact_pref: string | null;
  total_pence: number | null;
  status: BookingStatus;
  notes: string | null;
  source: string;
  reminders: string[];
  created_at: Date;
  updated_at: Date;
};

export type Invoice = {
  id: number;
  number: string;
  booking_id: number | null;
  client_id: number;
  kind: InvoiceKind;
  description: string;
  amount_pence: number;
  status: InvoiceStatus;
  token: string;
  due_date: string | null;
  stripe_session_id: string | null;
  paid_at: Date | null;
  reminded_at: Date | null;
  reminder_count: number;
  created_at: Date;
};

export type Payment = {
  id: number;
  invoice_id: number;
  booking_id: number | null;
  amount_pence: number;
  method: string;
  reference: string | null;
  created_at: Date;
};

export type BookingEvent = {
  id: number;
  booking_id: number;
  kind: string;
  detail: string;
  created_at: Date;
};

export function dbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
}

type Sql = ReturnType<typeof postgres>;
const globalForDb = globalThis as unknown as {
  __sbgSql?: Sql;
  __sbgReady?: Promise<void>;
};

function client(): Sql {
  if (!globalForDb.__sbgSql) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    globalForDb.__sbgSql = postgres(url, {
      max: 3,
      prepare: false, // works through Neon/Supabase poolers
      idle_timeout: 20,
      // Dates come back as plain YYYY-MM-DD strings.
      types: {
        date: {
          to: 1082,
          from: [1082],
          serialize: (x: string) => x,
          parse: (x: string) => x,
        },
      },
    });
  }
  return globalForDb.__sbgSql;
}

const SCHEMA = `
create table if not exists clients (
  id serial primary key,
  name text not null,
  email text not null unique,
  phone text,
  instagram text,
  notes text,
  created_at timestamptz not null default now()
);
create table if not exists bookings (
  id serial primary key,
  ref text not null unique,
  client_id integer not null references clients(id),
  package_id text not null,
  package_name text not null,
  add_ons jsonb not null default '[]',
  shoot_date date not null,
  start_time text not null,
  location text not null,
  message text,
  contact_pref text,
  total_pence integer,
  status text not null default 'requested',
  notes text,
  source text not null default 'website',
  reminders text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists bookings_status_idx on bookings(status);
create index if not exists bookings_date_idx on bookings(shoot_date);
create sequence if not exists invoice_number_seq;
create table if not exists invoices (
  id serial primary key,
  number text not null unique,
  booking_id integer references bookings(id),
  client_id integer not null references clients(id),
  kind text not null,
  description text not null,
  amount_pence integer not null,
  status text not null default 'sent',
  token text not null unique,
  due_date date,
  stripe_session_id text,
  paid_at timestamptz,
  reminded_at timestamptz,
  reminder_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists invoices_booking_idx on invoices(booking_id);
create table if not exists payments (
  id serial primary key,
  invoice_id integer not null references invoices(id),
  booking_id integer references bookings(id),
  amount_pence integer not null,
  method text not null,
  reference text unique,
  created_at timestamptz not null default now()
);
create table if not exists events (
  id serial primary key,
  booking_id integer not null references bookings(id),
  kind text not null,
  detail text not null,
  created_at timestamptz not null default now()
);
create index if not exists events_booking_idx on events(booking_id);
create table if not exists blocked_dates (
  day date primary key,
  note text
);
alter table clients add column if not exists google_sub text;
alter table clients add column if not exists last_login_at timestamptz;
create table if not exists sessions (
  token_hash text primary key,
  email text not null,
  role text not null,
  client_id integer references clients(id),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists sessions_expiry_idx on sessions(expires_at);
create table if not exists login_links (
  token_hash text primary key,
  email text not null,
  next_path text,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists login_links_email_idx on login_links(email, created_at);
create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
`;

/** The SQL client, with the schema guaranteed to exist. */
export async function db(): Promise<Sql> {
  const sql = client();
  if (!globalForDb.__sbgReady) {
    globalForDb.__sbgReady = sql.unsafe(SCHEMA).then(
      () => undefined,
      err => {
        globalForDb.__sbgReady = undefined;
        throw err;
      }
    );
  }
  await globalForDb.__sbgReady;
  return sql;
}

// ── Helpers ──

export function newRef(prefix = "SBG"): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i++)
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `${prefix}-${out}`;
}

export function newToken(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}

export async function logEvent(
  bookingId: number,
  kind: string,
  detail: string
): Promise<void> {
  const sql = await db();
  await sql`insert into events (booking_id, kind, detail) values (${bookingId}, ${kind}, ${detail})`;
}

/** Find a client by email, or create one; fills in blanks on repeat bookings. */
export async function upsertClient(input: {
  name: string;
  email: string;
  phone?: string | null;
  instagram?: string | null;
}): Promise<Client> {
  const sql = await db();
  const [row] = await sql<Client[]>`
    insert into clients (name, email, phone, instagram)
    values (${input.name}, ${input.email.toLowerCase()}, ${input.phone || null}, ${input.instagram || null})
    on conflict (email) do update set
      name = excluded.name,
      phone = coalesce(excluded.phone, clients.phone),
      instagram = coalesce(excluded.instagram, clients.instagram)
    returning *`;
  return row;
}

export async function getBooking(id: number) {
  const sql = await db();
  const [booking] = await sql<(Booking & { client: Client })[]>`
    select b.*, row_to_json(c.*) as client
    from bookings b join clients c on c.id = b.client_id
    where b.id = ${id}`;
  return booking ?? null;
}

export async function createInvoice(input: {
  bookingId: number | null;
  clientId: number;
  kind: InvoiceKind;
  description: string;
  amountPence: number;
  dueDate?: string | null;
}): Promise<Invoice> {
  const sql = await db();
  const year = new Date().getFullYear();
  const [{ n }] = await sql<{ n: string }[]>`select nextval('invoice_number_seq') as n`;
  const number = `SBG-${year}-${String(n).padStart(4, "0")}`;
  const [inv] = await sql<Invoice[]>`
    insert into invoices (number, booking_id, client_id, kind, description, amount_pence, token, due_date)
    values (${number}, ${input.bookingId}, ${input.clientId}, ${input.kind}, ${input.description},
            ${input.amountPence}, ${newToken()}, ${input.dueDate ?? null})
    returning *`;
  return inv;
}

/** Sum of payments received against a booking, in pence. */
export async function paidFor(bookingId: number): Promise<number> {
  const sql = await db();
  const [{ total }] = await sql<{ total: string | null }[]>`
    select sum(amount_pence) as total from payments where booking_id = ${bookingId}`;
  return Number(total ?? 0);
}

/** Your weekly hours, notice and booking window (defaults until saved). */
export async function getSchedule(): Promise<Schedule> {
  if (!dbConfigured()) return DEFAULT_SCHEDULE;
  const sql = await db();
  const [row] = await sql<{ value: unknown }[]>`
    select value from settings where key = 'schedule'`;
  return normalizeSchedule(row?.value);
}

export async function saveSchedule(schedule: Schedule): Promise<void> {
  const sql = await db();
  const clean = normalizeSchedule(schedule);
  await sql`
    insert into settings (key, value) values ('schedule', ${sql.json(clean)})
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
}

/** Dates and slots the public booking calendar should hide, plus your hours. */
export async function unavailability(): Promise<{
  days: string[];
  slots: { date: string; time: string }[];
  schedule: Schedule;
}> {
  if (!dbConfigured()) return { days: [], slots: [], schedule: DEFAULT_SCHEDULE };
  const sql = await db();
  const days = await sql<{ day: string }[]>`
    select day from blocked_dates where day >= current_date`;
  const slots = await sql<{ date: string; time: string }[]>`
    select shoot_date as date, start_time as time from bookings
    where shoot_date >= current_date
      and status in ('requested', 'awaiting_deposit', 'confirmed')`;
  return {
    days: days.map(d => d.day),
    slots: [...slots],
    schedule: await getSchedule(),
  };
}
