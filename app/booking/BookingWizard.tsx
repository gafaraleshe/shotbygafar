"use client";

/*
 * Booking — four steps in the sheet: pick a package (and any add-ons), pick
 * a date and start time, your details, then review and send. Posts to
 * /api/booking, which emails the request (and a receipt to the client when a
 * sender is configured) and saves it to the studio backend. If email isn't set
 * up the last screen hands the same summary to email in one tap,
 * so a booking is never lost. ?package=<id> pre-selects a package.
 */

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  UserRound,
} from "lucide-react";
import { InstagramGlyph } from "@/components/BrandIcons";
import { EASE_OUT, EMAIL, INSTAGRAM_DM } from "@/components/Sheet";
import { FieldError, Input, Label, Textarea } from "@/components/FormControls";
import {
  CUSTOM,
  DEPOSIT_RATE,
  addOns,
  categories,
  estimate,
  gbp,
  packageById,
  packagesIn,
  type Package,
} from "@/lib/packages";
import {
  DEFAULT_SCHEDULE,
  type Schedule,
  fromYmd,
  isBookable,
  slotsFor,
  ymd,
} from "@/lib/availability";

type Form = {
  packageId: string;
  addOns: string[];
  date: string;
  time: string;
  location: string;
  name: string;
  email: string;
  phone: string;
  instagram: string;
  contactPref: "WhatsApp" | "Email" | "Call";
  message: string;
};

const EMPTY: Form = {
  packageId: "",
  addOns: [],
  date: "",
  time: "",
  location: "",
  name: "",
  email: "",
  phone: "",
  instagram: "",
  contactPref: "WhatsApp",
  message: "",
};

const STEPS = ["Package", "Date & time", "Your details", "Review"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const prettyDate = (iso: string) =>
  iso
    ? new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

function summary(f: Form, ref?: string) {
  const pkg = packageById(f.packageId);
  const total = estimate(f.packageId, f.addOns);
  const extras = addOns.filter(a => f.addOns.includes(a.id)).map(a => a.name);
  return [
    `Booking request${ref ? ` ${ref}` : ""} — SHOTBYGAFAR`,
    ``,
    `Package: ${pkg?.name ?? "—"}`,
    extras.length ? `Add-ons: ${extras.join(", ")}` : "",
    `When: ${prettyDate(f.date)} at ${f.time}`,
    `Where: ${f.location}`,
    total != null ? `Estimate: from ${gbp(total)}` : "",
    ``,
    `Name: ${f.name}`,
    `Email: ${f.email}`,
    `Phone: ${f.phone}`,
    f.instagram ? `Instagram: ${f.instagram}` : "",
    f.message ? `\n${f.message}` : "",
  ]
    .filter(l => l !== "")
    .join("\n");
}

/** A calendar invite for the requested slot, as a data: URL. */
function icsHref(f: Form, ref: string) {
  const pkg = packageById(f.packageId);
  const [y, m, d] = f.date.split("-").map(Number);
  const [hh, mm] = f.time.split(":").map(Number);
  const start = new Date(y, m - 1, d, hh, mm);
  const end = new Date(start.getTime() + (pkg?.hours ?? 1) * 3600_000);
  const stamp = (t: Date) =>
    t.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SHOTBYGAFAR//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${ref}@shotbygafar.com`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:SHOTBYGAFAR — ${pkg?.name ?? "Shoot"} (requested)`,
    `LOCATION:${f.location.replace(/[,;]/g, " ")}`,
    `DESCRIPTION:Booking request ${ref}. Pending confirmation.`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}

// ── Pieces ──

function Progress({ step }: { step: number }) {
  return (
    <ol className="mb-8 grid grid-cols-4 gap-2">
      {STEPS.map((s, i) => (
        <li key={s}>
          <span
            className={`block h-[3px] rounded-full transition-colors ${
              i <= step ? "bg-ink" : "bg-ink/15"
            }`}
          />
          <span
            className={`mt-2 hidden font-mono text-[10.5px] tracking-[0.02em] sm:block ${
              i === step ? "text-ink" : "text-ink-faint"
            }`}
          >
            {String(i + 1).padStart(2, "0")} {s}
          </span>
        </li>
      ))}
    </ol>
  );
}

function PackageOption({
  pkg,
  selected,
  onSelect,
}: {
  pkg: Package;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`relative flex w-full flex-col rounded-lg border px-4 py-3.5 text-left transition-colors ${
        selected
          ? "border-ink bg-tile ring-1 ring-ink"
          : "border-ink/15 bg-tile/60 hover:border-ink/40"
      }`}
    >
      {pkg.featured && (
        <span className="absolute -top-2 right-3 rounded bg-ink px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.15em] text-paper">
          Most booked
        </span>
      )}
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-[14.5px] font-medium text-ink">{pkg.name}</span>
        <span className="shrink-0 font-mono text-[12.5px] text-ink">
          {pkg.price != null ? gbp(pkg.price) : "Quote"}
        </span>
      </span>
      <span className="mt-0.5 font-mono text-[11px] text-ink-faint">
        {pkg.features.slice(0, 2).join(" · ")}
      </span>
    </button>
  );
}

