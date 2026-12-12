import type { Metadata } from "next";
import Link from "next/link";
import PublicShell from "@/components/PublicShell";
import { GUIDES } from "@/lib/guides";

const title = "Guides to Medical Reports and Records | SanoAI";
const description = "Plain-language guides to reading blood test reports, organising medical records and preparing questions for your doctor.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: "/guides" },
  openGraph: { type: "website", siteName: "SanoAI", locale: "en_IN", url: "/guides", title, description, images: ["/og.png"] },
};

export default function GuidesPage() {
  return (
    <PublicShell>
      <h1 className="text-3xl font-semibold">Guides to your reports and records</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-navy-600">Short, plain guides. They are information, not medical advice, and have not yet been medically reviewed.</p>
      <ul className="mt-8 space-y-6">
        {GUIDES.map((g) => (
          <li key={g.slug} lang={g.lang}>
            <h2 className="text-lg font-semibold">
              <Link href={`/guides/${g.slug}`} className="text-sano-700 hover:underline">{g.title}</Link>
            </h2>
            <p className="mt-1 text-[15px] leading-relaxed text-navy-600">{g.description}</p>
          </li>
        ))}
      </ul>
    </PublicShell>
  );
}
