import { notFound } from "next/navigation";
import type { Booking, Client } from "@/lib/db";
import { db, dbConfigured } from "@/lib/db";
import { pounds } from "@/lib/mail";
import { saveClient } from "../../../actions";
import { Card, PageTitle, Pill, RowLink, btnGhost, field, label, shortDate } from "../../../ui";

export const dynamic = "force-dynamic";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  if (!dbConfigured()) notFound();
  const { id } = await params;
  const sql = await db();
  const [c] = await sql<Client[]>`select * from clients where id = ${Number(id)}`;
  if (!c) notFound();
  const [bookings, [{ spent }]] = await Promise.all([
    sql<Booking[]>`select * from bookings where client_id = ${c.id} order by shoot_date desc`,
    sql<{ spent: string | null }[]>`select sum(p.amount_pence) as spent from payments p join invoices i on i.id = p.invoice_id where i.client_id = ${c.id}`,
  ]);
  return (
    <>
      <PageTitle title={c.name} sub={`${c.email} · client since ${c.created_at.toLocaleDateString("en-GB", { month: "short", year: "numeric" })} · ${pounds(Number(spent ?? 0))} paid · ${c.last_login_at ? `last signed in ${new Date(c.last_login_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : "no account sign-in yet"}`} />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card title="Bookings">
          <div className="divide-y divide-ink/10">
            {bookings.map(b => (
              <RowLink key={b.id} href={`/studio/bookings/${b.id}`}>
                <span>
                  <span className="block text-[14px] text-ink">{b.package_name}</span>
                  <span className="font-mono text-[11.5px] text-ink-faint">{shortDate(b.shoot_date)} · {b.ref}</span>
                </span>
                <Pill status={b.status} />
              </RowLink>
            ))}
          </div>
        </Card>
        <Card title="Details">
          <form action={saveClient} className="space-y-3">
            <input type="hidden" name="id" value={c.id} />
            <div><label className={label}>Name</label><input name="name" defaultValue={c.name} className={field} /></div>
            <div><label className={label}>Phone</label><input name="phone" defaultValue={c.phone ?? ""} className={field} /></div>
            <div><label className={label}>Instagram</label><input name="instagram" defaultValue={c.instagram ?? ""} className={field} /></div>
            <div><label className={label}>Notes</label><textarea name="notes" rows={4} defaultValue={c.notes ?? ""} className={field} /></div>
            <button className={btnGhost}>Save</button>
          </form>
        </Card>
      </div>
    </>
  );
}
