import Link from "next/link";
import { db, dbConfigured } from "@/lib/db";
import { pounds } from "@/lib/mail";
import { Card, Empty, PageTitle, field } from "../../ui";

export const dynamic = "force-dynamic";

export default async function Clients({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  if (!dbConfigured()) return <PageTitle title="Clients" sub="Connect a database first." />;
  const { q = "" } = await searchParams;
  const sql = await db();
  const like = `%${q.trim()}%`;
  const rows = await sql<{ id: number; name: string; email: string; instagram: string | null; bookings: number; spent: string | null; last: string | null }[]>`
    select c.id, c.name, c.email, c.instagram,
      (select count(*)::int from bookings b where b.client_id = c.id) as bookings,
      (select sum(p.amount_pence) from payments p join invoices i on i.id = p.invoice_id where i.client_id = c.id) as spent,
      (select max(shoot_date) from bookings b where b.client_id = c.id) as last
    from clients c
    where ${q.trim() === ""} or c.name ilike ${like} or c.email ilike ${like} or c.instagram ilike ${like}
    order by last desc nulls last limit 500`;
  return (
    <>
      <PageTitle title="Clients" sub={`${rows.length} people`} action={
        <a href="/studio/export?type=clients" className="font-mono text-[11px] text-white/60 hover:text-white">Export CSV ↓</a>
      } />
      <form className="mb-4 sm:w-72"><input name="q" defaultValue={q} placeholder="Search…" className={field} /></form>
      <Card>
        {rows.length === 0 ? <Empty>Clients appear here when they book.</Empty> : (
          <div className="divide-y divide-ink/10">
            {rows.map(c => (
              <Link key={c.id} href={`/studio/clients/${c.id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-2.5 hover:bg-tile">
                <span className="min-w-0">
                  <span className="block truncate text-[14px] text-ink">{c.name}</span>
                  <span className="block truncate font-mono text-[11.5px] text-ink-faint">{c.email}{c.instagram ? ` · ${c.instagram}` : ""}</span>
                </span>
                <span className="shrink-0 text-right font-mono text-[12px] text-ink-muted">
                  {c.bookings} booking{c.bookings === 1 ? "" : "s"}<br />
                  <span className="text-ink">{pounds(Number(c.spent ?? 0))}</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