function Calendar({
  value,
  onChange,
  blocked = [],
  schedule = DEFAULT_SCHEDULE,
}: {
  value: string;
  onChange: (iso: string) => void;
  blocked?: string[];
  schedule?: Schedule;
}) {
  const today = useMemo(() => new Date(), []);
  const [view, setView] = useState(() => {
    const base = value ? new Date(`${value}T12:00:00`) : today;
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const first = new Date(view.getFullYear(), view.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7; // Monday first
  const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from(
      { length: days },
      (_, i) => new Date(view.getFullYear(), view.getMonth(), i + 1)
    ),
  ];
  const canPrev =
    view > new Date(today.getFullYear(), today.getMonth(), 1);

  return (
    <div className="rounded-lg border border-ink/15 bg-tile/60 p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          disabled={!canPrev}
          onClick={() =>
            setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))
          }
          aria-label="Previous month"
          className="grid size-8 place-items-center rounded-md text-ink transition-colors hover:bg-ink/10 disabled:opacity-25"
        >
          <ChevronLeft className="size-4" />
        </button>
        <p className="text-[14px] font-medium text-ink">
          {view.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
        </p>
        <button
          type="button"
          onClick={() =>
            setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))
          }
          aria-label="Next month"
          className="grid size-8 place-items-center rounded-md text-ink transition-colors hover:bg-ink/10"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map(d => (
          <span
            key={d}
            className="pb-1 font-mono text-[10px] uppercase text-ink-faint"
          >
            {d}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const iso = ymd(d);
          const ok = isBookable(d, today, schedule) && !blocked.includes(iso);
          const on = iso === value;
          return (
            <button
              key={iso}
              type="button"
              disabled={!ok}
              onClick={() => onChange(iso)}
              aria-pressed={on}
              aria-label={prettyDate(iso)}
              className={`aspect-square max-h-11 w-full rounded-md sm:aspect-auto sm:h-10 font-mono text-[12.5px] transition-colors ${
                on
                  ? "bg-ink text-paper"
                  : ok
                    ? "text-ink hover:bg-ink/10"
                    : "text-ink-faint/50 line-through decoration-ink-faint/40"
              }`}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const btnPrimary =
  "inline-flex items-center justify-center gap-1.5 rounded-lg bg-ink px-4 py-2.5 text-[14px] font-medium text-paper transition-opacity hover:opacity-85 disabled:opacity-40";
const btnSecondary =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-ink/15 bg-tile px-4 py-2.5 text-[14px] font-medium text-ink transition-colors hover:bg-tile-hover";

// ── Wizard ──

/** A signed-in client's details, to skip retyping them. */
export type Me = { name: string; email: string; phone: string; instagram: string };

export function BookingWizard({ me }: { me?: Me | null }) {
  const params = useSearchParams();
  const preset = packageById(params.get("package") ?? "");

  const [form, setForm] = useState<Form>(() => ({
    ...EMPTY,
    ...(me ?? {}),
    packageId: preset?.id ?? "",
  }));
  const [step, setStep] = useState(preset ? 1 : 0);
  // Live availability: your weekly hours, days you've blocked and slots
  // already booked.
  const [taken, setTaken] = useState<{
    days: string[];
    slots: { date: string; time: string }[];
    schedule: Schedule;
  }>({ days: [], slots: [], schedule: DEFAULT_SCHEDULE });
  useEffect(() => {
    fetch("/api/availability")
      .then(r => (r.ok ? r.json() : null))
      .then(
        d =>
          d &&
          setTaken({
            days: d.days ?? [],
            slots: d.slots ?? [],
            schedule: d.schedule ?? DEFAULT_SCHEDULE,
          })
      )
      .catch(() => {});
  }, []);
  const offered = form.date ? slotsFor(fromYmd(form.date), taken.schedule) : [];
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<
    "idle" | "sending" | "done" | "fallback"
  >("idle");
  const [ref, setRef] = useState("");

  const pkg = packageById(form.packageId);
  const total = estimate(form.packageId, form.addOns);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm(f => ({ ...f, [key]: value }));
    setErrors(e => (e[key] ? { ...e, [key]: "" } : e));
  }

  function check(s: number) {
    const e: Record<string, string> = {};
    if (s === 0 && !form.packageId) e.packageId = "Pick a package to continue.";
    if (s === 1) {
      if (!form.date) e.date = "Pick a date.";
      if (!form.time) e.time = "Pick a start time.";
      if (!form.location.trim()) e.location = "Where's the shoot?";
    }
    if (s === 2) {
      if (!form.name.trim()) e.name = "Your name, please.";
      if (!EMAIL_RE.test(form.email.trim())) e.email = "A valid email, please.";
      if (form.phone.replace(/\D/g, "").length < 7)
        e.phone = "A phone or WhatsApp number, please.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  const next = () => {
    if (check(step)) {
      setStep(s => s + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };
  const back = () => setStep(s => Math.max(0, s - 1));

  async function submit() {
    setStatus("sending");
    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if ((res.status === 422 || res.status === 409) && data.errors) {
        setErrors(data.errors);
        setStatus("idle");
        setStep(data.errors.packageId ? 0 : data.errors.date || data.errors.time || data.errors.location ? 1 : 2);
        return;
      }
      setRef(data.reference ?? "");
      setStatus(res.ok && data.delivered ? "done" : "fallback");
    } catch {
      setStatus("fallback");
    }
  }

  const text = summary(form, ref || undefined);
  const mailHref = `mailto:${EMAIL}?subject=${encodeURIComponent(
    `Booking request — ${pkg?.name ?? "Shoot"} (${form.name})`
  )}&body=${encodeURIComponent(text)}`;

  // ── Finished ──
  if (status === "done" || status === "fallback") {
    const done = status === "done";
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="py-2"
      >
        <span className="grid size-11 place-items-center rounded-full bg-ink text-paper">
          <Check className="size-5" />
        </span>
        <h2 className="mt-5 text-[24px] font-medium tracking-[-0.02em] text-ink">
          {done ? "Request sent" : "Almost there — send it over"}
        </h2>
        <p className="mt-2 max-w-md text-[14.5px] leading-relaxed text-ink-dim">
          {done
            ? `Thanks ${form.name.split(" ")[0]} — I'll confirm ${prettyDate(form.date)} within a day by ${form.contactPref.toLowerCase()}. Check your inbox for a receipt — once I confirm, you'll get a link to pay the ${Math.round(DEPOSIT_RATE * 100)}% deposit by card, Apple Pay or Google Pay.`
            : "Your booking is filled in. Tap below to send it to me by email, and I'll confirm within a day."}
        </p>
        {ref && (
          <p className="mt-4 font-mono text-[12px] text-ink-muted">
            Reference <span className="text-ink">{ref}</span>
          </p>
        )}
        <div className="mt-6 flex flex-wrap gap-2">
          {!done && (
            <>
              <a href={mailHref} className={btnPrimary}>
                Send by email
              </a>
              <a href={INSTAGRAM_DM} target="_blank" rel="noreferrer" className={btnSecondary}>
                <InstagramGlyph size={15} />
                DM on Instagram
              </a>
            </>
          )}
          {ref && form.date && form.time && (
            <a
              href={icsHref(form, ref)}
              download={`shotbygafar-${ref}.ics`}
              className={done ? btnPrimary : btnSecondary}
            >
              <CalendarPlus className="size-4" />
              Add to calendar
            </a>
          )}
          {done && (
            <a href={me ? "/account" : "/login?next=/account"} className={btnSecondary}>
              <UserRound className="size-4" />
              {me ? "Track it in your account" : "Track it — sign in"}
            </a>
          )}
          {done && (
            <a href={INSTAGRAM_DM} target="_blank" rel="noreferrer" className={btnSecondary}>
              <InstagramGlyph size={15} />
              Message me
            </a>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <div>
      <Progress step={step} />

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
        >
          {/* ── 1. Package ── */}
          {step === 0 && (
            <div className="space-y-7">
              {categories.map(c => (
                <div key={c.id}>
                  <p className="text-[15px] font-medium text-ink">{c.title}</p>
                  <p className="mb-3 text-[13px] text-ink-muted">{c.blurb}</p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {packagesIn(c.id).map(p => (
                      <PackageOption
                        key={p.id}
                        pkg={p}
                        selected={form.packageId === p.id}
                        onSelect={() => set("packageId", p.id)}
                      />
                    ))}
                  </div>
                </div>
              ))}
              <PackageOption
                pkg={CUSTOM}
                selected={form.packageId === CUSTOM.id}
                onSelect={() => set("packageId", CUSTOM.id)}
              />
              <FieldError message={errors.packageId} />

              {pkg && pkg.id !== CUSTOM.id && (
                <div>
                  <p className="text-[15px] font-medium text-ink">Add-ons</p>
                  <p className="mb-3 text-[13px] text-ink-muted">
                    Optional — tick any you want.
                  </p>
                  <ul className="divide-y divide-ink/10 border-y border-ink/10">
                    {addOns.map(a => {
                      const on = form.addOns.includes(a.id);
                      return (
                        <li key={a.id}>
                          <label className="flex cursor-pointer items-center justify-between gap-4 py-2.5">
                            <span className="flex items-center gap-3 text-[14px] text-ink-dim">
                              <input
                                type="checkbox"
                                checked={on}
                                onChange={() =>
                                  set(
                                    "addOns",
                                    on
                                      ? form.addOns.filter(x => x !== a.id)
                                      : [...form.addOns, a.id]
                                  )
                                }
                                className="size-4 accent-current"
                              />
                              {a.name}
                            </span>
                            <span className="font-mono text-[12.5px] text-ink">
                              +{gbp(a.price)}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* ── 2. Date & time ── */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <Label htmlFor="date" required>
                  Date
                </Label>
                <Calendar
                  value={form.date}
                  onChange={v => {
                    set("date", v);
                    if (form.time && !slotsFor(fromYmd(v), taken.schedule).includes(form.time))
                      set("time", "");
                  }}
                  blocked={taken.days}
                  schedule={taken.schedule}
                />
                <FieldError message={errors.date} />
              </div>
              <div>
                <Label htmlFor="time" required>
                  Start time{pkg ? ` · about ${pkg.hours} hr${pkg.hours > 1 ? "s" : ""}` : ""}
                </Label>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {!form.date && (
                    <p className="col-span-full text-[13.5px] text-ink-muted">
                      Pick a date to see the start times.
                    </p>
                  )}
                  {offered.map(t => {
                    const gone = taken.slots.some(x => x.date === form.date && x.time === t);
                    return (
                    <button
                      key={t}
                      type="button"
                      disabled={gone}
                      onClick={() => set("time", t)}
                      aria-pressed={form.time === t}
                      title={gone ? "Already booked" : undefined}
                      className={`rounded-md border py-2 font-mono text-[12.5px] transition-colors ${
                        gone
                          ? "border-ink/10 text-ink-faint/60 line-through"
                          : form.time === t
                          ? "border-ink bg-ink text-paper"
                          : "border-ink/15 bg-tile text-ink hover:border-ink/40"
                      }`}
                    >
                      {t}
                    </button>
                    );
                  })}
                </div>
                <FieldError message={errors.time} />
              </div>
              <div>
                <Label htmlFor="location" required>
                  Location
                </Label>
                <Input
                  id="location"
                  value={form.location}
                  invalid={!!errors.location}
                  onChange={e => set("location", e.target.value)}
                  placeholder="City, venue or postcode"
                />
                <FieldError message={errors.location} />
                <p className="mt-1.5 font-mono text-[11px] text-ink-faint">
                  UK-wide — the first 30 miles of travel are included.
                </p>
              </div>
            </div>
          )}

          {/* ── 3. Details ── */}
          {step === 2 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="name" required>
                  Name
                </Label>
                <Input
                  id="name"
                  autoComplete="name"
                  value={form.name}
                  invalid={!!errors.name}
                  onChange={e => set("name", e.target.value)}
                />
                <FieldError message={errors.name} />
              </div>
              <div>
                <Label htmlFor="email" required>
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  invalid={!!errors.email}
                  onChange={e => set("email", e.target.value)}
                />
                <FieldError message={errors.email} />
              </div>
              <div>
                <Label htmlFor="phone" required>
                  Phone / WhatsApp
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  invalid={!!errors.phone}
                  onChange={e => set("phone", e.target.value)}
                />
                <FieldError message={errors.phone} />
              </div>
              <div>
                <Label htmlFor="instagram">Instagram</Label>
                <Input
                  id="instagram"
                  value={form.instagram}
                  onChange={e => set("instagram", e.target.value)}
                  placeholder="@yourhandle"
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="pref">Best way to reach you</Label>
                <div id="pref" className="flex gap-2">
                  {(["WhatsApp", "Email", "Call"] as const).map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => set("contactPref", p)}
                      aria-pressed={form.contactPref === p}
                      className={`rounded-md border px-3.5 py-2 font-mono text-[12px] transition-colors ${
                        form.contactPref === p
                          ? "border-ink bg-ink text-paper"
                          : "border-ink/15 bg-tile text-ink hover:border-ink/40"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="message">The idea</Label>
                <Textarea
                  id="message"
                  rows={4}
                  value={form.message}
                  onChange={e => set("message", e.target.value)}
                  placeholder={
                    pkg?.category === "reels"
                      ? "What's the account about? Any reels you love, products to feature, or hooks you want to try."
                      : "What are we shooting? Timings, references, must-haves."
                  }
                />
              </div>
            </div>
          )}

          {/* ── 4. Review ── */}
          {step === 3 && pkg && (
            <div>
              <dl className="divide-y divide-ink/10 border-y border-ink/10 text-[14px]">
                {[
                  ["Package", pkg.name],
                  [
                    "Add-ons",
                    addOns
                      .filter(a => form.addOns.includes(a.id))
                      .map(a => a.name)
                      .join(", ") || "None",
                  ],
                  ["When", `${prettyDate(form.date)}, ${form.time}`],
                  ["Where", form.location],
                  ["You", `${form.name} · ${form.email} · ${form.phone}`],
                ].map(([k, v], i) => (
                  <div
                    key={k}
                    className="flex items-baseline justify-between gap-4 py-3"
                  >
                    <dt className="w-24 shrink-0 text-ink-muted">{k}</dt>
                    <dd className="min-w-0 flex-1 text-right text-ink">
                      {v}{" "}
                      <button
                        type="button"
                        onClick={() => setStep(i === 0 || i === 1 ? 0 : i <= 3 ? 1 : 2)}
                        className="ml-2 font-mono text-[11px] text-ink-faint underline-offset-2 hover:text-ink hover:underline"
                      >
                        edit
                      </button>
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-5 rounded-lg border border-ink/15 bg-tile/60 p-4">
                {total != null ? (
                  <>
                    <div className="flex items-baseline justify-between">
                      <span className="text-[14px] text-ink-muted">
                        Estimate
                      </span>
                      <span className="text-[22px] font-medium text-ink">
                        {gbp(total)}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11.5px] text-ink-faint">
                      Nothing to pay now. Once I confirm, a{" "}
                      {Math.round(DEPOSIT_RATE * 100)}% deposit (
                      {gbp(total * DEPOSIT_RATE)}) secures the date.
                    </p>
                  </>
                ) : (
                  <p className="text-[14px] text-ink-dim">
                    I&apos;ll send a quote once I&apos;ve read the idea —
                    nothing to pay now.
                  </p>
                )}
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* ── Nav ── */}
      <div className="mt-8 flex items-center justify-between gap-3 border-t border-ink/10 pt-5">
        {step > 0 ? (
          <button type="button" onClick={back} className={btnSecondary}>
            <ArrowLeft className="size-4" />
            Back
          </button>
        ) : (
          <span className="font-mono text-[11px] text-ink-faint">
            Takes about a minute
          </span>
        )}
        {step < 3 ? (
          <button type="button" onClick={next} className={btnPrimary}>
            Continue
            <ArrowRight className="size-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={status === "sending"}
            className={btnPrimary}
          >
            {status === "sending" ? "Sending…" : "Send booking request"}
            <Check className="size-4" />
          </button>
        )}
      </div>

      {pkg && step > 0 && step < 3 && (
        <p className="mt-4 font-mono text-[11.5px] text-ink-faint">
          {pkg.name}
          {total != null ? ` · from ${gbp(total)}` : ""}
          {form.date ? ` · ${prettyDate(form.date)}` : ""}
          {form.time ? `, ${form.time}` : ""}
        </p>
      )}
    </div>
  );
}
