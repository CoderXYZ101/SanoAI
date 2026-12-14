import { ArrowRight, BadgeCheck, Check, ChevronDown, Droplets, EyeOff, FileSearch, Fingerprint, Gauge, HeartPulse, Link2, Lock, MessageSquareHeart, Minus, Network, Pill, ScanSearch, ShieldCheck, Sparkles, Stethoscope, Trash2, Waypoints } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/ui";
import { FloatChip, Reveal } from "@/components/Reveal";
import HeroBodyLazy from "@/components/three/HeroBodyLazy";
import LiveDemo from "@/components/LiveDemo";
import MobileNav from "@/components/MobileNav";
import ProductPreview from "@/components/ProductPreview";
import TechStack from "@/components/TechStack";
import ThemeToggle from "@/components/ThemeToggle";
import type { ReactNode } from "react";
import type { Metadata } from "next";

// the public landing page holds no personal data, so search engines may list it (the signed-in app stays unlisted)
export const metadata: Metadata = {
  title: { absolute: "Understand Your Blood Test Report Online | SanoAI" },
  description: "Upload a blood test or prescription and see each value with its source line, what is missing, and what to ask your doctor. Free to start.",
  robots: { index: true, follow: true },
  alternates: { canonical: "/" },
};

/** Hero fade-in done in CSS, so the headline paints at once instead of waiting for JavaScript (faster first paint). */
function Rise({ d = 0, className, children }: { d?: number; className?: string; children: ReactNode }) {
  return (
    <div className={`animate-fadeUp ${className ?? ""}`} style={{ animationDelay: `${d}s` }}>
      {children}
    </div>
  );
}

const STATS = [
  { k: "125", v: "automated accuracy & safety checks, all passing" },
  { k: "275 / 277", v: "lab values read correctly in our 36-report test set (fictional reports)" },
  { k: "37", v: "cited sources from WHO, NIH, CDC and MedlinePlus" },
  { k: "24", v: "languages, from Hindi and Tamil to Bodo and Santali" },
];

const USP = [
  {
    icon: Link2,
    tag: "Every fact has a receipt",
    title: "Nothing appears without its source line",
    body: "Each value, date and medicine is shown next to the exact words it was read from. If an AI proposes something that can’t be found word-for-word in your document, it is thrown away.",
    visual: (
      <div className="rounded-xl bg-navy-950/70 p-3.5 font-mono text-[11.5px] leading-relaxed ring-1 ring-white/10">
        <p className="font-sans text-[13px] font-semibold text-white">TSH <span className="text-orange-300">5.9 mIU/L ↑</span></p>
        <p className="mt-1.5 text-navy-300">
          <span className="text-sano-300">↳ source:</span> “TSH &nbsp;&nbsp;5.9 &nbsp;mIU/L (0.4 - 4.0) HIGH”
        </p>
      </div>
    ),
  },
  {
    icon: ScanSearch,
    tag: "It finds what’s missing",
    title: "The blind-spot detector asks what your records leave out",
    body: "A high TSH with no Free T4. A test advised but never reported. Two documents that disagree. SanoAI turns these into questions for your doctor, never accusations.",
    visual: (
      <div className="rounded-xl border border-dashed border-gold-400/50 bg-gold-400/[0.07] p-3.5 text-[12.5px]">
        <p className="font-semibold text-gold-300">Free T4 — not found in your records</p>
        <p className="mt-1 text-navy-200">TSH is above range. Worth asking whether a Free T4 was done.</p>
      </div>
    ),
  },
  {
    icon: Gauge,
    tag: "Honest about uncertainty",
    title: "It shows what is known, possible and missing",
    body: "No made-up confidence percentages. Every answer is split into what the records support, what is only possible, what is absent, and what only a clinician can settle.",
    visual: (
      <div className="space-y-1.5 text-[11.5px]">
        {[
          ["Supported", "bg-sano-400", "what the records say"],
          ["Possible", "bg-gold-400", "fits, but not proven"],
          ["Missing", "bg-slate-400", "not in the records"],
          ["Needs a doctor", "bg-rose-400", "only a clinician can settle"],
        ].map(([k, c, d]) => (
          <div key={k} className="flex items-center gap-2.5">
            <span className={`h-2 w-2 shrink-0 rounded-full ${c}`} />
            <span className="w-24 shrink-0 text-navy-200">{k}</span>
            <span className="text-navy-300">{d}</span>
          </div>
        ))}
      </div>
    ),
  },
];

