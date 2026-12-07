"use client";

import { useActionState } from "react";
import { login } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="mt-5 space-y-3">
      <input
        name="password"
        type="password"
        autoFocus
        autoComplete="current-password"
        placeholder="Password"
        className="w-full rounded-md border border-ink/15 bg-tile px-3 py-2.5 text-[14px] text-ink outline-none focus:border-ink/50"
      />
      {state?.error && <p className="text-[13px] text-rose-600">{state.error}</p>}
      <button
        disabled={pending}
        className="w-full rounded-lg bg-ink px-4 py-2.5 text-[14px] font-medium text-paper disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
