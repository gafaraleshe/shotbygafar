"use client";

/*
 * Terms for SHOTBYGAFAR bookings. Keep in step with the FAQ
 * (components/Faq.tsx), the pricing page and the booking workflow.
 */

import { Section, Sheet, SheetIntro, EMAIL } from "@/components/Sheet";
import { DEPOSIT_RATE } from "@/lib/packages";

const deposit = `${Math.round(DEPOSIT_RATE * 100)}%`;

const sections: { title: string; body: string[] }[] = [
  {
    title: "1. Who I am",
    body: [
      "SHOTBYGAFAR is the photography and videography brand of Gaffy Studios Ltd (“I”, “me”, “us”). These terms cover every shoot booked through this website, by email or by message. By booking, you agree to them.",
    ],
  },
  {
    title: "2. Bookings & deposits",
    body: [
      "Booking requests are free. Once I confirm, a non-refundable " + deposit + " deposit secures your date — the date isn't held until it's paid.",
      "The balance is due on delivery of your edits, unless we agree otherwise in writing.",
    ],
  },
  {
    title: "3. Cancellations & rescheduling",
    body: [
      "More than 48 hours' notice: your deposit is kept as credit toward a rescheduled shoot within 90 days.",
      "Less than 48 hours' notice: the deposit is forfeited.",
      "If I have to cancel for reasons outside my control, I'll offer a new date or a refund.",
    ],
  },
  {
    title: "4. Payments",
    body: [
      "Payments are processed securely by Stripe — cards, Apple Pay and Google Pay. I never see or store your card details.",
      "Prices are in GBP and are starting points, excluding VAT where applicable. If you pay in another currency, your bank sets the exchange rate.",
      "Travel within 30 miles is included; beyond that it's charged per mile, as quoted.",
    ],
  },
  {
    title: "5. Delivery",
    body: [
      "Turnaround is confirmed when you book. Photos are delivered through an online gallery; films and reels by download link.",
      "Please download and back up your files — gallery links don't last forever.",
    ],
  },
  {
    title: "6. Image rights & usage",
    body: [
      "I keep the copyright in all photos and video I produce.",
      "Personal and portrait shoots come with a personal-use licence. Brand shoots include a commercial licence for the uses we agree.",
      "I may use the work in my portfolio and on social media unless you ask me not to in writing before the shoot.",
    ],
  },
  {
    title: "7. Liability",
    body: [
      "If something outside my control (illness, equipment failure, venue restrictions) affects a shoot, I'll do everything I can to put it right, including a reshoot where possible.",
      "My total liability for any claim is limited to the amount you paid for the shoot.",
    ],
  },
  {
    title: "8. Contact",
    body: ["Questions about these terms: " + EMAIL + "."],
  },
];

export default function Terms() {
  return (
    <Sheet active="/terms">
      <SheetIntro label="Terms" title="Terms & conditions">
        <p>
          The short version: book for free, a {deposit} deposit secures your
          date, the balance is due on delivery. The details are below.
        </p>
      </SheetIntro>

      <div className="mt-12 space-y-10">
        {sections.map(s => (
          <Section key={s.title} title={s.title}>
            <ul className="space-y-2 text-[14px] leading-relaxed text-ink-dim">
              {s.body.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </Section>
        ))}
      </div>
    </Sheet>
  );
}
