import Link from "next/link";
import { notFound } from "next/navigation";
import { AtSign, Mail, MessageCircle, Phone } from "lucide-react";
import type { BookingEvent, Invoice } from "@/lib/db";
import { db, dbConfigured, getBooking, paidFor } from "@/lib/db";
import { payUrl, pounds, prettyDate } from "@/lib/mail";
import { DEPOSIT_RATE } from "@/lib/packages";
import { timeSlots } from "@/lib/availability";
import {
  accept,
  cancel,
  complete,
  decline,
  extraInvoice,
  markPaid,
  reschedule,
  resend,
  saveNotes,
  voidInvoice,
} from "../../../actions";
import {
  Card,
  PageTitle,
  Pill,
  btnDanger,
  btnGhost,
  btnPrimary,
  field,
  label,
} from "../../../ui";

export const dynamic = "force-dynamic";

const waLink = (phone: string) => {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("0")) d = `44${d.slice(1)}`;
  return `https://wa.me/${d}`;
};

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  if (!dbConfigured()) notFound();
  const { id } = await params;
  const b = await getBooking(Number(id));
  if (!b) notFound();
  const sql = await db();
  const [invoices, events, paid] = await Promise.all([
    sql<Invoice[]>`select * from invoices where booking_id = ${b.id} order by created_at`,
    sql<BookingEvent[]>`select * from events where booking_id = ${b.id} order by created_at desc`,
    paidFor(b.id),
  ]);
  const total = b.total_pence;
  const owed = total != null ? Math.max(0, total - paid) : null;
  const past = b.shoot_date < new Date().toISOString().slice(0, 10);
  const c = b.client;

  return (
    <>
      <PageTitle
        title={`${c.name} — ${b.package_name}`}
        sub={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Pill status={b.status} />
            <span className="font-mono text-[12px]">{b.ref}</span>
            <span>· {prettyDate(b.shoot_date)}, {b.start_time}</span>
          </span>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {/* ── The next step ── */}
          {b.status === "requested" && (
            <Card title="Next step: accept or decline">
              <form action={accept} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <input type="hidden" name="id" value={b.id} />
                <div>
                  <label className={label} htmlFor="total">Agreed total (£)</label>
                  <input id="total" name="total" required inputMode="decimal" className={field}
                    defaultValue={total != null ? (total / 100).toString() : ""} placeholder="e.g. 320" />
                </div>
                <div>
                  <label className={label} htmlFor="deposit">Deposit now (£) · 0 = none</label>
                  <input id="deposit" name="deposit" inputMode="decimal" className={field}
                    defaultValue={total != null ? Math.round((total * DEPOSIT_RATE) / 100).toString() : ""} />
                </div>
                <button className={btnPrimary}>Accept & send invoice</button>
              </form>
              <p className="mt-2 text-[12.5px] text-ink-muted">
                {c.name.split(" ")[0]} gets an email with a pay link (card, Apple Pay, Google Pay). The booking confirms itself when they pay.
              </p>
              <details className="mt-4 border-t border-ink/10 pt-3">
                <summary className="cursor-pointer text-[13px] text-ink-muted">Decline instead…</summary>
                <form action={decline} className="mt-3 space-y-2">
                  <input type="hidden" name="id" value={b.id} />
                  <textarea name="note" rows={3} className={field}
                    placeholder="Optional message — otherwise a polite 'I can't make this date' is sent." />
                  <button className={btnDanger}>Decline & let them know</button>
                </form>
              </details>
            </Card>
          )}

          {b.status === "awaiting_deposit" && (
            <Card title="Waiting for the deposit">
              <p className="text-[14px] text-ink-dim">
                The deposit invoice is out. Reminders go automatically after 2 days. Once it&apos;s paid the booking confirms itself.
              </p>
            </Card>
          )}

          {b.status === "confirmed" && (
            <Card title={past ? "Next step: wrap up" : "Confirmed"}>
              <p className="mb-3 text-[14px] text-ink-dim">
                {past
                  ? "Shoot's done? Mark it — the balance invoice goes out automatically."
                  : `Locked in. ${owed ? `${pounds(owed)} balance is invoiced after the shoot.` : ""} The client gets a reminder the day before.`}
              </p>
              <form action={complete}>
                <input type="hidden" name="id" value={b.id} />
                <button className={past ? btnPrimary : btnGhost}>
                  Mark as shot{owed ? ` & send ${pounds(owed)} balance` : ""}
                </button>
              </form>
            </Card>
          )}

          {b.status === "completed" && (
            <Card title="Balance due">
              <p className="text-[14px] text-ink-dim">
                {owed ? `${pounds(owed)} outstanding.` : "Nothing outstanding."} Reminders go automatically; it&apos;s marked paid when they pay.
              </p>
            </Card>
          )}

          {/* ── Money ── */}
          <Card title="Money">
            <div className="grid grid-cols-3 gap-3 border-b border-ink/10 pb-4">
              <Money k="Total" v={total != null ? pounds(total) : "—"} />
              <Money k="Paid" v={pounds(paid)} />
              <Money k="Outstanding" v={owed != null ? pounds(owed) : "—"} />
            </div>
            {invoices.length === 0 ? (
              <p className="pt-4 text-[13.5px] text-ink-faint">No invoices yet — accepting the booking creates the first one.</p>
            ) : (
              <ul className="divide-y divide-ink/10">
                {invoices.map(inv => (
                  <li key={inv.id} className="py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[14px] text-ink">{inv.description}</p>
                        <p className="font-mono text-[11.5px] text-ink-faint">
                          {inv.number} · {inv.kind}
                          {inv.due_date && inv.status === "sent" ? ` · due ${inv.due_date}` : ""}
                          {inv.reminder_count ? ` · ${inv.reminder_count} reminder(s)` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[13px] text-ink">{pounds(inv.amount_pence)}</span>
                        <Pill status={inv.status} />
                      </div>
                    </div>
                    {inv.status === "sent" && (
                      <div className="mt-2.5 space-y-2">
                        <input readOnly value={payUrl(inv.token)} className={`${field} font-mono text-[11.5px] text-ink-muted`} aria-label="Pay link" />
                        <div className="flex flex-wrap gap-2">
                          <form action={resend}>
                            <input type="hidden" name="invoice" value={inv.id} />
                            <button className={btnGhost}>Email again</button>
                          </form>
                          <form action={markPaid} className="flex gap-2">
                            <input type="hidden" name="invoice" value={inv.id} />
                            <select name="method" className={`${field} w-auto`} defaultValue="Bank transfer">
                              <option>Bank transfer</option>
                              <option>Cash</option>
                              <option>Card (in person)</option>
                              <option>Other</option>
                            </select>
                            <button className={btnGhost}>Mark paid</button>
                          </form>
                          <form action={voidInvoice}>
                            <input type="hidden" name="invoice" value={inv.id} />
                            <button className={btnDanger}>Void</button>
                          </form>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {!["declined", "cancelled", "requested"].includes(b.status) && (
              <details className="mt-2 border-t border-ink/10 pt-3">
                <summary className="cursor-pointer text-[13px] text-ink-muted">Bill something extra (extra reels, travel, prints)…</summary>
                <form action={extraInvoice} className="mt-3 grid gap-2 sm:grid-cols-[1fr_120px_auto]">
                  <input type="hidden" name="id" value={b.id} />
                  <input name="description" required placeholder="e.g. 2 extra reels" className={field} />
                  <input name="amount" required inputMode="decimal" placeholder="£" className={field} />
                  <button className={btnGhost}>Send invoice</button>
                </form>
              </details>
            )}
          </Card>

          {/* ── Timeline ── */}
          <Card title="Timeline">
            <ol className="space-y-2.5">
              {events.map(e => (
                <li key={e.id} className="flex gap-3 text-[13.5px]">
                  <span className="w-28 shrink-0 font-mono text-[11px] text-ink-faint">
                    {e.created_at.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <span className="text-ink-dim">{e.detail}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        {/* ── Side ── */}
        <div className="space-y-4">
          <Card title="Client" action={<Link href={`/studio/clients/${c.id}`} className="font-mono text-[11px] text-ink-muted hover:text-ink">Profile →</Link>}>
            <p className="text-[15px] text-ink">{c.name}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a className={btnGhost} href={`mailto:${c.email}`}><Mail className="size-3.5" />Email</a>
              {c.phone && <a className={btnGhost} href={waLink(c.phone)} target="_blank" rel="noreferrer"><MessageCircle className="size-3.5" />WhatsApp</a>}
              {c.phone && <a className={btnGhost} href={`tel:${c.phone}`}><Phone className="size-3.5" />Call</a>}
              {c.instagram && (
                <a className={btnGhost} href={`https://instagram.com/${c.instagram.replace(/^@/, "")}`} target="_blank" rel="noreferrer">
                  <AtSign className="size-3.5" />Instagram
                </a>
              )}
            </div>
            <dl className="mt-3 space-y-1 font-mono text-[12px] text-ink-muted">
              <div>{c.email}</div>
              {c.phone && <div>{c.phone}</div>}
              {b.contact_pref && <div>Prefers {b.contact_pref}</div>}
            </dl>
          </Card>

          <Card title="Shoot">
            <dl className="space-y-2 text-[13.5px]">
              <Detail k="Package" v={b.package_name} />
              {b.add_ons.length > 0 && <Detail k="Add-ons" v={b.add_ons.map(a => a.name).join(", ")} />}
              <Detail k="When" v={`${prettyDate(b.shoot_date)}, ${b.start_time}`} />
              <Detail k="Where" v={b.location} />
              <Detail k="Source" v={b.source} />
            </dl>
            {b.message && (
              <p className="mt-3 whitespace-pre-line rounded-md bg-tile p-3 text-[13.5px] text-ink-dim">&ldquo;{b.message}&rdquo;</p>
            )}
            <details className="mt-3 border-t border-ink/10 pt-3">
              <summary className="cursor-pointer text-[13px] text-ink-muted">Change date, time or place…</summary>
              <form action={reschedule} className="mt-3 space-y-2">
                <input type="hidden" name="id" value={b.id} />
                <input type="date" name="date" defaultValue={b.shoot_date} className={field} />
                <select name="time" defaultValue={b.start_time} className={field}>
                  {Array.from(new Set([...timeSlots, b.start_time])).map(t => <option key={t}>{t}</option>)}
                </select>
                <input name="location" defaultValue={b.location} className={field} />
                <button className={btnGhost}>Save</button>
              </form>
            </details>
          </Card>

          <Card title="Private notes">
            <form action={saveNotes} className="space-y-2">
              <input type="hidden" name="id" value={b.id} />
              <textarea name="notes" rows={4} defaultValue={b.notes ?? ""} className={field} placeholder="Shot list, parking, outfits…" />
              <button className={btnGhost}>Save notes</button>
            </form>
          </Card>

          {!["cancelled", "declined", "paid"].includes(b.status) && (
            <details className="px-1">
              <summary className="cursor-pointer text-[12.5px] text-white/50">Cancel this booking…</summary>
              <form action={cancel} className="mt-2 space-y-2">
                <input type="hidden" name="id" value={b.id} />
                <input name="note" placeholder="Reason (private)" className={field} />
                <button className={btnDanger}>Cancel booking & void unpaid invoices</button>
              </form>
            </details>
          )}
        </div>
      </div>
    </>
  );
}

function Money({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-faint">{k}</p>
      <p className="mt-0.5 text-[18px] font-medium text-ink">{v}</p>
    </div>
  );
}

function Detail({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-muted">{k}</dt>
      <dd className="text-right text-ink">{v}</dd>
    </div>
  );
}
