"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/studio", label: "Today" },
  { href: "/studio/bookings", label: "Bookings" },
  { href: "/studio/clients", label: "Clients" },
  { href: "/studio/invoices", label: "Money" },
  { href: "/studio/availability", label: "Availability" },
];

export function StudioNav() {
  const path = usePathname();
  return (
    <nav className="-mx-1 flex w-full gap-1 overflow-x-auto">
      {NAV.map(n => {
        const on = n.href === "/studio" ? path === "/studio" : path.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.15em] transition-colors ${
              on ? "bg-white/15 text-white" : "text-white/60 hover:text-white"
            }`}
          >
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
