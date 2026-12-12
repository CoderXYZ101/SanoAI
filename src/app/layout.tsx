import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/inter"; // fallback for the few symbols Geist does not have
import "./globals.css";
import Particles from "@/components/Particles";
import { ToastProvider } from "@/components/ui";
import { AuthProvider } from "@/lib/auth";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  title: { default: "SanoAI — Understand your health. Connect the dots.", template: "%s · SanoAI" },
  description: "SanoAI is a Generative AI healthcare intelligence platform that helps you understand your medical information, reconstruct your history, see what's missing, and talk to clinicians with confidence.",
  applicationName: "SanoAI",
  metadataBase: new URL("https://sanoai-india.web.app"),
  openGraph: {
    type: "website",
    siteName: "SanoAI",
    title: "SanoAI — the health AI that shows its working",
    description: "Every fact linked to the exact line it came from, a check for what your records don't say, and honest uncertainty. In 24 languages. Information, not diagnosis.",
    locale: "en_IN",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "SanoAI: the health AI that shows its working" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"], title: "SanoAI — the health AI that shows its working", description: "Source-linked health information in 24 languages. Information, not diagnosis." },
  robots: { index: false, follow: false },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : undefined,
};

export const viewport: Viewport = { themeColor: "#0a1428", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the inline script below sets html[data-theme] before React loads
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
          <Particles />
        </ToastProvider>
      </body>
    </html>
  );
}
