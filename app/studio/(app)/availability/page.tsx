import { db, dbConfigured } from "@/lib/db";
import { blockDates, unblockDate } from "../../actions";
import { Card, Empty, PageTitle, btnGhost, btnPrimary, field, label, shortDate } from "../../ui";

export const dynamic = "force-dynamic";

export default async function Availability() {
  if (!dbConfigured()) return <PageTitle title="Availability" sub="Connect a database first." />;
  const sql = await db();
  const days = await sql<{ day: string; note: string | null }[]>`
    select day, note from blocked_dates where day >= current_date order by day`;
  return (
    <>
      <PageTitle title="Availability" sub="Block days you're away or busy — they disappear from the booking calendar. Booked slots are hidden automatically." />
      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <Card title="Block dates">
          <form action={blockDates} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div><label className={label}>From</label><input type="date" name="from" required className={field} /></div>
              <div><label className={label}>To (optional)</label><input type="date" name="to" className={field} /></div>
            </div>
            <div><label className={label}>Note</label><input name="note" placeholder="Holiday, other job…" className={field} /></div>
            <button className={btnPrimary}>Block</button>
          </form>
        </Card>
        <Card title="Blocked">
          {days.length === 0 ? <Empty>Every day is open.</Empty> : (
            <ul className="divide-y divide-ink/10">
              {days.map(d => (
                <li key={d.day} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-[14px] text-ink">{shortDate(d.day)} <span className="text-ink-faint">{d.note}</span></span>
                  <form action={unblockDate}>
                    <input type="hidden" name="day" value={d.day} />
                    <button className={btnGhost}>Open</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
