/*
 * Stripe Checkout over the plain REST API (no SDK).
 *
 * Checkout picks payment methods from your Stripe dashboard settings, so cards,
 * Apple Pay, Google Pay and Link all appear automatically — turn more on (e.g.
 * Klarna) under Settings → Payment methods.
 *
 *   STRIPE_SECRET_KEY      sk_live_… (or sk_test_… while testing)
 *   STRIPE_WEBHOOK_SECRET  whsec_… from the webhook endpoint
 *                          https://www.shotbygafar.com/api/stripe/webhook
 *                          listening to checkout.session.completed and
 *                          checkout.session.async_payment_succeeded
 */
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export const stripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);

async function stripe<T>(
  path: string,
  params?: Record<string, string | number>
): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe is not configured");
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: params ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${key}`,
      ...(params ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: params
      ? new URLSearchParams(
          Object.entries(params).map(([k, v]) => [k, String(v)])
        ).toString()
      : undefined,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.error?.message || `Stripe error ${res.status}`);
  }
  return json as T;
}

export type CheckoutSession = {
  id: string;
  url: string | null;
  payment_status: "paid" | "unpaid" | "no_payment_required";
  amount_total: number | null;
  payment_intent: string | null;
  metadata: Record<string, string>;
};

export function createCheckout(input: {
  invoiceId: number;
  invoiceNumber: string;
  description: string;
  amountPence: number;
  email: string;
  successUrl: string;
  cancelUrl: string;
}) {
  return stripe<CheckoutSession>("checkout/sessions", {
    mode: "payment",
    customer_email: input.email,
    client_reference_id: String(input.invoiceId),
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    "line_items[0][quantity]": 1,
    "line_items[0][price_data][currency]": "gbp",
    "line_items[0][price_data][unit_amount]": input.amountPence,
    "line_items[0][price_data][product_data][name]": `${input.invoiceNumber} — ${input.description}`,
    "metadata[invoice_id]": input.invoiceId,
    "payment_intent_data[metadata][invoice_id]": input.invoiceId,
    "payment_intent_data[description]": `SHOTBYGAFAR ${input.invoiceNumber}`,
  });
}

export const getCheckout = (id: string) =>
  stripe<CheckoutSession>(`checkout/sessions/${encodeURIComponent(id)}`);

/** Verify a webhook's Stripe-Signature header; returns the parsed event or null. */
export function verifyWebhook(
  raw: string,
  header: string | null
): { type: string; data: { object: CheckoutSession } } | null {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !header) return null;
  const parts = Object.fromEntries(
    header.split(",").map(p => {
      const i = p.indexOf("=");
      return [p.slice(0, i), p.slice(i + 1)];
    })
  );
  const t = parts.t;
  const sigs = header
    .split(",")
    .filter(p => p.startsWith("v1="))
    .map(p => p.slice(3));
  if (!t || sigs.length === 0) return null;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 600) return null;
  const expected = createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
  const ok = sigs.some(s => {
    const a = Buffer.from(s, "hex");
    const b = Buffer.from(expected, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  });
  if (!ok) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
