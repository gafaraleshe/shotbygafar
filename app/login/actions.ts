"use server";

import { redirect } from "next/navigation";
import { type LinkResult, endSession, redeemLoginLink, sendLoginLink } from "@/lib/session";

export async function requestLink(_: LinkResult | null, form: FormData): Promise<LinkResult> {
  return sendLoginLink(String(form.get("email") ?? ""), String(form.get("next") ?? ""));
}

export async function redeemLink(form: FormData) {
  const to = await redeemLoginLink(String(form.get("token") ?? ""));
  redirect(to ?? "/login?error=link-expired");
}

export async function signOutEverywhere() {
  await endSession();
  redirect("/login?signed-out=1");
}
