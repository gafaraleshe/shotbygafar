import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2, Lock } from "lucide-react";
import type { Booking, Client, Invoice } from "@/lib/db";
import { db, dbConfigured } from "@/lib/db";
import { INSTAGRAM_DM, OWNER_EMAIL, pounds, prettyDate } from "@/lib/mail";
import { getCheckout, stripeConfigured } from "@/lib/stripe";
import { recordPayment } from "@/lib/workflow";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Invoice — SHOTBYGAFAR",
  robots: { index: false, follow: false },
};

type Row = Invoice & { client: Client; booking: Booking | null };

async function load(token: string): Promise<Row | null> {
  const sql = await db();
  const [row] = await sql<Row[]>`
    select i.*, row_to_json(c.*) as client, row_to_json(b.*) as booking
    from invoices i join clients c on c.id = i.client_id
    left join bookings b on b.id = i.booking_id
    where i.token = ${token}`;
  return row ?? null;
}

export default async function Pay({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ session_id?: string; error?: string }>;
}) {
  if (!dbConfigured()) notFound();
  const { token } = await params;
  const { session_id, error } = await searchParams;
  let inv = await load(token);
  if (!inv) notFound();

  // Back from Stripe: confirm straight away rather than wait for the webhook.
  if (session_id && inv.status === "sent" && stripeConfigured()) {
    try {
      const s = await getCheckout(session_id);
      if (s.payment_status === "paid" && Number(s.metadata?.invoice_id) === inv.id) {
        await recordPayment({
          invoiceId: inv.id,
          amountPence: s.amount_total ?? inv.amount_pence,
          method: "Stripe",
          reference: s.payment_intent ?? s.id,
        });
        inv = (await load(token))!;
      }
    } catch {}
  }

  const b = inv.booking;
  const paid = inv.status === "paid";
  const bank = process.env.BANK_DETAILS;

  return (
    <div className="min-h-screen px-4 py-10 sm:py-16">
      <main className="mx-auto max-w-md rounded-xl border border-ink/10 bg-paper p-6 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.6)] sm:p-8">
        <p className="font-mono text-[12px] font-semibold tracking-[0.2em] text-ink">
          SHOTBYGAFAR
        </p>
        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.18em] text-ink-faint">
          {inv.kind === "deposit" ? "Deposit" : inv.kind === "balance" ? "Balance" : "Invoice"} · {inv.number}
        </p>
        <h1 className="mt-1 text-[34px] font-medium tracking-[-0.02em] text-ink">
          {pounds(inv.amount_pence)}
        </h1>
        <p className="mt-1 text-[14px] text-ink-muted">
          For {inv.client.name}
          {inv.due_date && !paid ? ` · due ${prettyDate(inv.due_date)}` : ""}
        </p>

        <dl className="mt-6 divide-y divide-ink/10 border-y border-ink/10 text-[13.5px]">
          <Item k="For" v={inv.description} />
          {b && <Item k="Shoot" v={`${prettyDate(b.shoot_date)}, ${b.start_time}`} />}
          {b && <Item k="Where" v={b.location} />}
          {b && <Item k="Booking" v={b.ref} />}
        </dl>

        {paid ? (
          <div className="mt-6 flex items-start gap-3 rounded-lg bg-tile p-4">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            <div>
              <p className="text-[15px] font-medium text-ink">Paid — thank you!</p>
              <p className="mt-0.5 text-[13.5px] text-ink-muted">
                {inv.kind === "deposit"
                  ? "Your date is locked in. A confirmation is on its way to your inbox."
                  : "You're all settled. A receipt is on its way."}
              </p>
            </div>
          </div>
        ) : inv.status === "void" ? (
          <p className="mt-6 rounded-lg bg-tile p-4 text-[14px] text-ink-muted">
            This invoice is no longer active. Message me if you think that&apos;s a mistake.
          </p>
        ) : (
          <>
            {error && (
              <p className="mt-6 rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 text-[13.5px] text-rose-600">
                Online payment isn&apos;t available right now — please try again shortly, or use the details below.
              </p>
            )}
            {stripeConfigured() && (
              <form action={`/api/pay/${token}`} method="post" className="mt-6">
                <button className="flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-3.5 text-[15px] font-medium text-paper transition-opacity hover:opacity-85">
                  <Lock className="size-4" /> Pay {pounds(inv.amount_pence)}
                </button>
                <p className="mt-2.5 text-center font-mono text-[11px] text-ink-faint">
                  Card · Apple Pay · Google Pay — secured by Stripe
                </p>
              </form>
            )}
            {bank && (
              <div className="mt-6 rounded-lg bg-tile p-4">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-ink-faint">
                  {stripeConfigured() ? "Or pay by bank transfer" : "Pay by bank transfer"}
                </p>
                <p className="mt-2 whitespace-pre-line font-mono text-[13px] text-ink">{bank}</p>
                <p className="mt-2 font-mono text-[12px] text-ink-muted">Reference: {inv.number}</p>
              </div>
            )}
          </>
        )}

        <p className="mt-8 text-center text-[13px] text-ink-muted">
          Questions?{" "}
          <a className="link" href={`mailto:${OWNER_EMAIL}`}>
            Email me
          </a>{" "}
          or{" "}
          <a className="link" href={INSTAGRAM_DM} target="_blank" rel="noreferrer">
            DM on Instagram
          </a>
        </p>
      </main>
    </div>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="text-ink-muted">{k}</dt>
      <dd className="text-right text-ink">{v}</dd>
    </div>
  );
}
