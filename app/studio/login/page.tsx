import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isSignedIn, studioEnabled } from "@/lib/auth";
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
          <LoginForm />
        ) : (
          <p className="mt-3 text-[14px] leading-relaxed text-ink-muted">
            Studio is off. Add a <code className="font-mono text-ink">STUDIO_PASSWORD</code>{" "}
            environment variable in Vercel and redeploy to turn it on.
          </p>
        )}
      </main>
    </div>
  );
}
