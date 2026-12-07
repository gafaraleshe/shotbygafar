/*
 * Building blocks for the studio screens.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { statusLabel } from "@/lib/db";

export const btn =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-[13.5px] font-medium transition-opacity disabled:opacity-50";
export const btnPrimary = `${btn} bg-ink text-paper hover:opacity-85`;
export const btnGhost = `${btn} border border-ink/15 bg-tile text-ink hover:bg-tile-hover`;
export const btnDanger = `${btn} border border-rose-500/30 text-rose-600 hover:bg-rose-500/5`;
export const field =
  "w-full rounded-md border border-ink/15 bg-tile px-3 py-2 text-[14px] text-ink outline-none placeholder:text-ink-faint focus:border-ink/50";
export const label =
  "mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted";

const tones: Record<string, string> = {
  requested: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  awaiting_deposit: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  confirmed: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  completed: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  paid: "bg-ink/10 text-ink",
  declined: "bg-ink/5 text-ink-faint",
  cancelled: "bg-ink/5 text-ink-faint",
  sent: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  void: "bg-ink/5 text-ink-faint line-through",
};

export function Pill({ status, text }: { status: string; text?: string }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[10.5px] tracking-[0.02em] ${tones[status] ?? "bg-ink/10 text-ink"}`}
    >
      {text ?? (status === "sent" ? "Unpaid" : status === "paid" && !text ? "Paid" : statusLabel(status))}
    </span>
  );
}

export function Card({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-ink/10 bg-paper p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && (
            <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-muted">
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageTitle({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[24px] font-medium tracking-[-0.02em] text-ink">{title}</h1>
        {sub && <p className="mt-1 text-[14px] text-ink-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-[13.5px] text-ink-faint">{children}</p>;
}

export function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-tile"
    >
      {children}
    </Link>
  );
}

export const shortDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
};
