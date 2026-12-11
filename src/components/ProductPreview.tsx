import { AlertTriangle, CalendarClock, Network, ScanSearch, Waypoints, LayoutDashboard } from "lucide-react";

/**
 * A look inside the signed-in app. The content is a snapshot of what SanoAI's own engines return for the
 * FICTIONAL sample patient (dates, values and findings are copied from that real output, nothing is invented).
 */

const EVENTS = [
  { d: "14 Feb 2024", t: "Blood test", b: "Haemoglobin 10.8 ↓ · B12 190 ↓ · TSH 5.9 ↑", tone: "lab" },
  { d: "4 Mar 2024", t: "Cardiology visit", b: "Palpitations for 3 weeks · BP 148/92 · Amlodipine 5 mg started · Holter advised", tone: "visit" },
  { d: "20 Mar 2024", t: "Endocrinology visit", b: "Type 2 diabetes, newly diagnosed · Metformin 500 mg twice daily", tone: "visit" },
  { d: "12 Sep 2024", t: "Blood test", b: "HbA1c 6.9 ↑ · TSH 6.4 ↑ · B12 198 ↓ · Ferritin 11 ↓", tone: "lab" },
  { d: "2–3 Nov 2024", t: "Hospital stay", b: "Chest discomfort and a urinary tract infection · Amoxicillin prescribed", tone: "visit" },
];
const GAPS = [
  { t: "Records differ about type 2 diabetes", d: "The Nov discharge says “No known diabetes”; the Mar clinic note records it." },
  { t: "No free T4 result with the raised TSH", d: "TSH is above range in both reports. Worth asking if a free T4 was done." },
  { t: "Penicillin allergy and amoxicillin both appear", d: "Ask a prescriber or pharmacist to reconcile them." },
  { t: "Holter monitoring advised, no result found", d: "Advised on 4 Mar 2024; nothing in the records since." },
];
const NAV = [
  { i: LayoutDashboard, t: "Dashboard" },
  { i: Waypoints, t: "Timeline", on: true },
  { i: ScanSearch, t: "Blind spots" },
  { i: Network, t: "Cross-specialty" },
];

export default function ProductPreview() {
  return (
    <div className="overflow-hidden rounded-3xl border border-white/10 bg-navy-900 shadow-[0_30px_80px_-30px_rgba(44,203,200,0.3)]" role="img" aria-label="A preview of the SanoAI app showing a timeline of the fictional sample patient, a TSH trend and four questions the records leave open">
      <div className="flex items-center gap-3 border-b border-white/10 bg-navy-950/60 px-4 py-2.5" aria-hidden>
        <span className="flex gap-1.5">
          <i className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
          <i className="h-2.5 w-2.5 rounded-full bg-gold-400/80" />
          <i className="h-2.5 w-2.5 rounded-full bg-sano-400/80" />
        </span>
        <span className="mx-auto rounded-md bg-white/[0.06] px-3 py-1 text-[11px] text-navy-300">sanoai-india.web.app / timeline</span>
      </div>

      <div className="grid md:grid-cols-[170px_1fr] lg:grid-cols-[170px_1.2fr_1fr]" aria-hidden>
        {/* sidebar */}
        <div className="hidden border-r border-white/10 bg-navy-950/40 p-3 md:block">
          <ul className="space-y-1 text-[12.5px]">
            {NAV.map((n) => (
              <li key={n.t} className={`flex items-center gap-2 rounded-lg px-2.5 py-2 ${n.on ? "bg-sano-400/15 text-sano-200" : "text-navy-300"}`}>
                <n.i className="h-4 w-4" /> {n.t}
              </li>
            ))}
          </ul>
        </div>

        {/* timeline */}
        <div className="p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy-300">Timeline · Sample patient (fictional)</p>
          <ol className="relative mt-4 space-y-3 border-l border-white/10 pl-5">
            {EVENTS.map((e) => (
              <li key={e.d + e.t} className="relative">
                <span className={`absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-navy-900 ${e.tone === "lab" ? "bg-sano-400" : "bg-sky-400"}`} />
                <p className="flex items-center gap-1.5 text-[11px] text-navy-300">
                  <CalendarClock className="h-3 w-3" /> {e.d}
                </p>
                <p className="text-[13.5px] font-semibold text-white">{e.t}</p>
                <p className="text-[12.5px] leading-snug text-navy-200">{e.b}</p>
              </li>
            ))}
          </ol>
        </div>

        {/* right column */}
        <div className="space-y-4 border-t border-white/10 p-4 sm:p-5 md:col-span-2 lg:col-span-1 lg:border-l lg:border-t-0">
          <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/[0.07]">
            <div className="flex items-baseline justify-between">
              <p className="text-[13px] font-semibold text-white">TSH over time</p>
              <p className="text-[11px] text-navy-300">lab range 0.4 – 4.0 mIU/L</p>
            </div>
            <svg viewBox="0 0 240 90" className="mt-3 h-24 w-full" role="presentation">
              <rect x="0" y="52" width="240" height="26" rx="4" className="fill-sano-400" opacity="0.14" />
              <text x="4" y="73" fontSize="8" className="fill-navy-300">in range</text>
              <line x1="40" y1="30" x2="200" y2="22" stroke="#ff9d5c" strokeWidth="2" />
              <circle cx="40" cy="30" r="4.5" fill="#ff9d5c" />
              <circle cx="200" cy="22" r="4.5" fill="#ff9d5c" />
              <text x="40" y="18" fontSize="9" className="fill-white" textAnchor="middle">5.9</text>
              <text x="200" y="12" fontSize="9" className="fill-white" textAnchor="middle">6.4</text>
              <text x="40" y="88" fontSize="8" className="fill-navy-300" textAnchor="middle">Feb 2024</text>
              <text x="200" y="88" fontSize="8" className="fill-navy-300" textAnchor="middle">Sep 2024</text>
            </svg>
            <p className="mt-1 text-[11.5px] text-navy-300">Above range in both reports. A trend is a question for a doctor, not a diagnosis.</p>
          </div>

          <div className="rounded-2xl border border-dashed border-gold-400/40 bg-gold-400/[0.06] p-4">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-gold-300">
              <AlertTriangle className="h-4 w-4" /> Questions these records leave open
            </p>
            <ul className="mt-2.5 space-y-2.5">
              {GAPS.map((g) => (
                <li key={g.t} className="text-[12.5px] leading-snug">
                  <b className="text-white">{g.t}</b>
                  <span className="block text-navy-300">{g.d}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
