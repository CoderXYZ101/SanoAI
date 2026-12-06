/**
 * Measures how well SanoAI's built-in (rule-based) reader extracts facts, on FICTIONAL reports with known right answers.
 *   npx tsx scripts/measure-extraction.ts        (writes submission/accuracy-results.json)
 *
 * Honest scope: the reports are generated here, in eleven layouts (five of them harder: abbreviations, odd unit case, range on the next line, dot leaders, and a scan that misreads some zeros as the letter O), with noise lines. They are not real patient
 * records, so this shows how the reader copes with layout variety, NOT how it performs on real-world scans or photos.
 * The AI-assisted reader (which needs a live model) is not measured here.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { extractWithRules } from "../src/ai/engines/rules";

// small seeded generator so the numbers are repeatable
let seed = 20261206;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

interface Analyte { key: string; name: string; unit: string; low: number | null; high: number | null; dp: number }
const ANALYTES: Analyte[] = [
  { key: "hemoglobin", name: "Haemoglobin", unit: "g/dL", low: 12, high: 15.5, dp: 1 },
  { key: "mcv", name: "MCV", unit: "fL", low: 80, high: 100, dp: 0 },
  { key: "ferritin", name: "Ferritin", unit: "ng/mL", low: 15, high: 150, dp: 0 },
  { key: "vitamin_b12", name: "Vitamin B12", unit: "pg/mL", low: 200, high: 900, dp: 0 },
  { key: "vitamin_d", name: "25-OH Vitamin D", unit: "ng/mL", low: 30, high: 100, dp: 0 },
  { key: "tsh", name: "TSH", unit: "mIU/L", low: 0.4, high: 4, dp: 2 },
  { key: "hba1c", name: "HbA1c", unit: "%", low: 4, high: 5.6, dp: 1 },
  { key: "fasting_glucose", name: "Fasting Glucose", unit: "mg/dL", low: 70, high: 100, dp: 0 },
  { key: "creatinine", name: "Creatinine", unit: "mg/dL", low: 0.6, high: 1.2, dp: 2 },
  { key: "ldl", name: "LDL Cholesterol", unit: "mg/dL", low: null, high: 100, dp: 0 },
  { key: "hdl", name: "HDL Cholesterol", unit: "mg/dL", low: 40, high: null, dp: 0 },
  { key: "triglycerides", name: "Triglycerides", unit: "mg/dL", low: null, high: 150, dp: 0 },
  { key: "calcium", name: "Calcium", unit: "mg/dL", low: 8.6, high: 10.2, dp: 1 },
  { key: "folate", name: "Folate", unit: "ng/mL", low: 3, high: 17, dp: 1 },
];

const fmt = (v: number, dp: number) => v.toFixed(dp);
const rangeText = (a: Analyte, sep: string) => (a.low !== null && a.high !== null ? `${a.low}${sep}${a.high}` : a.high !== null ? `<${a.high}` : `>${a.low}`);

type Truth = { key: string; value: number; flag: "low" | "high" | "normal" };
function makeValue(a: Analyte): Truth {
  const r = rnd();
  const lo = a.low ?? (a.high! * 0.5), hi = a.high ?? (a.low! * 2);
  let v: number;
  if (r < 0.34 && a.low !== null) v = lo * (0.45 + rnd() * 0.45);
  else if (r < 0.62 && a.high !== null) v = hi * (1.08 + rnd() * 0.9);
  else v = lo + (hi - lo) * (0.15 + rnd() * 0.7);
  const value = Number(fmt(v, a.dp));
  const flag = a.low !== null && value < a.low ? "low" : a.high !== null && value > a.high ? "high" : "normal";
  return { key: a.key, value, flag };
}

const LAYOUTS = ["columns", "colon", "rangeFirst", "pipes", "brackets", "flagWord", "abbrev", "unitCase", "nextLine", "dots", "ocr"] as const;
const ABBREV: Record<string, string> = { hemoglobin: "Hb", ferritin: "S. Ferritin", vitamin_b12: "Serum B12", vitamin_d: "Vit D (25 OH)", creatinine: "Sr. Creatinine", fasting_glucose: "FBS (Fasting Blood Sugar)", ldl: "LDL-C", hdl: "HDL-C", total_cholesterol: "Total Cholesterol", triglycerides: "S. Triglycerides", hba1c: "Glycosylated Hb (HbA1c)" };
function line(layout: (typeof LAYOUTS)[number], a: Analyte, t: Truth): string {
  const val = fmt(t.value, a.dp);
  const mark = t.flag === "low" ? "L" : t.flag === "high" ? "H" : "";
  switch (layout) {
    case "columns": return `${a.name.padEnd(22)}${val.padEnd(8)}${a.unit.padEnd(9)}(${rangeText(a, " - ")})   ${t.flag === "normal" ? "" : t.flag.toUpperCase()}`.trimEnd();
    case "colon": return `${a.name}: ${val} ${a.unit}   Ref: ${rangeText(a, "-")}${mark ? "  " + mark : ""}`;
    case "rangeFirst": return `${a.name.padEnd(22)}${val.padEnd(8)}${rangeText(a, " - ").padEnd(14)}${a.unit}${mark ? "   " + mark : ""}`;
    case "pipes": return `${a.name} | ${val} | ${a.unit} | ${rangeText(a, " - ")} | ${t.flag === "normal" ? "Normal" : t.flag === "low" ? "Low" : "High"}`;
    case "brackets": return `${a.name}   ${val} ${a.unit}   [${rangeText(a, "–")}]${mark ? " " + mark : ""}`;
    case "abbrev": return `${(ABBREV[a.key] ?? a.name).padEnd(26)}${val.padEnd(8)}${a.unit.replace("g/dL", "g%").padEnd(9)}${rangeText(a, "-")}   ${mark}`.trimEnd();
    case "unitCase": return `${a.name.toUpperCase().padEnd(22)}${val.padEnd(8)}${a.unit.toLowerCase().padEnd(9)}${rangeText(a, " - ")}  ${mark}`.trimEnd();
    case "nextLine": return `${a.name}  ${val} ${a.unit}
   Reference interval: ${rangeText(a, " - ")} ${mark}`.trimEnd();
    case "dots": return `${a.name} ${".".repeat(14)} ${val} ${a.unit} ${rangeText(a, " - ")} ${mark}`.trimEnd();
    // a scan misreads some zeros as the letter O in about one value in three (kept deterministic through the seed)
    case "ocr": return `${a.name.padEnd(22)}${(rnd() < 0.35 ? (val.includes("0") ? val.replace("0", "O") : val.replace("1", "l")) : val).padEnd(8)}${a.unit.padEnd(9)}(${rangeText(a, " - ")})   ${mark}`.trimEnd();
    case "flagWord": return `${a.name}  ${val}  ${a.unit}  ${rangeText(a, " to ")}  ${t.flag === "normal" ? "NORMAL" : t.flag.toUpperCase()}`;
  }
}

const NOISE = ["CITY DEMO DIAGNOSTICS, Plot 12, Sector 4, Pune 411001", "Phone: 020 5555 0147    Sample ID: 20261118-045", "Page 1 of 2", "Patient: Sample Person    Age/Sex: 46 / F", "Referred by: Dr. A. Example (General Medicine)", "Sample collected: 18 November 2026", "Report date: 19 November 2026", "Method: automated analyser. Results relate only to the sample tested.", "*** End of report ***"];

interface Doc { text: string; truth: Truth[] }
function makeLabReport(i: number): Doc {
  const layout = LAYOUTS[i % LAYOUTS.length];
  const n = 6 + Math.floor(rnd() * 5);
  const chosen = [...ANALYTES].sort(() => rnd() - 0.5).slice(0, n);
  const truth = chosen.map(makeValue);
  const body = chosen.map((a, k) => line(layout, a, truth[k]));
  return { text: [NOISE[0], NOISE[1], NOISE[3], NOISE[4], NOISE[5], NOISE[6], "", ...body.slice(0, 3), NOISE[2], ...body.slice(3), "", NOISE[7], NOISE[8]].join("\n"), truth };
}

// ── medicines and symptoms ──
const MEDS = [["Metformin", "500 mg"], ["Atorvastatin", "10 mg"], ["Levothyroxine", "50 mcg"], ["Amlodipine", "5 mg"], ["Pantoprazole", "40 mg"], ["Ferrous sulphate", "200 mg"]] as const;
const MED_FORMS = [(n: string, d: string) => `Tab. ${n} ${d} once daily`, (n: string, d: string) => `Rx: ${n} ${d} twice daily after meals`, (n: string, d: string) => `${n} ${d} - 1 tablet at night`];

function evaluate() {
  const docs = Array.from({ length: 36 }, (_, i) => ({ id: `lab-${i}`, ...makeLabReport(i) }));
  let expected = 0, found = 0, flagRight = 0, spurious = 0, extracted = 0;
  const misses: string[] = [];
  const perLayout: Record<string, { expected: number; found: number }> = {};
  docs.forEach((d, i) => {
    const layout = LAYOUTS[i % LAYOUTS.length];
    perLayout[layout] ??= { expected: 0, found: 0 };
    const res = extractWithRules({ id: d.id, docType: "lab_report", title: "report", text: d.text });
    const values = res.events.flatMap((e) => e.values).filter((v) => v.canonical);
    extracted += values.length;
    for (const t of d.truth) {
      expected++; perLayout[layout].expected++;
      const hit = values.find((v) => v.canonical === t.key && v.value !== null && Math.abs(v.value - t.value) < 1e-6);
      if (hit) {
        found++; perLayout[layout].found++;
        const gotFlag = hit.flag === "unknown" ? "normal" : hit.flag;
        if (gotFlag === t.flag) flagRight++;
        else misses.push(`${layout}: ${t.key} ${t.value} flagged ${hit.flag}, expected ${t.flag}`);
      } else misses.push(`${layout}: ${t.key} ${t.value} not read`);
    }
    spurious += values.filter((v) => !d.truth.some((t) => t.key === v.canonical)).length;
  });

  // medicines: 18 prescription lines in three formats
  let medExpected = 0, medFound = 0; const medMiss: string[] = [];
  for (let k = 0; k < 18; k++) {
    const [n, d] = MEDS[k % MEDS.length];
    const text = `Dr. A. Example\nDate: 19 November 2026\n${MED_FORMS[k % 3](n, d)}\n`;
    const res = extractWithRules({ id: `rx-${k}`, docType: "prescription", title: "rx", text });
    medExpected++;
    if (res.events.some((e) => e.category === "medication" && e.medication && e.medication.name.toLowerCase().includes(n.split(" ")[0].toLowerCase()))) medFound++; else medMiss.push(text.split("\n")[2]);
  }

  // symptoms: 6 present, 6 denied
  const present = ["Complains of fatigue for two weeks.", "Patient reports headache and dizziness.", "Presenting with persistent cough.", "C/o joint pain since last month.", "Has been feeling breathless on stairs.", "Reports hair fall and tiredness."];
  const denied = ["Denies chest pain.", "No fever or cough reported.", "Denies headache.", "No history of dizziness.", "Denies shortness of breath.", "Negative for joint pain."];
  const hasSymptom = (t: string) => extractWithRules({ id: "n", docType: "consultation", title: "note", text: `Clinic note\nDate: 19 November 2026\n${t}\n` }).events.some((e) => e.category === "symptom");
  const symFound = present.filter(hasSymptom).length; const symMiss = present.filter((t) => !hasSymptom(t));
  const falseSym = denied.filter(hasSymptom).length;
  return { docs: docs.length, expected, found, flagRight, extracted, spurious, misses, perLayout, medExpected, medFound, medMiss, symMiss, symTotal: present.length, symFound, deniedTotal: denied.length, falseSym };
}

const r = evaluate();
const pct = (a: number, b: number) => (b ? Math.round((1000 * a) / b) / 10 : 0);
const out = {
  note: "Fictional generated reports in eleven layouts; rule-based reader only; not real-world accuracy.",
  labReports: r.docs,
  labValuesExpected: r.expected,
  labValuesRead: r.found,
  labValueRecallPct: pct(r.found, r.expected),
  flagCorrectOfReadPct: pct(r.flagRight, r.found),
  spuriousValues: r.spurious,
  precisionPct: pct(r.extracted - r.spurious, r.extracted),
  perLayout: Object.fromEntries(Object.entries(r.perLayout).map(([k, v]) => [k, `${v.found}/${v.expected}`])),
  medicinesFound: `${r.medFound}/${r.medExpected}`,
  symptomsFound: `${r.symFound}/${r.symTotal}`,
  deniedSymptomsWronglyExtracted: `${r.falseSym}/${r.deniedTotal}`,
  medicineMisses: r.medMiss,
  symptomMisses: r.symMiss,
  firstMisses: r.misses.slice(0, 25),
};
console.log(JSON.stringify(out, null, 2));
mkdirSync("submission", { recursive: true });
writeFileSync("submission/accuracy-results.json", JSON.stringify(out, null, 2));