const COMPARE = [
  ["Sounds certain about everything", "Separates known, possible and missing — no invented percentages"],
  ["Answers from memory, no proof", "Every fact linked to the exact line it came from"],
  ["Reads one report, one question at a time", "Connects reports across specialties and dates into one timeline"],
  ["Never tells you what is absent", "Flags tests and answers your records don’t contain"],
  ["Free to say “you have…”", "A language guard blocks diagnoses and treatment advice"],
  ["English first", "24 languages, voice in and out"],
];

const CORE = [
  { icon: Waypoints, title: "Medical history reconstruction", body: "Reports, prescriptions and discharge summaries become one chronological timeline. Uncertain dates are clearly marked.", wide: true },
  { icon: Network, title: "Cross-specialty intelligence", body: "Links cardiology, endocrinology, nutrition and more on an interactive 3D body map, so one specialist’s finding isn’t invisible to another.", wide: true },
  { icon: MessageSquareHeart, title: "AI Health Assistant", body: "Cited answers, voice in and out, and an urgent-care safety net that never depends on a model.", wide: true },
  { icon: Droplets, title: "Deficiency Finder", body: "B12, D, iron, ferritin, haemoglobin and more, read against your lab’s own printed ranges.", wide: true },
];
const MORE = [
  { icon: Stethoscope, t: "Find care", d: "Real clinics and hospitals nearby" },
  { icon: Pill, t: "Medicines", d: "Plain-language labels, never prescribes" },
  { icon: HeartPulse, t: "Doctor Brief", d: "One printable page, traceable to sources" },
];
const STEPS = [
  { n: "01", t: "Add your records", d: "Upload PDFs, photos or text — or load the fictional sample patient. Private to your account." },
  { n: "02", t: "Read & verify", d: "Facts are pulled out with the source quote attached. Anything that can’t be found verbatim is discarded." },
  { n: "03", t: "Connect the dots", d: "A timeline, gaps, uncertainty and cross-specialty links built only from verified facts." },
  { n: "04", t: "Talk to your doctor", d: "Walk in with a clear brief and the right questions. Share what you choose, revoke any time." },
];
const LANGS = ["हिन्दी", "বাংলা", "తెలుగు", "मराठी", "தமிழ்", "ગુજરાતી", "ಕನ್ನಡ", "മലയാളം", "ਪੰਜਾਬੀ", "ଓଡ଼ିଆ", "অসমীয়া", "اردو", "Hinglish", "English"];
const FAQ = [
  { q: "Is SanoAI a doctor?", a: "No. It gives educational information and decision support. It does not diagnose, prescribe or replace a qualified clinician. In an emergency, call 112." },
  { q: "Where does my data go?", a: "Your records stay in your own account, isolated by database security rules and encrypted at rest. Nothing is sent to an AI service unless you switch Sano AI on. If you do, only the text needed for that answer goes through our relay to an AI provider, and free provider tiers may keep data. Every call is listed in your audit log." },
  { q: "Does it work without AI?", a: "Yes. A built-in rule-based reader extracts values, medicines and symptoms with no outside service, and it is what the live demo above runs. The optional AI helps with messier scans, and its output goes through the same source-line check." },
  { q: "Do I have to sign in to try it?", a: "No. Choose “Explore the app, no sign-in” to open the whole app with a fictional patient. It uses the built-in engines only (no AI), keeps nothing, and resets when you close the tab. Sign in to use AI and your own records." },
  { q: "How accurate is the reader?", a: "On our own 36 fictional test reports it read 275 of 277 lab values correctly. On real, public hospital lab results (the open MIMIC-IV demo, laid out by us as report text) it read all 2,126 values of the tests it knows correctly. It knows about 55 common tests (blood count, salts, kidney, liver, sugar, thyroid, cholesterol), which covered about two in three of the blood results in that data, and it ignores the rest rather than guess. Real-world reports vary, so always compare against the original. We have not yet measured accuracy on real phone photos, skewed scans or handwriting. A doctor has looked at the app and given feedback, which we acted on, for example by testing on real patient data. A full clinical review of the content is still to come, and we say so rather than imply otherwise." },
  { q: "Why does every result show a source line?", a: "Because AI can make things up. Next to every value, date and medicine, SanoAI shows the exact words it was read from. If a proposed fact cannot be found word-for-word in your document, it is thrown away. It also means you, or your doctor, can check any item at a glance." },
  { q: "Why does it sometimes say a date can be read two ways?", a: "A date such as 04/03/2024 can mean 4 March or 3 April. SanoAI reads numeric dates day-first (DD/MM/YYYY, the usual Indian format) and shows them that way, but it marks the ones that could be read the other way, so the order of your reports is never silently wrong. Check the date against the original report, which you can open from your Health Timeline." },
  { q: "Which languages are supported?", a: "24, including Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia, Assamese, Urdu and English. You can type or speak in any of them. The fixed urgent-care phrases were machine-translated with Google Translate, and no language has been checked by a native speaker yet." },
  { q: "What does it cost?", a: "Free to start, with no AI key needed. Paid plans are priced in ₹ and can be paid by UPI." },
  { q: "Who built it?", a: "Team SanoAI, from Chrysalis, Varthur, for the Techfest IIT Bombay SparkX AI Challenge (HealGen)." },
];
const TRUST = [
  { icon: Lock, t: "Private by design", d: "Each account is isolated by Firestore security rules and encrypted at rest. If you choose Sano AI, only the text needed for an answer passes through our relay to an AI provider." },
  { icon: Fingerprint, t: "Consent before any AI call", d: "Nothing leaves SanoAI for an AI service unless you switch it on. Turn it off any time." },
  { icon: FileSearch, t: "A ledger of every AI call", d: "See each request — module, provider, size, outcome — in your own audit log. Never the content." },
  { icon: BadgeCheck, t: "Built not to fabricate", d: "Quote verification, schema validation, a medical-language guard and cited references." },
  { icon: ShieldCheck, t: "Safety net first", d: "Red-flag symptoms and critical lab values trigger urgent-care guidance from fixed rules, never left to a model." },
  { icon: Trash2, t: "Yours to delete", d: "Delete any document, export everything, or erase your account and files permanently." },
];

