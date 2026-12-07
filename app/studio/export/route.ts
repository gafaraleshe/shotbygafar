import { isSignedIn } from "@/lib/auth";
import { db, dbConfigured } from "@/lib/db";

// CSV exports for your accountant / tax return.
export const dynamic = "force-dynamic";

const csv = (rows: Record<string, unknown>[]) => {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    const s = v instanceof Date ? v.toISOString() : v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map(r => cols.map(c => cell(r[c])).join(","))].join("\n");
};

export async function GET(request: Request) {
  if (!(await isSignedIn())) return new Response("Unauthorized", { status: 401 });
  if (!dbConfigured()) return new Response("No database", { status: 503 });
  const type = new URL(request.url).searchParams.get("type");
  const sql = await db();
  const rows =
    type === "payments"
      ? await sql`select p.created_at as date, i.number as invoice, c.name as client, c.email,
          round(p.amount_pence / 100.0, 2) as amount_gbp, p.method, p.reference
          from payments p join invoices i on i.id = p.invoice_id join clients c on c.id = i.client_id
          order by p.created_at`
      : type === "clients"
        ? await sql`select name, email, phone, instagram, notes, created_at from clients order by name`
        : await sql`select i.number, i.created_at as issued, i.due_date, c.name as client, c.email,
            i.kind, i.description, round(i.amount_pence / 100.0, 2) as amount_gbp, i.status, i.paid_at
            from invoices i join clients c on c.id = i.client_id order by i.created_at`;
  return new Response(csv([...rows] as Record<string, unknown>[]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="shotbygafar-${type ?? "invoices"}.csv"`,
    },
  });
}
