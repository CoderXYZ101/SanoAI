"use client";
import { AlertTriangle, CheckCircle2, FileSearch, Loader2, Pill, SearchX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { DocType, Finding, HealthEvent, LabValue } from "@/ai/types";

/**
 * Homepage "try it" box. It runs SanoAI's REAL rule-based reader and blind-spot detector in the visitor's browser:
 * nothing is uploaded, nothing is hard-coded. Each fact is shown with the exact line it was read from, and the line
 * is checked against the text the visitor can see (the same "verbatim quote" rule the app enforces).
 */

const SAMPLES: { id: string; label: string; docType: DocType; text: string }[] = [
  {
    id: "blood",
    label: "Blood report",
    docType: "lab_report",
    text: `DEMO LABORATORIES — SAMPLE REPORT (fictional patient)
Sample collected: 14 February 2024

Haemoglobin        10.8   g/dL    (12.0 - 15.5)   LOW
Vitamin B12        190    pg/mL   (200 - 900)     LOW
Calcium            9.1    mg/dL   (8.6 - 10.2)
TSH                5.9    mIU/L   (0.4 - 4.0)     HIGH
Fasting Glucose    118    mg/dL   (70 - 99)       HIGH
LDL Cholesterol    162    mg/dL   (< 130)         HIGH`,
  },
  {
    id: "rx",
    label: "Prescription + note",
    docType: "consultation",
    text: `Endocrinology clinic note — fictional patient
Date: 20 March 2024

History: Reports tingling in both feet for about two months and ongoing tiredness.
Allergies: Penicillin (rash)
Diagnosis: Type 2 diabetes mellitus (newly diagnosed)

Prescription:
Tab. Metformin 500 mg twice daily with meals
Tab. Amoxicillin 500 mg three times daily for 5 days`,
  },
];

interface Engines {
  extract: typeof import("@/ai/engines/rules").extractWithRules;
  blind: typeof import("@/ai/engines/blindspots").detectBlindSpots;
}
interface Out {
  labs: LabValue[];
  items: HealthEvent[];
  gaps: Finding[];
}

const FLAG: Record<string, { text: string; cls: string }> = {
  high: { text: "Above range", cls: "bg-orange-400/15 text-orange-300 ring-orange-400/30" },
  low: { text: "Below range", cls: "bg-sky-400/15 text-sky-300 ring-sky-400/30" },
  normal: { text: "In range", cls: "bg-sano-400/15 text-sano-300 ring-sano-400/30" },
  unknown: { text: "No range printed", cls: "bg-slate-400/15 text-slate-300 ring-slate-400/30" },
};
const SHOWN = new Set(["medication", "diagnosis", "symptom", "allergy", "procedure"]);
const CAT: Record<string, string> = { medication: "Medicine", diagnosis: "Diagnosis", symptom: "Symptom", allergy: "Allergy", procedure: "Test / procedure" };

export default function LiveDemo() {
  const [sample, setSample] = useState(0);
  const [text, setText] = useState(SAMPLES[0].text);
  const [eng, setEng] = useState<Engines | null>(null);
  const [failed, setFailed] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  // load the engines only when the box is about to be seen (keeps the first page load light)
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let done = false;
    const load = () => {
      if (done) return;
      done = true;
      Promise.all([import("@/ai/engines/rules"), import("@/ai/engines/blindspots")])
        .then(([r, b]) => setEng({ extract: r.extractWithRules, blind: b.detectBlindSpots }))
        .catch(() => setFailed(true));
    };
    const io = new IntersectionObserver((e) => e[0].isIntersecting && load(), { rootMargin: "500px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const [debounced, setDebounced] = useState(text);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(text), 250);
    return () => clearTimeout(t);
  }, [text]);

  const out: Out | null = useMemo(() => {
    if (!eng) return null;
    try {
      const res = eng.extract({ id: "demo", docType: SAMPLES[sample].docType, title: "Pasted record", text: debounced.slice(0, 6000) });
      const labs = res.events.flatMap((e) => e.values);
      const items = res.events.filter((e) => SHOWN.has(e.category));
      const gaps = res.events.length ? [...eng.blind(res.events).unclear] : [];
      return { labs, items, gaps };
    } catch {
      return { labs: [], items: [], gaps: [] };
    }
  }, [eng, debounced, sample]);

  const empty = out && out.labs.length === 0 && out.items.length === 0;

  return (
    <div ref={wrap} className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02] shadow-[0_30px_80px_-30px_rgba(44,203,200,0.35)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3 text-xs text-navy-200 sm:px-6">
        <span className="inline-flex items-center gap-2 font-medium text-white">
          <span className="flex gap-1.5" aria-hidden>
            <i className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
            <i className="h-2.5 w-2.5 rounded-full bg-gold-400/80" />
            <i className="h-2.5 w-2.5 rounded-full bg-sano-400/80" />
          </span>
          Live demo · runs in your browser, nothing is uploaded
        </span>
        <div role="group" aria-label="Choose a sample" className="flex gap-1.5">
          {SAMPLES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={sample === i}
              onClick={() => {
                setSample(i);
                setText(s.text);
              }}
              className={`rounded-lg px-2.5 py-1 ring-1 transition ${sample === i ? "bg-sano-400/20 text-sano-200 ring-sano-400/40" : "text-navy-200 ring-white/15 hover:bg-white/10 hover:text-white"}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="min-w-0 border-b border-white/10 p-4 sm:p-5 lg:border-b-0 lg:border-r">
          <label htmlFor="demo-text" className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.14em] text-navy-300">
            1 · The record (fictional — edit it or paste your own lines)
          </label>
          <textarea
            id="demo-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            wrap="off"
            rows={11}
            className="w-full resize-y rounded-xl border border-white/10 bg-navy-950/80 p-3.5 font-mono text-[12px] leading-relaxed text-navy-100 outline-none transition focus:border-sano-400/60 focus:ring-4 focus:ring-sano-400/15"
          />
          <p className="mt-3 text-[12.5px] leading-relaxed text-navy-300">
            {sample === 0 ? (
              <>
                Try it: change <b className="text-white">TSH 5.9</b> to <b className="text-white">3.1</b> — the flag follows. Delete a range in brackets — SanoAI says “no range printed” instead of guessing.
              </>
            ) : (
              <>
                Notice the safety catch: a recorded <b className="text-white">penicillin allergy</b> and an <b className="text-white">amoxicillin</b> prescription. Delete the allergy line and the warning disappears.
              </>
            )}
          </p>
        </div>

        <div className="min-w-0 p-4 sm:p-5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-navy-300">2 · What SanoAI read — every fact tied to its source line</p>
          {failed ? (
            <p className="rounded-xl bg-white/5 p-4 text-sm text-navy-200">The live demo could not load in this browser. Create a free account to try the same reader on the sample patient.</p>
          ) : !out ? (
            <div className="flex h-56 items-center justify-center gap-2 text-sm text-navy-300">
              <Loader2 className="h-4 w-4 animate-spin" /> Starting the reader…
            </div>
          ) : empty ? (
            <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 px-4 text-center text-sm text-navy-300">
              <SearchX className="h-5 w-5" /> Nothing recognised. Try lines like “TSH 5.9 mIU/L (0.4 - 4.0)” or “Tab. Metformin 500 mg twice daily”.
            </div>
          ) : (
            <ul aria-live="polite" className="max-h-[330px] space-y-1.5 overflow-auto pr-1">
              {out.labs.map((v, i) => {
                const f = FLAG[v.flag] ?? FLAG.unknown;
                const verified = !!v.quote && debounced.includes(v.quote.trim());
                return (
                  <li key={`l${i}`} className="rounded-xl bg-white/[0.05] px-3.5 py-2.5 ring-1 ring-white/[0.07]">
                    <div className="flex items-center gap-3">
                      <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-white">{v.name}</span>
                      <span className="font-display text-[14px] font-semibold tabular-nums text-white">
                        {v.valueText} <span className="text-[11px] font-normal text-navy-300">{v.unit}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-medium ring-1 ${f.cls}`}>{f.text}</span>
                    </div>
                    {v.labFlag && ((/^(H|HIGH|HH)$/.test(v.labFlag) && v.flag !== "high") || (/^(L|LOW|LL)$/.test(v.labFlag) && v.flag !== "low")) && v.flag !== "unknown" && (
                      <p className="mt-1 text-[11.5px] text-gold-300">The report printed “{v.labFlag}”, which does not match the range printed beside it. SanoAI follows the range and flags the mismatch so you can ask the lab.</p>
                    )}
                    <Source ok={verified} quote={v.quote} />
                  </li>
                );
              })}
              {out.items.map((e) => (
                <li key={e.id} className="rounded-xl bg-white/[0.05] px-3.5 py-2.5 ring-1 ring-white/[0.07]">
                  <div className="flex items-center gap-3">
                    {e.category === "medication" && <Pill className="h-4 w-4 shrink-0 text-gold-400" aria-hidden />}
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-white">{e.title}</span>
                    <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10.5px] font-medium text-navy-100 ring-1 ring-white/15">{CAT[e.category]}</span>
                  </div>
                  <Source ok={debounced.includes(e.sourceQuote.trim())} quote={e.sourceQuote} />
                </li>
              ))}
            </ul>
          )}

          {out && !empty && (
            <div className="mt-3 rounded-xl border border-dashed border-gold-400/40 bg-gold-400/[0.06] p-3.5">
              <p className="flex items-center gap-2 text-[12px] font-semibold text-gold-300">
                <FileSearch className="h-4 w-4" aria-hidden /> 3 · What these records don&apos;t say, or ask you to double-check
              </p>
              {out.gaps.length ? (
                <ul className="mt-2 space-y-1.5 text-[13px] leading-snug text-navy-100">
                  {out.gaps.slice(0, 3).map((g) => (
                    <li key={g.id}>
                      <b className="text-white">{g.title}</b>
                      <span className="text-navy-300"> — {g.detail.replace(/ Based only on the documents you provided.*$/, "")}</span>
                    </li>
                  ))}
                  {out.gaps.length > 3 && <li className="text-[12px] text-navy-300">+ {out.gaps.length - 3} more in the full app</li>}
                </ul>
              ) : (
                <p className="mt-1.5 text-[13px] text-navy-200">Nothing missing that this record alone points to.</p>
              )}
              <p className="mt-2 text-[11.5px] text-navy-300">Based only on what you typed above. A clinician may know more. These are questions to ask, not findings.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Source({ ok, quote }: { ok: boolean; quote?: string }) {
  return (
    <p className="mt-1 flex items-center gap-1.5 truncate font-mono text-[10.5px] text-navy-300">
      {ok ? <CheckCircle2 className="h-3 w-3 shrink-0 text-sano-300" aria-label="source line found in your text" /> : <AlertTriangle className="h-3 w-3 shrink-0 text-gold-400" aria-label="source line not found" />}
      <span className="truncate">“{quote?.replace(/\s+/g, " ")}”</span>
    </p>
  );
}
