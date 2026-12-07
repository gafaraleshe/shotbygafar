import Link from "next/link";
import type { Invoice } from "@/lib/db";
import { db, dbConfigured } from "@/lib/db";
import { pounds } from "@/lib/mail";
import { Card, Empty, PageTitle, Pill } from "../../ui";

export const dynamic = "force-dynamic";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "sent", label: "Unpaid" },
  { id: "paid", label: "Paid" },
  { id: "void", label: "Void" },
];

export default async function Money({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (!dbConfigured()) return <PageTitle title="Money" sub="Connect a database first." />;
  const { status = "all" } = await searchParams;
  const sql = await db();
  const [rows, months] = await Promise.all([
    sql<(Invoice & { client_name: string })[]>`
      select i.*, c.name as client_name from invoices i join clients c on c.id = i.client_id
      where ${status === "all" ? sql`true` : sql`i.status = ${status}`}
      order by i.created_at desc limit 500`,
    sql<{ month: string; total: string }[]>`
      select to_char(date_trunc('month', created_at), 'Mon YYYY') as month, sum(amount_pence) as total
      from payments where created_at > now() - interval '12 months'
      group by date_trunc('month', created_at) order by date_trunc('month', created_at) desc`,
  ]);
  return (
    <>
      <PageTitle title="Money" sub="Every invoice and payment." action={
        <div className="flex gap-3 font-mono text-[11px]">
          <a href="/studio/export?type=invoices" className="text-white/60 hover:text-white">Invoices CSV ↓</a>
          <a href="/studio/export?type=payments" className="text-white/60 hover:text-white">Payments CSV ↓</a>
        </div>
      } />
      {months.length > 0 && (
        <div className="mb-4 flex gap-3 overflow-x-auto">
          {months.map(m => (
            <div key={m.month} className="min-w-[130px] rounded-xl border border-ink/10 bg-paper p-3.5">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-faint">{m.month}</p>
              <p className="mt-1 text-[18px] font-medium text-ink">{pounds(Number(m.total))}</p>
            </div>
          ))}
        </div>
      )}
      <div className="mb-4 flex gap-1">
        {FILTERS.map(f => (
          <Link key={f.id} href={`/studio/invoices?status=${f.id}`}
            className={`rounded-full px-3 py-1 font-mono text-[11px] ${status === f.id ? "bg-white text-black" : "bg-white/10 text-white/70 hover:text-white"}`}>
            {f.label}
          </Link>
        ))}
      </div>
      <Card>
        {rows.length === 0 ? <Empty>No invoices yet.</Empty> : (
          <div className="-mx-2 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-[13.5px]">
              <thead>
                <tr className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-faint">
                  <th className="px-2 pb-2 font-normal">Invoice</th>
                  <th className="px-2 pb-2 font-normal">Client</th>
                  <th className="px-2 pb-2 font-normal">For</th>
                  <th className="px-2 pb-2 font-normal">Amount</th>
                  <th className="px-2 pb-2 font-normal">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {rows.map(i => (
                  <tr key={i.id}>
                    <td className="px-2 py-2.5 font-mono text-[12px] text-ink-dim">
                      {i.booking_id ? <Link className="hover:underline" href={`/studio/bookings/${i.booking_id}`}>{i.number}</Link> : i.number}
                    </td>
                    <td className="px-2 py-2.5 text-ink">{i.client_name}</td>
                    <td className="px-2 py-2.5 text-ink-dim">{i.description}</td>
                    <td className="px-2 py-2.5 font-mono text-[12.5px] text-ink">{pounds(i.amount_pence)}</td>
                    <td className="px-2 py-2.5"><Pill status={i.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
