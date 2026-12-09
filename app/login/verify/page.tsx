import type { Metadata } from "next";
import { Sheet, SheetIntro } from "@/components/Sheet";
import { redeemLink } from "../actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in — SHOTBYGAFAR",
  robots: { index: false, follow: false },
};

// A button, not an automatic sign-in: email scanners open links before you
// do, and would otherwise use up the one-time token.
export default async function Verify({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;
  return (
    <Sheet active="/login">
      <SheetIntro label="Account" title="Almost there">
        <p>Tap below to finish signing in.</p>
      </SheetIntro>
      <form action={redeemLink} className="mt-10 max-w-sm">
        <input type="hidden" name="token" value={token} />
        <button className="w-full rounded-lg bg-ink px-4 py-2.5 text-[14px] font-medium text-paper transition-opacity hover:opacity-85">
          Sign in
        </button>
      </form>
    </Sheet>
  );
}
