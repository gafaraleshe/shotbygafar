import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Sheet, SheetIntro } from "@/components/Sheet";
import {
  accountsEnabled,
  emailLoginConfigured,
  getSession,
  googleConfigured,
  homeFor,
  safeNext,
} from "@/lib/session";
import { mailConfigured } from "@/lib/mail";
import { EmailForm } from "./EmailForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in — SHOTBYGAFAR",
  description: "Sign in to see your bookings, invoices and payments.",
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  "google-off": "Google sign-in isn't switched on yet — use your email instead.",
  "google-cancelled": "Google sign-in was cancelled.",
  "google-expired": "That sign-in took too long. Please try again.",
  "google-failed": "Google sign-in didn't work just now. Please try again.",
  "google-unverified": "That Google account's email isn't verified.",
  "link-expired": "That link has expired or was already used. Request a new one below.",
};

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const session = await getSession();
  if (session) redirect(next || homeFor(session.role));

  const google = googleConfigured();
  // The email form shows whenever mail is set up; owners can always use it.
  const email = emailLoginConfigured() || mailConfigured();
  const error = params.error ? ERRORS[params.error] : null;

  return (
    <Sheet active="/login">
      <SheetIntro label="Account" title="Sign in">
        <p>
          See your bookings, invoices and payments in one place. Use Google or
          any email address — no password needed.
        </p>
      </SheetIntro>

      <div className="mt-10 max-w-sm space-y-4">
        {params["signed-out"] && (
          <p className="text-[14px] text-ink-muted">You&apos;re signed out.</p>
        )}
        {error && <p className="text-[14px] text-rose-600">{error}</p>}

        {!accountsEnabled() && !email ? (
          <p className="text-[14px] leading-relaxed text-ink-muted">
            Accounts are being set up — they&apos;ll be live very soon. You can
            still <a className="link" href="/booking">book a shoot</a> in the
            meantime.
          </p>
        ) : (
          <>
            {google && (
              <a
                href={`/api/auth/google${next ? `?next=${encodeURIComponent(next)}` : ""}`}
                className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-ink px-4 py-2.5 text-[14px] font-medium text-paper transition-opacity hover:opacity-85"
              >
                <GoogleMark />
                Continue with Google
              </a>
            )}
            {google && email && (
              <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-faint">
                <span className="h-px flex-1 bg-ink/10" />
                or
                <span className="h-px flex-1 bg-ink/10" />
              </div>
            )}
            {email && <EmailForm next={next} />}
          </>
        )}

        <p className="pt-4 text-[12.5px] text-ink-faint">
          Running the studio?{" "}
          <a className="link" href="/studio/login">
            Studio password
          </a>
        </p>
      </div>
    </Sheet>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-4">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z" />
    </svg>
  );
}
