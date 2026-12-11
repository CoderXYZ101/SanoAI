import type { Metadata } from "next";
import type { ReactNode } from "react";

// the page itself is a client component, so its metadata lives here; it holds no personal data, so it may be listed
export const metadata: Metadata = {
  title: "For labs & clinics",
  description: "Plain-language explanations for lab reports, patient timelines for clinics, and sponsor codes for employers.",
  robots: { index: true, follow: true },
  alternates: { canonical: "/business" },
};

export default function BusinessLayout({ children }: { children: ReactNode }) {
  return children;
}
