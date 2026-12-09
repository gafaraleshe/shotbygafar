import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CalendarPlus, LogOut } from "lucide-react";
import { Section, Sheet, SheetIntro } from "@/components/Sheet";
import { type Booking, type Invoice, db } from "@/lib/db";
import { firstName, pounds, prettyDate } from "@/lib/mail";
import { getSession } from "@/lib/session";
import { signOutEverywhere } from "../login/actions";
import { saveProfile } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your account — SHOTBYGAFAR",
  robots: { index: false, follow: false },
};

// What each booking status means, in the client's words.
const STATUS: Record<string, { label: string; note: string; tone: string }> = {
  requested: { label: "Requested", note: "I'll confirm within a day.", tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  awaiting_deposit: { label: "Deposit due", note: "Pay the deposit below to lock in your date.", tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  confirmed: { label: "Confirmed", note: "You're booked in. See you on the day.", tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  completed: { label: "Shot", note: "Edits are on the way.", tone: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  paid: { label: "All done", note: "Paid in full — thank you!", tone: "bg-ink/10 text-ink" },
  declined: { label: "Not available", note: "I couldn't take this one.", tone: "bg-ink/5 text-ink-faint" },
  cancelled: { label: "Cancelled", note: "", tone: "bg-ink/5 text-ink-faint" },
};

const field =
  "w-full rounded-md border border-ink/15 bg-tile px-3 py-2 text-[14px] text-ink outline-none placeholder:text-ink-faint focus:border-ink/50";
const label = "mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted";

export default async function Account() {
  const session = await getSession();
  if (!session) redirect("/login?next=/account");
  if (session.role === "owner") redirect("/studio");
  const client = session.client!;

  const sql = await db();
  const bookings = await sql<Booking[]>`
    select * from bookings where client_id = ${client.id}
    order by shoot_date desc, created_at desc`;
  const invoices = await sql<Invoice[]>`
    select * from invoices where client_id = ${client.id} and status <> 'void'
    order by created_at desc`;
  const paid = await sql<{ booking_id: number; total: string }[]>`
    select booking_id, sum(amount_pence) as total from payments
    where booking_id in (select id from bookings where client_id = ${client.id})
    group by booking_id`;
  const paidBy = new Map(paid.map(p => [p.booking_id, Number(p.total)]));

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = bookings.filter(
    b => b.shoot_date >= today && !["declined", "cancelled"].includes(b.status)
  );
  const past = bookings.filter(b => !upcoming.includes(b));
  const due = invoices.filter(i => i.status === "sent");

  return (
    <Sheet active="/account">
      <SheetIntro label="Account" title={`Hi, ${firstName(client.name)}`}>
        <p>
          Your shoots, invoices and payments. Signed in as{" "}
          <span className="text-ink">{client.email}</span>.
        </p>
      </SheetIntro>

      <div className="mt-12 space-y-12">
        {due.length > 0 && (
          <Section title="To pay">
            <ul className="divide-y divide-ink/10 border-y border-ink/10">
              {due.map(inv => (
                <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-[14px] text-ink">{inv.description}</p>
                    <p className="font-mono text-[11.5px] text-ink-faint">
                      {inv.number}
                      {inv.due_date ? ` · due ${prettyDate(inv.due_date)}` : ""}
                    </p>
                  </div>
                  <a
                    href={`/pay/${inv.token}`}
                    className="rounded-lg bg-ink px-3.5 py-2 text-[13.5px] font-medium text-paper transition-opacity hover:opacity-85"
                  >
                    Pay {pounds(inv.amount_pence)}
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title="Upcoming">
          {upcoming.length === 0 ? (
            <p className="text-[14px] text-ink-muted">
              Nothing booked yet.{" "}
              <a className="link" href="/booking">
                Book a shoot
              </a>
              .
            </p>
          ) : (
            <BookingList bookings={upcoming} paidBy={paidBy} />
          )}
        </Section>

        {past.length > 0 && (
          <Section title="Past & cancelled">
            <BookingList bookings={past} paidBy={paidBy} />
          </Section>
        )}

        {invoices.some(i => i.status === "paid") && (
          <Section title="Receipts">
            <ul className="divide-y divide-ink/10 border-y border-ink/10">
              {invoices
                .filter(i => i.status === "paid")
                .map(inv => (
                  <li key={inv.id} className="flex items-center justify-between gap-3 py-2.5">
                    <a href={`/pay/${inv.token}`} className="text-[14px] text-ink hover:underline">
                      {inv.description}
                    </a>
                    <span className="font-mono text-[12px] text-ink-muted">
                      {pounds(inv.amount_pence)} paid
                    </span>
                  </li>
                ))}
            </ul>
          </Section>
        )}

        <Section title="Your details">
          <form action={saveProfile} className="grid max-w-md gap-3">
            <div>
              <label htmlFor="name" className={label}>Name</label>
              <input id="name" name="name" required defaultValue={client.name} className={field} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="phone" className={label}>Phone</label>
                <input id="phone" name="phone" defaultValue={client.phone ?? ""} className={field} />
              </div>
              <div>
                <label htmlFor="instagram" className={label}>Instagram</label>
                <input id="instagram" name="instagram" defaultValue={client.instagram ?? ""} placeholder="@handle" className={field} />
              </div>
            </div>
            <div>
              <button className="rounded-lg border border-ink/15 bg-tile px-3.5 py-2 text-[13.5px] font-medium text-ink transition-colors hover:bg-tile-hover">
                Save
              </button>
            </div>
          </form>
        </Section>

        <div className="flex flex-wrap gap-2">
          <a
            href="/booking"
            className="flex items-center gap-1.5 rounded-lg bg-ink px-3.5 py-2 text-[13.5px] font-medium text-paper transition-opacity hover:opacity-85"
          >
            <CalendarPlus aria-hidden className="size-4" />
            Book another shoot
          </a>
          <form action={signOutEverywhere}>
            <button className="flex items-center gap-1.5 rounded-lg border border-ink/15 bg-tile px-3.5 py-2 text-[13.5px] font-medium text-ink transition-colors hover:bg-tile-hover">
              <LogOut aria-hidden className="size-4" />
              Sign out
            </button>
          </form>
        </div>
      </div>
    </Sheet>
  );
}

function BookingList({
  bookings,
  paidBy,
}: {
  bookings: Booking[];
  paidBy: Map<number, number>;
}) {
  return (
    <ul className="divide-y divide-ink/10 border-y border-ink/10">
      {bookings.map(b => {
        const s = STATUS[b.status] ?? { label: b.status, note: "", tone: "bg-ink/10 text-ink" };
        const paid = paidBy.get(b.id) ?? 0;
        return (
          <li key={b.id} className="py-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[14.5px] font-medium text-ink">{b.package_name}</p>
                <p className="text-[13.5px] text-ink-muted">
                  {prettyDate(b.shoot_date)} · {b.start_time} · {b.location}
                </p>
              </div>
              <span className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] ${s.tone}`}>
                {s.label}
              </span>
            </div>
            <p className="mt-1 font-mono text-[11.5px] text-ink-faint">
              {b.ref}
              {b.total_pence != null ? ` · ${pounds(b.total_pence)} total` : ""}
              {paid > 0 ? ` · ${pounds(paid)} paid` : ""}
              {s.note ? ` · ${s.note}` : ""}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
