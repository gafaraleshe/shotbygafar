import { WEEKDAYS, slotsFor, timeSlots, ymd } from "@/lib/availability";
import { db, dbConfigured, getSchedule } from "@/lib/db";
import { blockDates, saveHours, unblockDate } from "../../actions";
import { Card, Empty, PageTitle, btnGhost, btnPrimary, field, label, shortDate } from "../../ui";

export const dynamic = "force-dynamic";

const TH = "pb-2 font-mono text-[10px] font-normal uppercase tracking-[0.18em] text-ink-muted";

// Monday first, as people read a week.
const ORDER = [1, 2, 3, 4, 5, 6, 0];

export default async function Availability() {
  if (!dbConfigured()) return <PageTitle title="Availability" sub="Connect a database first." />;
  const sql = await db();
  const schedule = await getSchedule();
  const days = await sql<{ day: string; note: string | null }[]>`
    select day, note from blocked_dates where day >= current_date order by day`;
  const booked = await sql<{ date: string; time: string; ref: string; name: string; id: number }[]>`
    select b.shoot_date as date, b.start_time as time, b.ref, c.name, b.id
    from bookings b join clients c on c.id = b.client_id
    where b.shoot_date between current_date and current_date + 13
      and b.status in ('requested', 'awaiting_deposit', 'confirmed')
    order by b.shoot_date, b.start_time`;

  // The next two weeks at a glance.
  const today = new Date();
  const fortnight = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const iso = ymd(d);
    const blocked = days.find(x => x.day === iso);
    const onDay = booked.filter(b => b.date === iso);
    const open = blocked ? [] : slotsFor(d, schedule).filter(t => !onDay.some(b => b.time === t));
    return { iso, blocked, onDay, open };
  });

  return (
    <>
      <PageTitle
        title="Availability"
        sub="Set the hours you take shoots, block days off, and see what's booked. The booking calendar only offers what's open here."
      />
      <div className="grid gap-4">
        <Card title="Next two weeks">
          <ul className="divide-y divide-ink/10">
            {fortnight.map(d => (
              <li key={d.iso} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2">
                <span className="w-28 shrink-0 text-[14px] text-ink">{shortDate(d.iso)}</span>
                {d.blocked ? (
                  <span className="text-[13px] text-ink-faint">Blocked{d.blocked.note ? ` — ${d.blocked.note}` : ""}</span>
                ) : (
                  <span className="flex flex-wrap gap-1.5">
                    {d.onDay.map(b => (
                      <a
                        key={b.id}
                        href={`/studio/bookings/${b.id}`}
                        className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-300"
                      >
                        {b.time} {b.name}
                      </a>
                    ))}
                    {d.open.map(t => (
                      <span key={t} className="rounded-full border border-ink/10 px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                        {t} free
                      </span>
                    ))}
                    {d.onDay.length === 0 && d.open.length === 0 && (
                      <span className="text-[13px] text-ink-faint">Not working</span>
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Weekly hours">
          <form action={saveHours} className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left">
                <thead>
                  <tr>
                    <th className={`${TH} text-left`}>Day</th>
                    {timeSlots.map(t => (
                      <th key={t} className={`${TH} text-center`}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ORDER.map(day => (
                    <tr key={day} className="border-t border-ink/10">
                      <td className="py-2 pr-3 text-[14px] text-ink">{WEEKDAYS[day]}</td>
                      {timeSlots.map(t => (
                        <td key={t} className="py-2 text-center">
                          <input
                            type="checkbox"
                            name={`d${day}-${t}`}
                            defaultChecked={schedule.weekly[day].includes(t)}
                            aria-label={`${WEEKDAYS[day]} ${t}`}
                            className="size-4 accent-current"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid max-w-md grid-cols-2 gap-3">
              <div>
                <label className={label} htmlFor="minNoticeDays">Notice (days)</label>
                <input id="minNoticeDays" name="minNoticeDays" type="number" min={0} max={60} defaultValue={schedule.minNoticeDays} className={field} />
              </div>
              <div>
                <label className={label} htmlFor="maxDaysAhead">Book up to (days ahead)</label>
                <input id="maxDaysAhead" name="maxDaysAhead" type="number" min={7} max={730} defaultValue={schedule.maxDaysAhead} className={field} />
              </div>
            </div>
            <p className="text-[13px] text-ink-muted">
              Untick a whole row to take that day off every week. Start times you untick disappear from the booking calendar.
            </p>
            <button className={btnPrimary}>Save hours</button>
          </form>
        </Card>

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
      </div>
    </>
  );
}