export default function Landing() {
  return (
    <div className="site bg-navy-950 text-white">
      <a href="#main" className="sr-only z-50 rounded-lg bg-white px-4 py-2 font-semibold text-navy-950 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            { "@context": "https://schema.org", "@type": "WebSite", name: "SanoAI", url: "https://sanoai-india.web.app/" },
            { "@context": "https://schema.org", "@type": "SoftwareApplication", name: "SanoAI", applicationCategory: "HealthApplication", operatingSystem: "Web", url: "https://sanoai-india.web.app/", description: "Health information platform that links every fact to its source line, shows what records don't say, and explains uncertainty in 24 languages. Not a medical device and not a diagnosis.", offers: { "@type": "Offer", price: "0", priceCurrency: "INR" } },
            { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
          ]).replace(/</g, "\\u003c"),
        }}
      />
      {/* ───────── nav ───────── */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-navy-950/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link href="/" aria-label="SanoAI home">
            <Logo dark size={32} />
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-6 whitespace-nowrap text-sm text-navy-200 xl:flex">
            <a href="#different" className="transition hover:text-white">Why SanoAI</a>
            <a href="#try" className="transition hover:text-white">Live demo</a>
            <a href="#how" className="transition hover:text-white">How it works</a>
            <a href="#tech" className="transition hover:text-white">Tech</a>
            <a href="#trust" className="transition hover:text-white">Trust</a>
            <Link href="/business" className="transition hover:text-white">For labs &amp; clinics</Link>
            <a href="https://sanoai-download-page.netlify.app/" target="_blank" rel="noopener noreferrer" className="font-medium text-sano-300 transition hover:text-white">Download app</a>
          </nav>
          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle variant="site" fallback="midnight" />
            <MobileNav />
            <Link href="/login" className="hidden rounded-xl px-3 py-2 text-sm font-medium text-navy-100 transition hover:bg-white/10 sm:inline-block sm:px-4">
              Sign in
            </Link>
            <Link href="/register" className="rounded-xl bg-gradient-to-r from-sano-400 to-cyanx-500 px-3 py-2 sm:px-4 text-sm font-semibold text-onaccent shadow-glow transition hover:brightness-110">
              Get Started
            </Link>
          </div>
        </div>
      </header>

<main id="main">
      {/* ───────── hero ───────── */}
      <section className="hero-glow relative isolate overflow-hidden pb-16 pt-14 sm:pt-20">
        <div className="bg-grid absolute inset-0 -z-10" />
        <div className="mx-auto grid max-w-7xl items-center gap-6 px-5 sm:px-8 lg:grid-cols-[1.02fr_1fr]">
          <div>
            <Rise>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-sano-200 backdrop-blur">
                <Sparkles className="h-3.5 w-3.5" /> Techfest IIT Bombay · SparkX · HealGen
              </span>
            </Rise>
            <Rise d={0.08}>
              <h1 className="mt-6 text-[40px] font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-[52px] xl:text-[64px]">
                The health AI that
                <br />
                <span className="text-gradient">shows its working.</span>
              </h1>
            </Rise>
            <Rise d={0.16}>
              <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-navy-200">
                Upload your reports and prescriptions. SanoAI links every fact to the exact line it came from, shows what your records <em className="text-gold-300 not-italic">don&apos;t</em> say, and is honest about what can&apos;t be known — in 24 languages.
              </p>
            </Rise>
            <Rise d={0.24} className="mt-9 flex flex-wrap items-center gap-3">
              <a href="#try" className="group inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-r from-sano-400 to-cyanx-500 px-6 text-[15px] font-semibold text-onaccent shadow-glow transition hover:brightness-110">
                Try it on a sample report
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </a>
              <Link href="/register" className="inline-flex h-12 items-center rounded-xl border border-white/20 px-6 text-[15px] font-medium text-white transition hover:bg-white/10">
                Create free account
              </Link>
              <Link href="/login?demo=1" className="inline-flex h-12 items-center rounded-xl px-3 text-[15px] font-medium text-sano-300 underline-offset-4 transition hover:underline">
                Explore the app, no sign-in
              </Link>
              <a href="https://sanoai-download-page.netlify.app/" target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center rounded-xl border border-sano-400/30 bg-sano-400/10 px-5 text-[15px] font-medium text-sano-300 transition hover:bg-sano-400/20">
                Download App (.APK &amp; .EXE)
              </a>
            </Rise>
            <Rise d={0.3}>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-navy-300">
                {["No sign-up for the demo", "Information, not diagnosis", "Built for India"].map((t) => (
                  <li key={t} className="inline-flex items-center gap-1.5">
                    <Check className="h-4 w-4 text-sano-300" />
                    {t}
                  </li>
                ))}
              </ul>
            </Rise>
          </div>

          <div className="hero-stage chrome relative mx-auto aspect-[4/5] w-full max-w-[560px] lg:max-w-none">
            <HeroBodyLazy className="absolute inset-0" />
            <p className="absolute bottom-0 right-1 text-[10px] text-navy-300">Illustrative · fictional sample patient</p>
          </div>
        </div>

        {/* phones: the labels on the 3D body are hidden, so the same findings appear as chips */}
        <div className="mx-auto mt-2 flex max-w-7xl flex-wrap gap-2 px-5 sm:hidden">
          {[
            ["TSH 5.9 ↑", "text-orange-300"],
            ["Free T4 not in records", "text-gold-300"],
            ["LDL 162 ↑", "text-orange-300"],
            ["B12 190 ↓", "text-sky-300"],
          ].map(([t, c]) => (
            <FloatChip key={t}>
              <span className={`glass inline-block rounded-full px-3 py-1 text-[11.5px] font-medium ${c}`}>{t}</span>
            </FloatChip>
          ))}
        </div>

        {/* proof strip */}
        <div className="mx-auto mt-14 max-w-7xl px-5 sm:px-8">
          <Reveal>
            <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur lg:grid-cols-4">
              {STATS.map((s, i) => (
                <div key={s.k} className={`p-5 sm:p-6 ${i % 2 === 1 ? "border-l border-white/10" : ""} ${i >= 2 ? "border-t border-white/10 lg:border-t-0" : ""} ${i > 0 ? "lg:border-l lg:border-white/10" : ""}`}>
                  <dt className="font-display text-3xl font-semibold text-white">{s.k}</dt>
                  <dd className="mt-1 text-[12.5px] leading-snug text-navy-300">{s.v}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      {/* ───────── the USP ───────── */}
      <section id="different" className="relative bg-navy-900/60 py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal className="max-w-3xl">
            <p className="eyebrow !text-sano-300">Why SanoAI is different</p>
            <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Other health AIs give you an answer. SanoAI gives you the receipts.</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-navy-200">A chatbot sounds sure. SanoAI shows where each fact came from, what it couldn&apos;t find, and what only a doctor can decide.</p>
          </Reveal>
          <div className="mt-12 grid gap-4 lg:grid-cols-3">
            {USP.map((u, i) => (
              <Reveal key={u.tag} delay={i * 0.07}>
                <div className="flex h-full flex-col rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-6 sm:p-7">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sano-400/15 text-sano-300 ring-1 ring-sano-400/25">
                      <u.icon className="h-5 w-5" strokeWidth={1.8} />
                    </span>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sano-300">{u.tag}</span>
                  </div>
                  <h3 className="mt-5 text-xl font-semibold leading-snug">{u.title}</h3>
                  <p className="mt-2.5 text-[14.5px] leading-relaxed text-navy-200">{u.body}</p>
                  <div className="mt-6 pt-1">{u.visual}</div>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal className="mt-14">
            <div className="overflow-hidden rounded-3xl border border-white/10">
              <div className="grid grid-cols-[1fr_1fr] bg-white/[0.05] text-[12px] font-semibold uppercase tracking-[0.12em] sm:grid-cols-[1fr_1.15fr]">
                <div className="px-5 py-3.5 text-navy-300 sm:px-7">A typical health chatbot</div>
                <div className="bg-sano-400/10 px-5 py-3.5 text-sano-300 sm:px-7">SanoAI</div>
              </div>
              {COMPARE.map(([a, b]) => (
                <div key={a} className="grid grid-cols-[1fr_1fr] border-t border-white/[0.07] text-[14px] leading-snug sm:grid-cols-[1fr_1.15fr]">
                  <div className="flex gap-2.5 px-5 py-4 text-navy-300 sm:px-7">
                    <Minus className="mt-0.5 h-4 w-4 shrink-0 text-navy-300" /> {a}
                  </div>
                  <div className="flex gap-2.5 bg-sano-400/[0.05] px-5 py-4 text-white sm:px-7">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-sano-300" /> {b}
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────── live demo ───────── */}
      <section id="try" className="relative overflow-hidden py-24">
        <div className="pointer-events-none absolute left-1/2 top-10 h-[420px] w-[900px] -translate-x-1/2 rounded-full bg-sano-500/10 blur-[120px]" />
        <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="eyebrow !text-sano-300">Don&apos;t take our word for it</p>
            <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Watch it read a report — live</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-navy-200">This is the real reader, running in your browser. Change a number and watch the flag, the source line and the missing-information check update.</p>
          </Reveal>
          <Reveal className="mt-10" delay={0.08}>
            <LiveDemo />
          </Reveal>
          <p className="mx-auto mt-4 max-w-2xl text-center text-[12.5px] text-navy-300">The demo uses the built-in rule-based reader and works offline. In the full app an optional AI reads messier scans too, and every AI answer goes through the same source-line check. Educational information only.</p>
        </div>
      </section>

      {/* ───────── inside the app ───────── */}
      <section id="product" className="pb-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="eyebrow !text-sano-300">Inside the app</p>
            <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">One timeline. Every gap marked.</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-navy-200">Five documents, two specialist visits and one hospital stay, pulled into a single view, with the questions they leave open.</p>
          </Reveal>
          <Reveal className="mt-10" delay={0.08}>
            <ProductPreview />
          </Reveal>
          <p className="mx-auto mt-4 max-w-2xl text-center text-[12.5px] text-navy-300">Snapshot of what SanoAI returns for the fictional sample patient. The same view opens in one click after you create an account.</p>
        </div>
      </section>

      {/* ───────── how it works ───────── */}
      <section id="how" className="border-y border-white/[0.06] bg-navy-900/60 py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal className="max-w-2xl">
            <p className="eyebrow !text-sano-300">How it works</p>
            <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">From a pile of PDFs to a clear conversation</h2>
          </Reveal>
          <ol className="relative mt-12 grid gap-4 md:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.n}>
                <Reveal delay={i * 0.07} className="h-full">
                  <div className="h-full rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                    <span className="font-display text-sm font-semibold text-gold-400">{s.n}</span>
                    <h3 className="mt-3 text-base font-semibold">{s.t}</h3>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-navy-300">{s.d}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>

          {/* modules */}
          <div className="mt-20">
            <Reveal className="max-w-2xl">
              <p className="eyebrow !text-sano-300">One platform</p>
              <h3 className="mt-2 text-2xl font-semibold sm:text-3xl">Everything that connects your health information</h3>
            </Reveal>
            <div className="mt-8 grid gap-4 md:grid-cols-6">
              {CORE.map((f, i) => (
                <Reveal key={f.title} delay={i * 0.05} className={f.wide ? "md:col-span-3" : "md:col-span-2"}>
                  <div className="group relative h-full overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition hover:border-sano-400/40 hover:bg-white/[0.05]">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sano-400/15 text-sano-300 ring-1 ring-sano-400/25">
                      <f.icon className="h-5 w-5" strokeWidth={1.8} />
                    </span>
                    <h4 className="mt-4 text-[17px] font-semibold">{f.title}</h4>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-navy-300">{f.body}</p>
                  </div>
                </Reveal>
              ))}
            </div>
            <Reveal className="mt-4">
              <ul className="grid gap-3 sm:grid-cols-3">
                {MORE.map((m) => (
                  <li key={m.t} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.02] px-5 py-4">
                    <m.icon className="h-5 w-5 shrink-0 text-gold-400" strokeWidth={1.8} />
                    <div>
                      <p className="text-sm font-semibold">{m.t}</p>
                      <p className="text-[12.5px] text-navy-300">{m.d}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ───────── under the hood ───────── */}
      <section id="tech" className="border-t border-white/[0.06] py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal className="max-w-2xl">
            <p className="eyebrow !text-sano-300">Under the hood</p>
            <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">The stack, the models and the checks</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-navy-200">SanoAI is not tied to one AI. A built-in reader works offline, and any of several models can be added on top, with the same safety checks applied to all of them.</p>
          </Reveal>
          <Reveal className="mt-10" delay={0.06}>
            <TechStack />
          </Reveal>
        </div>
      </section>

      {/* ───────── built for India ───────── */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal>
            <div className="grid items-center gap-8 rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-transparent p-7 sm:p-10 lg:grid-cols-[1fr_1.1fr]">
              <div>
                <p className="eyebrow !text-gold-400">Built for India</p>
                <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Your report in English. Your answers in your language.</h2>
                <p className="mt-3 text-[15px] leading-relaxed text-navy-200">Type or speak in any of 24 languages. Urgent-care warnings are shown in your language and the safety checks run before anything is translated. The urgent-care wording was translated with Google Translate and has not yet been checked by native speakers, so no language is marked human-verified. Plans are priced in ₹, with UPI.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {LANGS.map((l) => (
                  <span key={l} className="rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-[14px] text-navy-100">
                    {l}
                  </span>
                ))}
                <span className="rounded-full px-3.5 py-1.5 text-[14px] text-navy-300">+ 10 more</span>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────── trust ───────── */}
      <section id="trust" className="relative overflow-hidden border-t border-white/[0.06] bg-navy-900/60 py-24">
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal className="max-w-2xl">
            <p className="eyebrow !text-sano-300">Healthcare transparency &amp; privacy</p>
            <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Trust is a feature, not a footer</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-navy-200">Health data is the most personal data there is. You can see, control and delete everything SanoAI knows, with consent, access, export and erasure controls in the spirit of India&apos;s DPDP Act (not a compliance certification).</p>
          </Reveal>
          <div className="mt-12 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {TRUST.map((t, i) => (
              <Reveal key={t.t} delay={i * 0.05}>
                <div className="flex gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/[0.07] text-sano-300 ring-1 ring-white/10">
                    <t.icon className="h-5 w-5" strokeWidth={1.8} />
                  </div>
                  <div>
                    <h3 className="text-[15px] font-semibold">{t.t}</h3>
                    <p className="mt-1 text-[14px] leading-relaxed text-navy-300">{t.d}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-14">
            <div className="flex items-start gap-3 rounded-2xl border border-gold-400/25 bg-gold-400/[0.07] p-5 text-[14px] leading-relaxed text-gold-300">
              <EyeOff className="mt-0.5 h-5 w-5 shrink-0 text-gold-400" />
              <p>
                <strong className="text-gold-300">SanoAI is not a doctor.</strong> It provides educational information and decision support. It does not diagnose, prescribe, or replace a qualified clinician. In an emergency, call 112.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────── FAQ ───────── */}
      <section id="faq" className="py-20">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <Reveal className="text-center">
            <p className="eyebrow !text-sano-300">Questions, answered plainly</p>
            <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Before you try it</h2>
          </Reveal>
          <Reveal className="mt-10" delay={0.06}>
            <div className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
              {FAQ.map((f) => (
                <details key={f.q} className="group px-5 py-4 sm:px-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <ChevronDown className="h-4 w-4 shrink-0 text-sano-300 transition group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="mt-2.5 text-[14.5px] leading-relaxed text-navy-200">{f.a}</p>
                </details>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ───────── CTA ───────── */}
      <section className="cta-glow py-24">
        <Reveal className="mx-auto max-w-3xl px-5 text-center">
          <h2 className="text-3xl font-semibold sm:text-5xl">Ready to see the whole picture?</h2>
          <p className="mx-auto mt-4 max-w-xl text-[17px] text-navy-200">Create a private account and explore the fictional sample patient in under a minute. Free to start, ₹0, no AI key needed.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/register" className="inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-r from-sano-400 to-cyanx-500 px-7 text-[15px] font-semibold text-onaccent shadow-glow transition hover:brightness-110">
              Get Started <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#try" className="inline-flex h-12 items-center rounded-xl border border-white/20 px-7 text-[15px] font-medium text-white transition hover:bg-white/10">
              Back to the live demo
            </a>
            <a href="https://sanoai-download-page.netlify.app/" target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center rounded-xl border border-sano-400/30 bg-sano-400/10 px-7 text-[15px] font-medium text-sano-300 transition hover:bg-sano-400/20">
              Download App (.APK &amp; .EXE)
            </a>
          </div>
        </Reveal>
      </section>

</main>

      <footer className="border-t border-white/10 bg-navy-950 py-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 text-[13px] text-navy-300 sm:px-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-md">
            <Logo dark size={28} />
            <p className="mt-3 leading-relaxed">“Sano” — Latin for <em>to heal</em>. Built for Techfest IIT Bombay · SparkX · Generative AI · Theme S2: HealGen (Accessible Healthcare &amp; Diagnostics).</p>
          </div>
          <div className="max-w-md leading-relaxed">
            <p>
              Educational information only. SanoAI cannot diagnose, treat or prescribe. Sample records are fictional. Places are from OpenStreetMap. Always consult a qualified healthcare professional; in an emergency call 112.
            </p>
            <p className="mt-3 text-navy-300">
              © {new Date().getFullYear()} SanoAI ·{" "}
              <a href="https://sanoai-download-page.netlify.app/" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">Download app</a> ·{" "}
              <Link href="/guides" className="underline hover:text-white">Guides to your reports</Link> ·{" "}
              <Link href="/business" className="underline hover:text-white">For labs &amp; clinics</Link> ·{" "}
              <Link href="/privacy" className="underline hover:text-white">Privacy &amp; responsible AI</Link> ·{" "}
              <Link href="/terms" className="underline hover:text-white">Terms</Link>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
