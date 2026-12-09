import {
  parseEnquiry,
  sendEnquiry,
  sendClientConfirmation,
  type FieldSpec,
} from "@/lib/enquiries";
import { fromYmd, isBookable, slotsFor } from "@/lib/availability";
import { dbConfigured, unavailability } from "@/lib/db";
import { submitBooking } from "@/lib/workflow";
import {
  DEPOSIT_RATE,
  addOns,
  categoryOf,
  estimate,
  gbp,
  packageById,
} from "@/lib/packages";

// Booking requests are personal data — never cache the response.
export const dynamic = "force-dynamic";

const FIELDS: FieldSpec[] = [
  { name: "packageId", label: "Package", required: true, maxLength: 60 },
  { name: "date", label: "Date", required: true, maxLength: 10 },
  { name: "time", label: "Start time", required: true, maxLength: 5 },
  { name: "location", label: "Location", required: true, maxLength: 160 },
  { name: "name", label: "Name", required: true, maxLength: 120 },
  { name: "email", label: "Email", required: true, email: true, maxLength: 160 },
  { name: "phone", label: "Phone", required: true, maxLength: 40 },
  { name: "instagram", label: "Instagram", maxLength: 60 },
  { name: "contactPref", label: "Contact preference", maxLength: 20 },
  { name: "message", label: "Details", maxLength: 4000 },
];

function reference() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i++)
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `SBG-${out}`;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const { values, errors } = parseEnquiry(body, FIELDS);
  const pkg = packageById(values.packageId ?? "");
  if (values.packageId && !pkg) errors.packageId = "Please pick a package.";
  if (values.date && !/^\d{4}-\d{2}-\d{2}$/.test(values.date))
    errors.date = "Please pick a date.";
  if (Object.keys(errors).length > 0 || !pkg) {
    return Response.json({ ok: false, errors }, { status: 422 });
  }

  // Add-ons arrive as an array of ids; keep only ones we know.
  const raw = (body as { addOns?: unknown }).addOns;
  const chosen = Array.isArray(raw)
    ? addOns.filter(a => raw.includes(a.id))
    : [];
  const total = estimate(pkg.id, chosen.map(a => a.id));

  // With a database, the booking is saved and the workflow takes over.
  if (dbConfigured()) {
    const taken = await unavailability();
    const day = fromYmd(values.date);
    if (
      !isBookable(day, new Date(), taken.schedule) ||
      !slotsFor(day, taken.schedule).includes(values.time) ||
      taken.days.includes(values.date)
    ) {
      return Response.json(
        { ok: false, errors: { time: "That time isn't available — please pick another date or time." } },
        { status: 409 }
      );
    }
    if (
      taken.slots.some(s => s.date === values.date && s.time === values.time)
    ) {
      return Response.json(
        { ok: false, errors: { time: "Sorry — that slot was just taken. Please pick another." } },
        { status: 409 }
      );
    }
    try {
      const { booking } = await submitBooking({
        name: values.name,
        email: values.email,
        phone: values.phone,
        instagram: values.instagram,
        contactPref: values.contactPref,
        message: values.message,
        packageId: pkg.id,
        packageName: pkg.name,
        addOns: chosen.map(a => ({ id: a.id, name: a.name, price: a.price })),
        date: values.date,
        time: values.time,
        location: values.location,
        totalPounds: total ?? null,
      });
      return Response.json({
        ok: true,
        delivered: true,
        reference: booking.ref,
        estimate: total ?? null,
        booked: true,
      });
    } catch (err) {
      console.error("booking save failed", err);
      // Fall through to email so the request is never lost.
    }
  }

  const ref = reference();
  const when = `${values.date} at ${values.time}`;

  const text = [
    `New booking request ${ref} — SHOTBYGAFAR`,
    ``,
    `Package:   ${pkg.name} (${categoryOf(pkg).title})`,
    `Add-ons:   ${chosen.map(a => a.name).join(", ") || "—"}`,
    `Estimate:  ${total != null ? `${gbp(total)} (deposit ${gbp(total * DEPOSIT_RATE)})` : "To quote"}`,
    `When:      ${when}`,
    `Where:     ${values.location}`,
    ``,
    `Name:      ${values.name}`,
    `Email:     ${values.email}`,
    `Phone:     ${values.phone}`,
    `Instagram: ${values.instagram || "—"}`,
    `Prefers:   ${values.contactPref || "—"}`,
    ``,
    `Details:`,
    values.message || "—",
  ].join("\n");

  const { delivered } = await sendEnquiry({
    subject: `Booking ${ref} — ${pkg.name}, ${when} (${values.name})`,
    text,
    replyTo: values.email,
  });

  // Only once the request has reached you does the client get a receipt.
  if (delivered) {
    await sendClientConfirmation({
      to: values.email,
      subject: `Your SHOTBYGAFAR booking request ${ref}`,
      text: [
        `Hi ${values.name.split(" ")[0]},`,
        ``,
        `Thanks for booking — your request is in. I'll confirm availability within a day.`,
        ``,
        `Reference: ${ref}`,
        `Package:   ${pkg.name}`,
        `When:      ${when}`,
        `Where:     ${values.location}`,
        total != null ? `Estimate:  ${gbp(total)} — a ${Math.round(DEPOSIT_RATE * 100)}% deposit (${gbp(total * DEPOSIT_RATE)}) secures the date.` : `Estimate:  I'll send a quote.`,
        ``,
        `Questions? Reply to this email or DM me on Instagram: https://ig.me/m/shot.by.gafar`,
        ``,
        `— Gafar, SHOTBYGAFAR`,
      ].join("\n"),
    });
  }

  return Response.json({
    ok: true,
    delivered,
    reference: ref,
    estimate: total ?? null,
    booked: false,
  });
}
