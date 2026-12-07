"use client";

/*
 * The first thing people see on the home page: SHOTBYGAFAR, huge, over a
 * moving light-and-silk backdrop, framed like a camera viewfinder (REC light,
 * running timecode), with the two actions that matter — book, or see prices.
 */

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDown, ArrowRight, CalendarCheck } from "lucide-react";
import { HeroBackdrop } from "@/components/HeroBackdrop";

const NAME = "SHOTBYGAFAR";
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function Timecode() {
  const [frames, setFrames] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const id = window.setInterval(
      () => setFrames(Math.floor(((performance.now() - start) / 1000) * 24)),
      1000 / 24
    );
    return () => window.clearInterval(id);
  }, []);
  const s = Math.floor(frames / 24);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <span className="tabular-nums">
      {pad(Math.floor(s / 3600))}:{pad(Math.floor(s / 60) % 60)}:{pad(s % 60)}:{pad(frames % 24)}
    </span>
  );
}

function Corner({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute size-5 border-white/50 sm:size-7 ${className}`}
    />
  );
}

export function HomeHero() {
  return (
    <section
      aria-label="SHOTBYGAFAR"
      style={{ containerType: "inline-size" }}
      className="relative mx-auto mb-6 flex min-h-[78svh] max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-black text-white shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)] sm:mb-8 sm:min-h-[82vh]"
    >
      <HeroBackdrop className="absolute inset-0 h-full w-full" />

      {/* Viewfinder */}
      <Corner className="left-4 top-4 border-l border-t sm:left-6 sm:top-6" />
      <Corner className="right-4 top-4 border-r border-t sm:right-6 sm:top-6" />
      <Corner className="bottom-4 left-4 border-b border-l sm:bottom-6 sm:left-6" />
      <Corner className="bottom-4 right-4 border-b border-r sm:bottom-6 sm:right-6" />

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { delay: 0.4, duration: 0.8 } }}
        className="relative z-10 flex items-center justify-between px-8 pt-8 font-mono text-[10px] uppercase tracking-[0.2em] text-white/70 sm:px-12 sm:pt-11 sm:text-[11px]"
      >
        <span className="flex items-center gap-2">
          <span className="size-2 animate-pulse rounded-full bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.9)]" />
          Rec
        </span>
        <Timecode />
        <span className="hidden sm:inline">4K · 24fps</span>
      </motion.div>

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-14 text-center sm:px-8">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.2, duration: 0.7, ease: EASE } }}
          className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/70 sm:text-[12px] sm:tracking-[0.3em]"
        >
          Photography · Film · Instagram Reels
        </motion.p>

        <h1
          className="mt-5 font-display font-black leading-[0.85] tracking-[-0.045em] text-white [text-shadow:0_10px_60px_rgba(0,0,0,0.5)]"
          style={{ fontSize: "clamp(2.2rem, 10.8cqw, 9rem)" }}
        >
          <span className="sr-only">{NAME}</span>
          <span aria-hidden className="inline-flex">
            {NAME.split("").map((ch, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, y: "0.5em", filter: "blur(14px)" }}
                animate={{
                  opacity: 1,
                  y: 0,
                  filter: "blur(0px)",
                  transition: { delay: 0.35 + i * 0.055, duration: 0.9, ease: EASE },
                }}
                className={`inline-block bg-gradient-to-b bg-clip-text text-transparent ${
                  i >= 6 ? "from-white to-white/85" : "from-white/95 to-white/55"
                }`}
              >
                {ch}
              </motion.span>
            ))}
          </span>
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 1.1, duration: 0.8, ease: EASE } }}
          className="mt-6 max-w-xl text-[15px] leading-relaxed text-white/75 sm:text-[17px]"
        >
          Reels that stop the scroll, portraits, brand content, events and weddings —
          shot, edited and graded by Gafar. Portsmouth-based, across the UK.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 1.3, duration: 0.8, ease: EASE } }}
          className="mt-8 flex flex-wrap items-center justify-center gap-2.5"
        >
          <a
            href="/booking"
            className="group inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[14.5px] font-medium text-black transition-transform hover:scale-[1.03]"
          >
            <CalendarCheck className="size-4" />
            Book a shoot
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </a>
          <a
            href="/pricing"
            className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/5 px-5 py-3 text-[14.5px] font-medium text-white backdrop-blur transition-colors hover:bg-white/10"
          >
            See packages
          </a>
        </motion.div>

        <motion.a
          href="https://www.instagram.com/shot.by.gafar/"
          target="_blank"
          rel="noreferrer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { delay: 1.6, duration: 0.8 } }}
          className="mt-5 font-mono text-[11.5px] tracking-[0.08em] text-white/55 transition-colors hover:text-white"
        >
          @shot.by.gafar · Reels from £180
        </motion.a>
      </div>

      <motion.a
        href="#work"
        aria-label="Scroll to the work"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { delay: 2, duration: 0.8 } }}
        className="relative z-10 mx-auto mb-8 grid size-10 place-items-center rounded-full border border-white/20 text-white/70 transition-colors hover:text-white sm:mb-10"
      >
        <motion.span
          animate={{ y: [0, 4, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        >
          <ArrowDown className="size-4" />
        </motion.span>
      </motion.a>
    </section>
  );
}
