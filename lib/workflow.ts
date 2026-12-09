/*
 * The booking workflow — everything that happens automatically.
 *
 *   Client books           → saved, you get an email, client gets a receipt
 *   You tap Accept         → deposit invoice created + emailed with a pay link
 *   Client pays (Stripe)   → booking confirmed, both of you get a confirmation
 *   You tap Mark as shot   → balance invoice created + emailed
 *   Client pays balance    → marked paid in full, thank-you + review ask sent
 *   Every morning (cron)   → deposit/balance reminders, shoot-tomorrow
 *                            reminders, and a digest of your day
 */
import "server-only";
import {
  type Booking,
  type Client,
  type Invoice,
  createInvoice,
  db,
  getBooking,
  logEvent,
  newRef,
  paidFor,
  upsertClient,
} from "./db";
import {
  INSTAGRAM,
  OWNER_EMAIL,
  SITE_URL,
  INSTAGRAM_DM,
  firstName,
  mailClient,
  mailOwner,
  payUrl,
  pounds,
  prettyDate,
  studioUrl,
} from "./mail";
import { DEPOSIT_RATE } from "./packages";

const DAY = 24 * 60 * 60 * 1000;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (n: number) => isoDay(new Date(Date.now() + n * DAY));

function gcalLink(b: Booking) {
  const [h, m] = b.start_time.split(":").map(Number);
  const d = b.shoot_date.replace(/-/g, "");
  const start = `${d}T${String(h).padStart(2, "0")}${String(m).padStart(2, "0")}00`;
  const end = `${d}T${String(Math.min(h + 2, 23)).padStart(2, "0")}${String(m).padStart(2, "0")}00`;
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: `SHOTBYGAFAR — ${b.package_name}`,
    dates: `${start}/${end}`,
    location: b.location,
    details: `Booking ${b.ref}. Questions: ${INSTAGRAM_DM}`,
    ctz: "Europe/London",
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

function shootLines(b: Booking) {
  return [
    `• Booking   ${b.ref}`,
    `• Package   ${b.package_name}`,
    ...(b.add_ons.length ? [`• Add-ons   ${b.add_ons.map(a => a.name).join(", ")}`] : []),
    `• When      ${prettyDate(b.shoot_date)}, ${b.start_time}`,
    `• Where     ${b.location}`,
  ];
}

// ── 1. A new booking comes in ──

export async function submitBooking(input: {
  name: string;
  email: string;
  phone: string;
  instagram?: string;
  contactPref?: string;
  message?: string;
  packageId: string;
  packageName: string;
  addOns: { id: string; name: string; price: number }[];
  date: string;
  time: string;
  location: string;
  totalPounds: number | null;
  source?: string;
}): Promise<{ booking: Booking; client: Client }> {
  const sql = await db();
  const client = await upsertClient(input);
  const [booking] = await sql<Booking[]>`
    insert into bookings (ref, client_id, package_id, package_name, add_ons, shoot_date,
      start_time, location, message, contact_pref, total_pence, source)
    values (${newRef()}, ${client.id}, ${input.packageId}, ${input.packageName},
      ${sql.json(input.addOns)}, ${input.date}, ${input.time}, ${input.location},
      ${input.message || null}, ${input.contactPref || null},
      ${input.totalPounds != null ? Math.round(input.totalPounds * 100) : null},
      ${input.source ?? "website"})
    returning *`;
  await logEvent(booking.id, "created", `Booking request received via ${booking.source}`);

  const estimate =
    booking.total_pence != null ? pounds(booking.total_pence) : "To quote";

  if (booking.source === "website") {
    await Promise.all([
      mailOwner({
        subject: `New booking ${booking.ref} — ${booking.package_name}, ${booking.shoot_date} (${client.name})`,
        replyTo: client.email,
        body: [
          `New booking request from ${client.name}.`,
          ...shootLines(booking),
          `• Estimate  ${estimate}`,
          `• Email     ${client.email}`,
          `• Phone     ${client.phone ?? "—"}`,
          `• Instagram ${client.instagram ?? "—"}`,
          `• Prefers   ${booking.contact_pref ?? "—"}`,
          booking.message ? `"${booking.message}"` : "",
          `Accept it and the deposit invoice goes out automatically.`,
        ].filter(Boolean),
        button: { label: "Review in Studio", href: studioUrl(`/bookings/${booking.id}`) },
      }),
      mailClient({
        to: client.email,
        subject: `Your booking request ${booking.ref} — SHOTBYGAFAR`,
        body: [
          `Hi ${firstName(client.name)},`,
          `Thanks for booking — your request is in. I'll check the date and confirm within a day.`,
          ...shootLines(booking),
          `• Estimate  ${estimate}`,
          `Once I confirm, you'll get a link to pay a ${Math.round(DEPOSIT_RATE * 100)}% deposit (card, Apple Pay or Google Pay) — that locks the date in.`,
          `You can follow your booking, invoices and payments any time in your account — sign in with Google or this email address, no password needed.`,
          `Questions? Just reply to this email or DM me on Instagram.`,
        ],
        button: { label: "View your booking", href: `${SITE_URL}/account` },
      }),
    ]).then(([owner, cli]) =>
      logEvent(
        booking.id,
        "email",
        `Notification ${owner ? "sent to you" : "not sent (email not set up)"}; receipt ${cli ? "sent to client" : "not sent"}`
      )
    );
  }
  return { booking, client };
}

// ── 2. You accept or decline ──

export async function sendInvoiceEmail(
  inv: Invoice,
  booking: (Booking & { client: Client }) | null,
  client: Client,
  reminder = false
): Promise<boolean> {
  const what =
    inv.kind === "deposit"
      ? "deposit"
      : inv.kind === "balance"
        ? "balance"
        : "invoice";
  const subject = reminder
    ? `Reminder: ${what} ${pounds(inv.amount_pence)} for ${booking?.ref ?? inv.number}`
    : inv.kind === "deposit"
      ? `You're booked in — pay your deposit to lock ${booking ? prettyDate(booking.shoot_date) : "the date"}`
      : `Invoice ${inv.number} — ${pounds(inv.amount_pence)}`;
  const intro =
    inv.kind === "deposit"
      ? reminder
        ? `Just a nudge — the date is held for you, but it's only locked in once the deposit's paid.`
        : `Good news — I'm free and your shoot is accepted. Pay the ${pounds(inv.amount_pence)} deposit below to lock the date in; the rest is due after the shoot.`
      : inv.kind === "balance"
        ? reminder
          ? `A quick reminder that the balance for your shoot is still outstanding.`
          : `Thanks for shooting with me! Here's the balance for your shoot — your edits are on the way.`
        : reminder
          ? `A quick reminder that this invoice is still outstanding.`
          : `Here's your invoice.`;
  const ok = await mailClient({
    to: client.email,
    subject,
    body: [
      `Hi ${firstName(client.name)},`,
      intro,
      ...(booking ? shootLines(booking) : []),
      `• Invoice   ${inv.number}`,
      `• Amount    ${pounds(inv.amount_pence)}`,
      ...(inv.due_date ? [`• Due       ${prettyDate(inv.due_date)}`] : []),
      `Pay securely by card, Apple Pay or Google Pay.`,
    ],
    button: { label: `Pay ${pounds(inv.amount_pence)}`, href: payUrl(inv.token) },
  });
  if (booking)
    await logEvent(
      booking.id,
      "email",
      ok
        ? `${reminder ? "Reminder for" : "Sent"} ${inv.number} (${pounds(inv.amount_pence)}) to ${client.email}`
        : `Couldn't email ${inv.number} — share the pay link manually`
    );
  return ok;
}

export async function acceptBooking(
  id: number,
  totalPence: number,
  depositPence: number
) {
  const sql = await db();
  const b = await getBooking(id);
  if (!b) throw new Error("Booking not found");
  if (!["requested", "declined"].includes(b.status))
    throw new Error("This booking has already been accepted.");

  await sql`update bookings set total_pence = ${totalPence}, updated_at = now() where id = ${id}`;
  await logEvent(id, "accepted", `Accepted at ${pounds(totalPence)}`);

  if (depositPence <= 0) {
    await sql`update bookings set status = 'confirmed', updated_at = now() where id = ${id}`;
    await logEvent(id, "status", "Confirmed (no deposit)");
    await sendConfirmation({ ...b, total_pence: totalPence });
    return null;
  }

  const inv = await createInvoice({
    bookingId: id,
    clientId: b.client_id,
    kind: "deposit",
    description: `Deposit — ${b.package_name}, ${b.shoot_date}`,
    amountPence: depositPence,
    dueDate: addDays(3) < b.shoot_date ? addDays(3) : b.shoot_date,
  });
  await sql`update bookings set status = 'awaiting_deposit', updated_at = now() where id = ${id}`;
  await logEvent(id, "invoice", `Deposit invoice ${inv.number} created (${pounds(depositPence)})`);
  await sendInvoiceEmail(inv, { ...b, total_pence: totalPence }, b.client);
  return inv;
}

export async function declineBooking(id: number, note: string) {
  const sql = await db();
  const b = await getBooking(id);
  if (!b) throw new Error("Booking not found");
  await sql`update bookings set status = 'declined', updated_at = now() where id = ${id}`;
  await logEvent(id, "status", `Declined${note ? `: ${note}` : ""}`);
  const ok = await mailClient({
    to: b.client.email,
    subject: `About your booking request ${b.ref}`,
    body: [
      `Hi ${firstName(b.client.name)},`,
      note ||
        `Thanks so much for thinking of me. Unfortunately I can't take this one on ${prettyDate(b.shoot_date)}.`,
      `If another date works, you can book again any time — or message me and we'll find something.`,
    ],
    button: { label: "Pick another date", href: `${SITE_URL}/booking?package=${b.package_id}` },
  });
  await logEvent(id, "email", ok ? "Decline email sent" : "Decline email not sent");
}

export async function cancelBooking(id: number, note: string) {
  const sql = await db();
  await sql`update bookings set status = 'cancelled', updated_at = now() where id = ${id}`;
  await sql`update invoices set status = 'void' where booking_id = ${id} and status = 'sent'`;
  await logEvent(id, "status", `Cancelled${note ? `: ${note}` : ""}; unpaid invoices voided`);
}

async function sendConfirmation(b: Booking & { client: Client }) {
  const paid = await paidFor(b.id);
  const left = b.total_pence != null ? b.total_pence - paid : null;
  const [cli] = await Promise.all([
    mailClient({
      to: b.client.email,
      subject: `Confirmed — ${prettyDate(b.shoot_date)} with SHOTBYGAFAR`,
      body: [
        `Hi ${firstName(b.client.name)},`,
        `You're locked in! ${paid ? `Deposit of ${pounds(paid)} received — thank you.` : ""}`,
        ...shootLines(b),
        ...(left != null && left > 0 ? [`• Balance   ${pounds(left)}, due after the shoot`] : []),
        `I'll check in the day before. In the meantime, send over any references, outfits or ideas — and follow along on Instagram @shot.by.gafar.`,
        `Your booking and receipts are always in your account: ${SITE_URL}/account`,
      ],
      button: { label: "Add to calendar", href: gcalLink(b) },
    }),
    mailOwner({
      subject: `Confirmed: ${b.ref} — ${b.client.name}, ${b.shoot_date} ${b.start_time}`,
      body: [
        `${b.client.name} is confirmed${paid ? ` (${pounds(paid)} deposit paid)` : ""}.`,
        ...shootLines(b),
      ],
      button: { label: "Add to your calendar", href: gcalLink(b) },
    }),
  ]);
  await logEvent(b.id, "email", cli ? "Confirmation sent to client" : "Confirmation not emailed to client");
}

// ── 3. Money comes in ──

export async function recordPayment(input: {
  invoiceId: number;
  amountPence: number;
  method: string;
  reference: string | null;
}): Promise<boolean> {
  const sql = await db();
  const [inv] = await sql<Invoice[]>`select * from invoices where id = ${input.invoiceId}`;
  if (!inv) return false;
  if (input.reference) {
    const [dupe] = await sql`select 1 from payments where reference = ${input.reference}`;
    if (dupe) return false; // webhook retried
  }
  await sql`insert into payments (invoice_id, booking_id, amount_pence, method, reference)
    values (${inv.id}, ${inv.booking_id}, ${input.amountPence}, ${input.method}, ${input.reference})`;
  await sql`update invoices set status = 'paid', paid_at = now() where id = ${inv.id}`;

  if (!inv.booking_id) {
    const [client] = await sql<Client[]>`select * from clients where id = ${inv.client_id}`;
    await mailOwner({
      subject: `Paid: ${inv.number} — ${pounds(input.amountPence)} from ${client?.name}`,
      body: [`${inv.description}`, `• Method ${input.method}`],
    });
    return true;
  }

  await logEvent(
    inv.booking_id,
    "payment",
    `${pounds(input.amountPence)} received for ${inv.number} (${input.method})`
  );
  const b = await getBooking(inv.booking_id);
  if (!b) return true;

  if (b.status === "awaiting_deposit" || b.status === "requested") {
    await sql`update bookings set status = 'confirmed', updated_at = now() where id = ${b.id}`;
    await logEvent(b.id, "status", "Confirmed — deposit paid");
    await sendConfirmation({ ...b, status: "confirmed" });
    return true;
  }

  const paid = await paidFor(b.id);
  if (b.total_pence != null && paid >= b.total_pence) {
    await sql`update bookings set status = 'paid', updated_at = now() where id = ${b.id}`;
    await logEvent(b.id, "status", "Paid in full");
    await Promise.all([
      mailClient({
        to: b.client.email,
        subject: `Paid in full — thank you!`,
        body: [
          `Hi ${firstName(b.client.name)},`,
          `Payment received — you're all settled (${pounds(paid)} total). It was a pleasure shooting with you.`,
          `If you post the work, tag @shot.by.gafar — and if you've got a minute, a quick comment or review on Instagram really helps me out.`,
          `Need anything else shot? You can rebook any time.`,
        ],
        button: { label: "Follow @shot.by.gafar", href: INSTAGRAM },
      }),
      mailOwner({
        subject: `Paid in full: ${b.ref} — ${b.client.name} (${pounds(paid)})`,
        body: [`${b.package_name}, ${b.shoot_date}. All settled.`],
      }),
    ]);
  } else {
    await mailOwner({
      subject: `Payment: ${pounds(input.amountPence)} from ${b.client.name} (${inv.number})`,
      body: [`${b.package_name}, ${b.shoot_date}.`],
      button: { label: "Open in Studio", href: studioUrl(`/bookings/${b.id}`) },
    });
  }
  return true;
}

// ── 4. After the shoot ──

export async function completeBooking(id: number) {
  const sql = await db();
  const b = await getBooking(id);
  if (!b) throw new Error("Booking not found");
  const paid = await paidFor(id);
  const owed = (b.total_pence ?? 0) - paid;
  if (owed <= 0) {
    await sql`update bookings set status = 'paid', updated_at = now() where id = ${id}`;
    await logEvent(id, "status", "Shot — nothing left to pay");
    return null;
  }
  await sql`update invoices set status = 'void' where booking_id = ${id} and status = 'sent'`;
  const inv = await createInvoice({
    bookingId: id,
    clientId: b.client_id,
    kind: "balance",
    description: `Balance — ${b.package_name}, ${b.shoot_date}`,
    amountPence: owed,
    dueDate: addDays(7),
  });
  await sql`update bookings set status = 'completed', updated_at = now() where id = ${id}`;
  await logEvent(id, "status", `Marked as shot; balance invoice ${inv.number} (${pounds(owed)})`);
  await sendInvoiceEmail(inv, b, b.client);
  return inv;
}

export async function customInvoice(input: {
  bookingId: number;
  description: string;
  amountPence: number;
}) {
  const b = await getBooking(input.bookingId);
  if (!b) throw new Error("Booking not found");
  const inv = await createInvoice({
    bookingId: b.id,
    clientId: b.client_id,
    kind: "custom",
    description: input.description,
    amountPence: input.amountPence,
    dueDate: addDays(7),
  });
  const sql = await db();
  await sql`update bookings set total_pence = coalesce(total_pence, 0) + ${input.amountPence}, updated_at = now() where id = ${b.id}`;
  await logEvent(b.id, "invoice", `Extra invoice ${inv.number}: ${input.description} (${pounds(input.amountPence)})`);
  await sendInvoiceEmail(inv, b, b.client);
  return inv;
}

// ── 5. Every morning ──

export async function runDaily(): Promise<Record<string, number>> {
  const sql = await db();
  const today = isoDay(new Date());
  const tomorrow = addDays(1);
  const counts = { invoiceReminders: 0, shootReminders: 0, digest: 0 };

  // Unpaid invoices: remind 2 days after sending, then every 4 days, max 3.
  const due = await sql<(Invoice & { client: Client })[]>`
    select i.*, row_to_json(c.*) as client from invoices i
    join clients c on c.id = i.client_id
    where i.status = 'sent' and i.reminder_count < 3
      and coalesce(i.reminded_at, i.created_at) < now() - (case when i.reminder_count = 0 then interval '2 days' else interval '4 days' end)`;
  for (const inv of due) {
    const b = inv.booking_id ? await getBooking(inv.booking_id) : null;
    if (b && ["cancelled", "declined"].includes(b.status)) continue;
    const ok = await sendInvoiceEmail(inv, b, inv.client, true);
    if (ok) {
      await sql`update invoices set reminded_at = now(), reminder_count = reminder_count + 1 where id = ${inv.id}`;
      counts.invoiceReminders++;
    }
  }

  // Shoots tomorrow: remind the client once.
  const soon = await sql<(Booking & { client: Client })[]>`
    select b.*, row_to_json(c.*) as client from bookings b join clients c on c.id = b.client_id
    where b.shoot_date = ${tomorrow} and b.status = 'confirmed'
      and not ('day-before' = any(b.reminders))`;
  for (const b of soon) {
    const ok = await mailClient({
      to: b.client.email,
      subject: `See you tomorrow — ${b.start_time}, ${b.location}`,
      body: [
        `Hi ${firstName(b.client.name)},`,
        `Quick reminder that we're shooting tomorrow.`,
        ...shootLines(b),
        `Running late or need to change anything? Reply to this email or DM me on Instagram.`,
      ],
      button: { label: "DM me on Instagram", href: INSTAGRAM_DM },
    });
    if (ok) {
      await sql`update bookings set reminders = array_append(reminders, 'day-before') where id = ${b.id}`;
      await logEvent(b.id, "email", "Day-before reminder sent to client");
      counts.shootReminders++;
    }
  }

  // Your morning digest.
  const requests = await sql<(Booking & { client_name: string })[]>`
    select b.*, c.name as client_name from bookings b join clients c on c.id = b.client_id
    where b.status = 'requested' order by b.created_at`;
  const todays = await sql<(Booking & { client_name: string })[]>`
    select b.*, c.name as client_name from bookings b join clients c on c.id = b.client_id
    where b.shoot_date in (${today}, ${tomorrow}) and b.status = 'confirmed' order by b.shoot_date, b.start_time`;
  const shotNotInvoiced = await sql<(Booking & { client_name: string })[]>`
    select b.*, c.name as client_name from bookings b join clients c on c.id = b.client_id
    where b.shoot_date < ${today} and b.status = 'confirmed'`;
  const [{ outstanding }] = await sql<{ outstanding: string | null }[]>`
    select sum(amount_pence) as outstanding from invoices where status = 'sent'`;

  if (requests.length || todays.length || shotNotInvoiced.length) {
    await mailOwner({
      subject: `Today: ${todays.filter(t => t.shoot_date === today).length} shoot(s), ${requests.length} request(s) waiting`,
      body: [
        `Morning Gafar — here's your day.`,
        ...(todays.length
          ? ["Shoots:", ...todays.map(t => `• ${t.shoot_date === today ? "Today   " : "Tomorrow"} ${t.start_time}  ${t.client_name} — ${t.package_name}, ${t.location}`)]
          : []),
        ...(requests.length
          ? ["Waiting for you to accept:", ...requests.map(r => `• ${r.ref}  ${r.client_name} — ${r.package_name}, ${r.shoot_date}`)]
          : []),
        ...(shotNotInvoiced.length
          ? ["Shot but not marked done (no balance sent yet):", ...shotNotInvoiced.map(r => `• ${r.ref}  ${r.client_name} — ${r.shoot_date}`)]
          : []),
        `Outstanding invoices: ${pounds(Number(outstanding ?? 0))}`,
      ],
      button: { label: "Open Studio", href: studioUrl() },
    });
    counts.digest = 1;
  }
  return counts;
}

export { OWNER_EMAIL };
