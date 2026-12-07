import type { Invoice, Client } from "@/lib/db";
import { db, dbConfigured } from "@/lib/db";
import { SITE_URL } from "@/lib/mail";
import { createCheckout, stripeConfigured } from "@/lib/stripe";

export const dynamic = "force-dynamic";

// The pay page's button posts here; we hand off to Stripe Checkout.
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const back = `${SITE_URL}/pay/${token}`;
  if (!dbConfigured() || !stripeConfigured())
    return Response.redirect(`${back}?error=unavailable`, 303);

  const sql = await db();
  const [inv] = await sql<(Invoice & { client: Client })[]>`
    select i.*, row_to_json(c.*) as client from invoices i
    join clients c on c.id = i.client_id where i.token = ${token}`;
  if (!inv) return new Response("Not found", { status: 404 });
  if (inv.status !== "sent") return Response.redirect(back, 303);

  try {
    const session = await createCheckout({
      invoiceId: inv.id,
      invoiceNumber: inv.number,
      description: inv.description,
      amountPence: inv.amount_pence,
      email: inv.client.email,
      successUrl: `${back}?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: back,
    });
    await sql`update invoices set stripe_session_id = ${session.id} where id = ${inv.id}`;
    return Response.redirect(session.url ?? back, 303);
  } catch (err) {
    console.error("checkout failed", err);
    return Response.redirect(`${back}?error=checkout`, 303);
  }
}
