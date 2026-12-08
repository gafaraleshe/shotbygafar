import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms — SHOTBYGAFAR",
  description:
    "Terms for SHOTBYGAFAR photography and videography bookings: deposits, payments, cancellations, delivery and image usage.",
};

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
