/* What's connected — shown as a checklist in the studio until it's all green. */
import "server-only";

export function setupChecklist() {
  const has = (k: string) => Boolean(process.env[k]);
  return [
    {
      key: "DATABASE_URL",
      ok: has("DATABASE_URL") || has("POSTGRES_URL"),
      label: "Database",
      why: "Stores bookings, clients, invoices and payments.",
    },
    {
      key: "RESEND_API_KEY",
      ok: has("RESEND_API_KEY"),
      label: "Email (Resend)",
      why: "Sends you new-booking alerts and your morning digest.",
    },
    {
      key: "ENQUIRY_FROM",
      ok: has("ENQUIRY_FROM"),
      label: "Email to clients",
      why: "A sender on your verified domain, e.g. SHOTBYGAFAR <bookings@shotbygafar.com>, so invoices and confirmations reach clients.",
    },
    {
      key: "STRIPE_SECRET_KEY",
      ok: has("STRIPE_SECRET_KEY"),
      label: "Stripe payments",
      why: "Card, Apple Pay and Google Pay on every invoice.",
    },
    {
      key: "STRIPE_WEBHOOK_SECRET",
      ok: has("STRIPE_WEBHOOK_SECRET"),
      label: "Stripe webhook",
      why: "Marks invoices paid and confirms bookings automatically.",
    },
    {
      key: "CRON_SECRET",
      ok: has("CRON_SECRET"),
      label: "Daily automation",
      why: "Payment reminders, day-before reminders and your morning digest.",
    },
  ];
}
