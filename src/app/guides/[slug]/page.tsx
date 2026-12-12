import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PublicShell from "@/components/PublicShell";
import { GUIDE_BY_SLUG, GUIDES } from "@/lib/guides";

const SITE = "https://sanoai-india.web.app";

// static export: every guide becomes its own HTML file at build time
export const dynamicParams = false;
export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = GUIDE_BY_SLUG[(await params).slug];
  if (!g) return {};
  const url = `/guides/${g.slug}`;
  return {
    title: { absolute: g.metaTitle },
    description: g.description,
    robots: { index: true, follow: true },
    alternates: { canonical: url },
    openGraph: { type: "article", siteName: "SanoAI", locale: "en_IN", url, title: g.metaTitle, description: g.description, modifiedTime: g.updated, images: ["/og.png"] },
  };
}

export default async function GuidePage({ params }: Props) {
  const g = GUIDE_BY_SLUG[(await params).slug];
  if (!g) notFound();
  const url = `${SITE}/guides/${g.slug}`;
  const schema = [
    { "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.description, inLanguage: g.lang, dateModified: g.updated, mainEntityOfPage: url, image: `${SITE}/og.png`, author: { "@type": "Organization", name: "Team SanoAI", url: SITE }, publisher: { "@type": "Organization", name: "SanoAI", url: SITE }, citation: g.sources.map((s) => s.url) },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "SanoAI", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE}/guides` },
        { "@type": "ListItem", position: 3, name: g.title, item: url },
      ],
    },
  ];
  return (
    <PublicShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="text-[13px] text-navy-400">
        <Link href="/" className="hover:underline">Home</Link> / <Link href="/guides" className="hover:underline">Guides</Link>
      </nav>
      <article lang={g.lang}>
        <h1 className="mt-3 text-3xl font-semibold">{g.title}</h1>
        <p className="mt-2 text-[13px] text-navy-400">
          By Team SanoAI · Updated <time dateTime={g.updated}>{new Date(g.updated).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</time> · Not yet medically reviewed
        </p>
        <p className="mt-4 text-[16px] leading-relaxed text-navy-700">{g.intro}</p>
        {g.sections.map((s) => (
          <section key={s.h} className="mt-8">
            <h2 className="text-lg font-semibold">{s.h}</h2>
            {s.p && <p className="mt-2 text-[15px] leading-relaxed text-navy-600">{s.p}</p>}
            {s.items && (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-navy-600">
                {s.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </article>

      <aside className="mt-10 rounded-2xl border border-sano-200 bg-white p-6">
        <p className="text-[15px] font-semibold">See it on a sample report</p>
        <p className="mt-1 text-[14px] leading-relaxed text-navy-600">SanoAI shows the exact line each value came from. The demo uses a fictional patient and needs no sign-in.</p>
        <Link href="/login?demo=1" rel="nofollow" className="mt-4 inline-flex h-10 items-center rounded-xl bg-navy-900 px-4 text-sm font-medium text-white">Open the demo</Link>
      </aside>

      <section className="mt-10">
        <h2 className="text-[15px] font-semibold">Sources</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13.5px] text-navy-600">
          {g.sources.map((s) => (
            <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">{s.label}</a></li>
          ))}
        </ol>
      </section>

      <section className="mt-8">
        <h2 className="text-[15px] font-semibold">Read next</h2>
        <ul className="mt-2 space-y-1 text-[14px]">
          {g.related.map((slug) => {
            const r = GUIDE_BY_SLUG[slug];
            return r ? <li key={slug}><Link href={`/guides/${slug}`} className="text-sano-700 hover:underline">{r.title}</Link></li> : null;
          })}
        </ul>
      </section>

      <p className="mt-10 text-[13px] text-navy-400">This is general information, not a diagnosis or medical advice. In an emergency call 112.</p>
    </PublicShell>
  );
}
