"use client";

import { useActionState } from "react";
import { Mail } from "lucide-react";
import { requestLink } from "./actions";

export function EmailForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(requestLink, null);
  if (state?.ok)
    return (
      <p className="rounded-lg border border-ink/10 bg-tile px-4 py-3 text-[14px] leading-relaxed text-ink">
        Check your inbox — a sign-in link is on its way. It works once and
        expires in 20 minutes.
      </p>
    );
  return (
    <form action={action} className="space-y-2.5">
      <input type="hidden" name="next" value={next} />
      <label htmlFor="email" className="sr-only">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@example.com"
        className="w-full rounded-lg border border-ink/15 bg-tile px-3.5 py-2.5 text-[14px] text-ink outline-none placeholder:text-ink-faint focus:border-ink/50"
      />
      {state && !state.ok && <p className="text-[13px] text-rose-600">{state.error}</p>}
      <button
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-ink/15 bg-tile px-4 py-2.5 text-[14px] font-medium text-ink transition-colors hover:bg-tile-hover disabled:opacity-60"
      >
        <Mail aria-hidden className="size-4" />
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}
