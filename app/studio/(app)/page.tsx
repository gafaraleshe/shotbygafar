import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import type { Booking, Invoice } from "@/lib/db";
import { db, dbConfigured } from "@/lib/db";
import { pounds } from "@/lib/mail";
import { setupChecklist } from "@/lib/setup";
import { Card, Empty, PageTitle, Pill, RowLink, btnPrimary, shortDate } from "../ui";

export const dynamic = "force-dynamic";

type B = Booking & { client_name: string };

export default async function Today() {
  const checklist = setupChecklist();
  const missing = checklist.filter(c => !c.ok);

  if (!dbConfigured()) {
    return (
      <>
        <PageTitle title="Almost there" sub="Connect a database and the studio comes alive." />
        <Setup items={checklist} />
      </>
    );
  }

  const sql = await db();
  const [requests, upcoming, needsWrapUp, overdue, [money], recentPayments] = await Promise.all([
    sql<B[]>`select b.*, c.name as client_name from bookings b join clients c on c.id = b.client_id
      where b.status = 'requested' order by b.shoot_date`,
    sql<B[]>`select b.*, c.name as client_name from bookings b join clients c on c.id = b.client_id
      where b.status in ('confirmed', 'awaiting_deposit') and b.shoot_date >= current_date
      order by b.shoot_date, b.start_time limit 12`,
    sql<B[]>`select b.*, c.name as client_name from bookings b join clients c on c.id = b.client_id
      where b.status = 'confirmed' and b.shoot_date < current_date order by b.shoot_date`,
    sql<(Invoice & { client_name: string })[]>`select i.*, c.name as client_name from invoices i
      join clients c on c.id = i.client_id
      where i.status = 'sent' and i.due_date < current_date order by i.due_date`,
    sql<{ month: string | null; outstanding: string | null; year: string | null }[]>`select
      (select sum(amount_pence) from payments where created_at >= date_trunc('month', now())) as month,
      (select sum(amount_pence) from payments where created_at >= date_trunc('year', now())) as year,
      (select sum(amount_pence) from invoices where status = 'sent') as outstanding`,
    sql<{ amount_pence: number; method: string; created_at: Date; client_name: string; booking_id: number | null }[]>`
      select p.amount_pence, p.method, p.created_at, c.name as client_name, p.booking_id
      from payments p join invoices i on i.id = p.invoice_id join clients c on c.id = i.client_id
      order by p.created_at desc limit 6`,
  ]);

  const stats = [
    { label: "New requests", value: String(requests.length), href: "/studio/bookings?status=requested" },
    { label: "Upcoming shoots", value: String(upcoming.length), href: "/studio/bookings?status=upcoming" },
    { label: "Paid this month", value: pounds(Number(money.month ?? 0)), href: "/studio/invoices" },
    { label: "Outstanding", value: pounds(Number(money.outstanding ?? 0)), href: "/studio/invoices?status=sent" },
  ];

  const todo = requests.length + needsWrapUp.length + overdue.length;

  return (
    <>
      <PageTitle
        title={todo ? `${todo} thing${todo === 1 ? "" : "s"} need you` : "All caught up"}
        sub={`${pounds(Number(money.year ?? 0))} taken this year.`}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(s => (
          <Link key={s.label} href={s.href} className="rounded-xl border border-ink/10 bg-paper p-4 transition-colors hover:bg-tile">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-ink-muted">{s.label}</p>
            <p className="mt-1.5 text-[24px] font-medium tracking-[-0.02em] text-ink">{s.value}</p>
          </Link>
        ))}
      </div>

      {missing.length > 0 && (
        <div className="mt-4">
          <Setup items={checklist} compact />
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Needs you">
          {todo === 0 ? (
            <Empty>Nothing waiting. New requests show up here.</Empty>
          ) : (
            <div className="divide-y divide-ink/10">
              {requests.map(b => (
                <RowLink key={b.id} href={`/studio/bookings/${b.id}`}>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] text-ink">{b.client_name} — {b.package_name}</span>
                    <span className="font-mono text-[11.5px] text-ink-faint">{shortDate(b.shoot_date)} · {b.start_time} · {b.total_pence != null ? pounds(b.total_pence) : "quote"}</span>
                  </span>
                  <span className={btnPrimary}>Review</span>
                </RowLink>
              ))}
              {needsWrapUp.map(b => (
                <RowLink key={b.id} href={`/studio/bookings/${b.id}`}>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] text-ink">{b.client_name} — mark as shot</span>
                    <span className="font-mono text-[11.5px] text-ink-faint">Shot {shortDate(b.shoot_date)} · sends the balance invoice</span>
                  </span>
                  <Pill status="completed" text="Wrap up" />
                </RowLink>
              ))}
              {overdue.map(i => (
                <RowLink key={i.id} href={i.booking_id ? `/studio/bookings/${i.booking_id}` : "/studio/invoices"}>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] text-ink">{i.client_name} — {pounds(i.amount_pence)} overdue</span>
                    <span className="font-mono text-[11.5px] text-ink-faint">{i.number} · due {shortDate(i.due_date!)} · {i.reminder_count} reminder(s) sent</span>
                  </span>
                  <Pill status="requested" text="Overdue" />
                </RowLink>
              ))}
            </div>
          )}
        </Card>

        <Card title="Coming up" action={<Link href="/studio/bookings?status=upcoming" className="font-mono text-[11px] text-ink-muted hover:text-ink">All →</Link>}>
          {upcoming.length === 0 ? (
            <Empty>No shoots booked yet.</Empty>
          ) : (
            <div className="divide-y divide-ink/10">
              {upcoming.map(b => (
                <RowLink key={b.id} href={`/studio/bookings/${b.id}`}>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] text-ink">{shortDate(b.shoot_date)}, {b.start_time} — {b.client_name}</span>
                    <span className="block truncate font-mono text-[11.5px] text-ink-faint">{b.package_name} · {b.location}</span>
                  </span>
                  <Pill status={b.status} />
                </RowLink>
              ))}
            </div>
          )}
        </Card>

        <Card title="Money in" className="lg:col-span-2">
          {recentPayments.length === 0 ? (
            <Empty>Payments appear here the moment a client pays.</Empty>
          ) : (
            <div className="divide-y divide-ink/10">
              {recentPayments.map((p, i) => (
                <RowLink key={i} href={p.booking_id ? `/studio/bookings/${p.booking_id}` : "/studio/invoices"}>
                  <span className="text-[14px] text-ink">{p.client_name}</span>
                  <span className="font-mono text-[12.5px] text-ink-muted">
                    {p.method} · {p.created_at.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} ·{" "}
                    <span className="text-ink">{pounds(p.amount_pence)}</span>
                  </span>
                </RowLink>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

function Setup({ items, compact }: { items: ReturnType<typeof setupChecklist>; compact?: boolean }) {
  return (
    <Card title={compact ? "Finish setting up" : "Setup"}>
      <ul className="space-y-3">
        {items.filter(i => !compact || !i.ok).map(i => (
          <li key={i.key} className="flex gap-3">
            {i.ok ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            ) : (
              <Circle className="mt-0.5 size-4 shrink-0 text-ink-faint" />
            )}
            <div>
              <p className="text-[14px] text-ink">
                {i.label} <code className="ml-1 font-mono text-[11px] text-ink-faint">{i.key}</code>
              </p>
              <p className="text-[13px] text-ink-muted">{i.why}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
