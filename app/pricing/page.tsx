import type { Metadata } from "next";
import { Check } from "lucide-react";
import { Section, Sheet, SheetIntro } from "@/components/Sheet";
import {
  DEPOSIT_RATE,
  addOns,
  categories,
  gbp,
  packagesIn,
} from "@/lib/packages";

export const metadata: Metadata = {
  title: "Pricing — SHOTBYGAFAR",
  description:
    "Packages and rates: Instagram reels, portraits, brand content, events and weddings. Book online in a minute.",
};

export default function Pricing() {
  return (
    <Sheet active="/pricing">
      <SheetIntro label="Pricing" title="Packages & rates">
        <p>
          Clear starting prices for the shoots people book most. Pick one and
          book a date online — or{" "}
          <a className="link" href="/booking?package=custom">
            ask for a quote
          </a>{" "}
          for anything else.
        </p>
      </SheetIntro>

      <div className="mt-12 space-y-12">
        {categories.map(c => (
          <Section key={c.id} id={c.id} title={c.title}>
            <p className="-mt-2 mb-4 text-[13.5px] text-ink-muted">{c.blurb}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {packagesIn(c.id).map(p => (
                <div
                  key={p.id}
                  className={`relative flex flex-col rounded-lg border bg-tile/60 p-5 ${
                    p.featured ? "border-ink ring-1 ring-ink" : "border-ink/15"
                  }`}
                >
                  {p.featured && (
                    <span className="absolute -top-2 right-4 rounded bg-ink px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.15em] text-paper">
                      Most booked
                    </span>
                  )}
                  <p className="font-mono text-[11px] text-ink-faint">
                    {p.tagline}
                  </p>
                  <h3 className="mt-0.5 text-[17px] font-medium tracking-[-0.01em] text-ink">
                    {p.name}
                  </h3>
                  <p className="mt-2">
                    <span className="text-[26px] font-medium tracking-[-0.02em] text-ink">
                      {p.price != null ? gbp(p.price) : "Quote"}
                    </span>{" "}
                    <span className="font-mono text-[11px] text-ink-faint">
                      {p.unit}
                    </span>
                  </p>
                  <ul className="mt-4 flex-1 space-y-1.5">
                    {p.features.map(f => (
                      <li
                        key={f}
                        className="flex items-start gap-2 text-[13.5px] text-ink-dim"
                      >
                        <Check
                          aria-hidden
                          className="mt-[3px] size-3.5 shrink-0 text-ink"
                        />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <a
                    href={`/booking?package=${p.id}`}
                    className={`mt-5 inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-[14px] font-medium transition-opacity ${
                      p.featured
                        ? "bg-ink text-paper hover:opacity-85"
                        : "border border-ink/15 bg-tile text-ink hover:bg-tile-hover"
                    }`}
                  >
                    Book {p.name}
                  </a>
                </div>
              ))}
            </div>
          </Section>
        ))}

        <Section id="add-ons" title="Add-ons">
          <ul className="divide-y divide-ink/10 border-y border-ink/10">
            {addOns.map(a => (
              <li
                key={a.id}
                className="flex items-baseline justify-between gap-4 py-3"
              >
                <span className="text-[14px] text-ink-dim">{a.name}</span>
                <span className="font-mono text-[12.5px] text-ink">
                  +{gbp(a.price)}
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="good-to-know" title="Good to know">
          <ul className="space-y-2 text-[14px] leading-relaxed text-ink-dim">
            <li>· Nothing to pay when you book — I confirm within a day.</li>
            <li>
              · A {Math.round(DEPOSIT_RATE * 100)}% deposit secures the date;
              the balance is due on delivery.
            </li>
            <li>· Prices are starting points, excl. VAT where applicable.</li>
            <li>· UK-wide travel — the first 30 miles are included.</li>
            <li>
              · Cancellations and usage are covered in the{" "}
              <a href="/terms" className="link">
                terms
              </a>
              .
            </li>
          </ul>
          <a
            href="/booking"
            className="mt-6 inline-flex items-center justify-center rounded-lg bg-ink px-4 py-2.5 text-[14px] font-medium text-paper transition-opacity hover:opacity-85"
          >
            Book a shoot
          </a>
        </Section>
      </div>
    </Sheet>
  );
}
