import type { Metadata } from "next";
import { Suspense } from "react";
import { Sheet, SheetIntro } from "@/components/Sheet";

import { BookingWizard } from "./BookingWizard";

const INSTAGRAM_DM = "https://ig.me/m/shot.by.gafar";

export const metadata: Metadata = {
  title: "Book a shoot — SHOTBYGAFAR",
  description:
    "Book reels, portraits, brand content, events or weddings with SHOTBYGAFAR. Pick a package, a date and a time — confirmed within a day.",
};

export default function Booking() {
  return (
    <Sheet active="/booking">
      <SheetIntro label="Booking" title="Book a shoot">
        <p>
          Pick a package, a date and a start time. Nothing to pay now — I
          confirm within a day, then a deposit locks it in. Rather talk first?{" "}
          <a className="link" href={INSTAGRAM_DM} target="_blank" rel="noreferrer">
            DM me on Instagram
          </a>
          .
        </p>
      </SheetIntro>
      <div className="mt-10">
        <Suspense fallback={null}>
          <BookingWizard />
        </Suspense>
      </div>
    </Sheet>
  );
}
