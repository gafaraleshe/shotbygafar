"use server";

/*
 * Every button in the studio. Each action checks you're signed in first.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  passwordMatches,
  requireStudio,
  signIn,
  signOut,
} from "@/lib/auth";
import { WEEKDAYS, timeSlots } from "@/lib/availability";
import { type Invoice, db, getBooking, logEvent, saveSchedule } from "@/lib/db";
import { addOns, packageById } from "@/lib/packages";
import {
  acceptBooking,
  cancelBooking,
  completeBooking,
  customInvoice,
  declineBooking,
  recordPayment,
  sendInvoiceEmail,
  submitBooking,
} from "@/lib/workflow";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const pence = (f: FormData, k: string) => {
  const n = parseFloat(str(f, k).replace(/[£,\s]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
};
const id = (f: FormData) => Number(str(f, "id"));

function done(bookingId?: number) {
  revalidatePath("/studio", "layout");
  if (bookingId) redirect(`/studio/bookings/${bookingId}`);
}

// ── Sign in / out ──

export async function login(_: unknown, form: FormData) {
  if (!passwordMatches(str(form, "password"))) return { error: "Wrong password." };
  await signIn();
  redirect("/studio");
}

export async function logout() {
  await signOut();
  redirect("/studio/login");
}

// ── Booking lifecycle ──

export async function accept(form: FormData) {
  await requireStudio();
  const total = pence(form, "total");
  const deposit = pence(form, "deposit");
  if (!Number.isFinite(total) || total <= 0) throw new Error("Enter a total.");
  await acceptBooking(id(form), total, Number.isFinite(deposit) ? deposit : 0);
  done(id(form));
}

export async function decline(form: FormData) {
  await requireStudio();
  await declineBooking(id(form), str(form, "note"));
  done(id(form));
}

export async function cancel(form: FormData) {
  await requireStudio();
  await cancelBooking(id(form), str(form, "note"));
  done(id(form));
}

export async function complete(form: FormData) {
  await requireStudio();
  await completeBooking(id(form));
  done(id(form));
}

export async function reschedule(form: FormData) {
  await requireStudio();
  const date = str(form, "date");
  const time = str(form, "time");
  const location = str(form, "location");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Pick a date.");
  const sql = await db();
  await sql`update bookings set shoot_date = ${date}, start_time = ${time},
    location = ${location}, updated_at = now() where id = ${id(form)}`;
  await logEvent(id(form), "status", `Moved to ${date} ${time}, ${location}`);
  done(id(form));
}

export async function saveNotes(form: FormData) {
  await requireStudio();
  const sql = await db();
  await sql`update bookings set notes = ${str(form, "notes") || null}, updated_at = now() where id = ${id(form)}`;
  done(id(form));
}

// ── Invoices ──

async function invoiceById(invoiceId: number) {
  const sql = await db();
  const [inv] = await sql<Invoice[]>`select * from invoices where id = ${invoiceId}`;
  return inv ?? null;
}

export async function markPaid(form: FormData) {
  await requireStudio();
  const inv = await invoiceById(Number(str(form, "invoice")));
  if (!inv || inv.status !== "sent") return;
  await recordPayment({
    invoiceId: inv.id,
    amountPence: inv.amount_pence,
    method: str(form, "method") || "Bank transfer",
    reference: null,
  });
  done(inv.booking_id ?? undefined);
}

export async function resend(form: FormData) {
  await requireStudio();
  const inv = await invoiceById(Number(str(form, "invoice")));
  if (!inv || inv.status !== "sent") return;
  const b = inv.booking_id ? await getBooking(inv.booking_id) : null;
  if (b) await sendInvoiceEmail(inv, b, b.client, true);
  done(inv.booking_id ?? undefined);
}

export async function voidInvoice(form: FormData) {
  await requireStudio();
  const inv = await invoiceById(Number(str(form, "invoice")));
  if (!inv || inv.status !== "sent") return;
  const sql = await db();
  await sql`update invoices set status = 'void' where id = ${inv.id}`;
  if (inv.booking_id) await logEvent(inv.booking_id, "invoice", `Voided ${inv.number}`);
  done(inv.booking_id ?? undefined);
}

export async function extraInvoice(form: FormData) {
  await requireStudio();
  const amount = pence(form, "amount");
  const description = str(form, "description");
  if (!description || !Number.isFinite(amount) || amount <= 0)
    throw new Error("Add a description and amount.");
  await customInvoice({ bookingId: id(form), description, amountPence: amount });
  done(id(form));
}

// ── Manual bookings (Instagram DMs, calls, repeat clients) ──

export async function createBooking(form: FormData) {
  await requireStudio();
  const pkg = packageById(str(form, "packageId"));
  if (!pkg) throw new Error("Pick a package.");
  const chosen = addOns.filter(a => form.getAll("addOns").includes(a.id));
  const total = pence(form, "total");
  const { booking } = await submitBooking({
    name: str(form, "name"),
    email: str(form, "email"),
    phone: str(form, "phone"),
    instagram: str(form, "instagram"),
    message: str(form, "message"),
    packageId: pkg.id,
    packageName: pkg.name,
    addOns: chosen.map(a => ({ id: a.id, name: a.name, price: a.price })),
    date: str(form, "date"),
    time: str(form, "time"),
    location: str(form, "location"),
    totalPounds: Number.isFinite(total) ? total / 100 : null,
    source: "studio",
  });
  done(booking.id);
}

// ── Clients ──

export async function saveClient(form: FormData) {
  await requireStudio();
  const sql = await db();
  await sql`update clients set
    name = ${str(form, "name")}, phone = ${str(form, "phone") || null},
    instagram = ${str(form, "instagram") || null}, notes = ${str(form, "notes") || null}
    where id = ${id(form)}`;
  revalidatePath("/studio", "layout");
  redirect(`/studio/clients/${id(form)}`);
}

// ── Availability ──

export async function blockDates(form: FormData) {
  await requireStudio();
  const from = str(form, "from");
  const to = str(form, "to") || from;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) throw new Error("Pick a date.");
  const sql = await db();
  await sql`insert into blocked_dates (day, note)
    select d::date, ${str(form, "note") || null}
    from generate_series(${from}::date, ${to}::date, interval '1 day') d
    on conflict (day) do update set note = excluded.note`;
  revalidatePath("/studio", "layout");
}

export async function unblockDate(form: FormData) {
  await requireStudio();
  const sql = await db();
  await sql`delete from blocked_dates where day = ${str(form, "day")}`;
  revalidatePath("/studio", "layout");
}

// ── Weekly hours ──

export async function saveHours(form: FormData) {
  await requireStudio();
  const weekly = WEEKDAYS.map((_, day) =>
    timeSlots.filter(t => form.get(`d${day}-${t}`) === "on")
  );
  await saveSchedule({
    weekly,
    minNoticeDays: Number(str(form, "minNoticeDays")),
    maxDaysAhead: Number(str(form, "maxDaysAhead")),
  });
  revalidatePath("/studio", "layout");
}
