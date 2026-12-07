import { dbConfigured } from "@/lib/db";
import { verifyWebhook } from "@/lib/stripe";
import { recordPayment } from "@/lib/workflow";

// Stripe → "payment received". Marks the invoice paid and moves the booking on.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const raw = await request.text();
  const event = verifyWebhook(raw, request.headers.get("stripe-signature"));
  if (!event) return new Response("Bad signature", { status: 400 });
  if (!dbConfigured()) return new Response("No database", { status: 503 });

  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const s = event.data.object;
    const invoiceId = Number(s.metadata?.invoice_id);
    if (s.payment_status === "paid" && invoiceId) {
      await recordPayment({
        invoiceId,
        amountPence: s.amount_total ?? 0,
        method: "Stripe",
        reference: s.payment_intent ?? s.id,
      });
    }
  }
  return Response.json({ received: true });
}
