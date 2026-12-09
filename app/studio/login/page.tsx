import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isSignedIn, passwordEnabled, studioEnabled } from "@/lib/auth";
import { accountsEnabled, googleConfigured } from "@/lib/session";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Studio sign in — SHOTBYGAFAR",
  robots: { index: false, follow: false },
};

export default async function Login() {
  if (await isSignedIn()) redirect("/studio");
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <main className="w-full max-w-sm rounded-xl border border-ink/10 bg-paper p-7">
        <p className="font-mono text-[12px] font-semibold tracking-[0.2em] text-ink">SBG STUDIO</p>
        <h1 className="mt-5 text-[22px] font-medium tracking-[-0.02em] text-ink">Sign in</h1>
        {studioEnabled() ? (
          <>
            {googleConfigured() && (
              <a
                href="/api/auth/google?next=/studio"
                className="mt-5 flex w-full items-center justify-center rounded-lg bg-ink px-4 py-2.5 text-[14px] font-medium text-paper"
              >
                Continue with Google
              </a>
            )}
            {accountsEnabled() && (
              <a
                href="/login?next=/studio"
                className="mt-2.5 flex w-full items-center justify-center rounded-lg border border-ink/15 bg-tile px-4 py-2.5 text-[14px] font-medium text-ink"
              >
                {googleConfigured() ? "Or email me a link" : "Email me a sign-in link"}
              </a>
            )}
            {passwordEnabled() && <LoginForm />}
          </>
        ) : (
          <p className="mt-3 text-[14px] leading-relaxed text-ink-muted">
            Studio is off. Add <code className="font-mono text-ink">DATABASE_URL</code> plus Google
            sign-in, or a <code className="font-mono text-ink">STUDIO_PASSWORD</code>, in Vercel and
            redeploy to turn it on.
          </p>
        )}
      </main>
    </div>
  );
}
