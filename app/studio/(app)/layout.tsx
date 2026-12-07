import type { Metadata } from "next";
import Link from "next/link";
import { requireStudio } from "@/lib/auth";
import { logout } from "../actions";
import { StudioNav } from "./StudioNav";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Studio — SHOTBYGAFAR",
  robots: { index: false, follow: false },
};

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  await requireStudio();
  return (
    <div className="min-h-screen px-3 py-4 sm:px-6 sm:py-6">
      <header className="mx-auto mb-5 flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <Link href="/studio" className="font-mono text-sm font-semibold tracking-[0.2em] text-white">
          SBG <span className="text-white/50">STUDIO</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/studio/bookings/new"
            className="rounded-full bg-white px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-black"
          >
            + Booking
          </Link>
          <form action={logout}>
            <button className="rounded-full px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-white/60 hover:text-white">
              Sign out
            </button>
          </form>
        </div>
        <StudioNav />
      </header>
      <main className="mx-auto max-w-6xl pb-16">{children}</main>
    </div>
  );
}
