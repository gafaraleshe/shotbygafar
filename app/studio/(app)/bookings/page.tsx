import Link from "next/link";
import type { Booking } from "@/lib/db";
import { BOOKING_STATUSES, db, dbConfigured } from "@/lib/db";
import { pounds } from "@/lib/mail";
import { Card, Empty, PageTitle, Pill, field, shortDate } from "../../ui";

export const dynamic = "force-dynamic";

const FILTERS = [
  { id: "active", label: "Active" },
  { id: "upcoming", label: "Upcoming" },
  ...BOOKING_STATUSES.map(s => ({ id: s.id as string, label: s.label })),
  { id: "all", label: "All" },
];

export default async function Bookings({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  if (!dbConfigured()) return <PageTitle title="Bookings" sub="Connect a database first." />;
  const { status = "active", q = "" } = await searchParams;
  const sql = await db();
  const like = `%${q.trim()}%`;
  const rows = await sql<(Booking & { client_name: string; client_email: string })[]>`
    select b.*, c.name as client_name, c.email as client_email
    from bookings b join clients c on c.id = b.client_id
    where ${
      status === "all"
        ? sql`true`
        : status === "active"
          ? sql`b.status in ('requested','awaiting_deposit','confirmed','completed')`
          : status === "upcoming"
            ? sql`b.status in ('awaiting_deposit','confirmed') and b.shoot_date >= current_date`
            : sql`b.status = ${status}`
    }
    and (${q.trim() === ""} or c.name ilike ${like} or c.email ilike ${like}
         or b.ref ilike ${like} or b.package_name ilike ${like} or b.location ilike ${like})
    order by ${status === "upcoming" || status === "active" ? sql`b.shoot_date asc` : sql`b.shoot_date desc`}
    limit 300`;

  return (
    <>
      <PageTitle title="Bookings" sub={`${rows.length} shown`} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1">
          {FILTERS.map(f => (
            <Link
              key={f.id}
              href={`/studio/bookings?status=${f.id}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={`rounded-full px-3 py-1 font-mono text-[11px] transition-colors ${
                status === f.id ? "bg-white text-black" : "bg-white/10 text-white/70 hover:text-white"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
        <form className="ml-auto w-full sm:w-64">
          <input type="hidden" name="status" value={status} />
          <input name="q" defaultValue={q} placeholder="Search name, ref, place…" className={field} />
        </form>
      </div>
      <Card>
        {rows.length === 0 ? (
          <Empty>No bookings here yet.</Empty>
        ) : (
          <div className="-mx-2 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13.5px]">
              <thead>
                <tr className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-faint">
                  <th className="px-2 pb-2 font-normal">When</th>
                  <th className="px-2 pb-2 font-normal">Client</th>
                  <th className="px-2 pb-2 font-normal">Package</th>
                  <th className="px-2 pb-2 font-normal">Total</th>
                  <th className="px-2 pb-2 font-normal">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {rows.map(b => (
                  <tr key={b.id} className="group">
                    <td className="px-2 py-2.5 font-mono text-[12px] text-ink-dim">
                      <Link href={`/studio/bookings/${b.id}`} className="block">
                        {shortDate(b.shoot_date)} · {b.start_time}
                      </Link>
                    </td>
                    <td className="px-2 py-2.5">
                      <Link href={`/studio/bookings/${b.id}`} className="block text-ink group-hover:underline">
                        {b.client_name}
                      </Link>
                      <span className="font-mono text-[11px] text-ink-faint">{b.ref}</span>
                    </td>
                    <td className="px-2 py-2.5 text-ink-dim">{b.package_name}</td>
                    <td className="px-2 py-2.5 font-mono text-[12.5px] text-ink">
                      {b.total_pence != null ? pounds(b.total_pence) : "—"}
                    </td>
                    <td className="px-2 py-2.5"><Pill status={b.status} /></td>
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
