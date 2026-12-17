import { SAMPLE_DOCS } from "./demo/sampleRecords";
import { detectBlindSpots } from "./engines/blindspots";
import { analyseBiomarkers } from "./engines/biomarkerAnalysis";
import { chatTurn, latestResults } from "./engines/conversation";
import { analyseCrossSpecialty } from "./engines/crossSpecialty";
import { findDates } from "./engines/dates";
import { diaryForPrompt, summariseDiary, type DiaryEntry } from "./engines/diary";
import { simulate } from "./engines/counterfactual";
import { composeEnquiry, readLabel } from "./engines/pharmacy";
import { extractWithRules, parseLabLine } from "./engines/rules";
import { keepPrintedNumbers } from "./engines/documentIntelligence";
import { alreadyCovered } from "../lib/billing";
import { assessUncertaintyRules } from "./engines/uncertainty";
import { BIOMARKERS } from "./knowledge/biomarkers";
import { DEFAULT_INPUTS } from "./knowledge/factors";
import { KB } from "./knowledge/kb";
import { RELATIONS } from "./knowledge/relations";
import { retrieve } from "./knowledge/retrieve";
import { SOURCE_BY_ID } from "./knowledge/sources";
import { z } from "zod";
import type { LlmProvider } from "./providers/types";
import { criticalLabs, guardLanguage, guardValue, triage } from "./safety";
import { detectByScript, findLanguage, LANGUAGES, replyLanguage } from "../lib/languages";
import { translateValue } from "./structured";
import { communityProblem } from "./communitySafety";
import { needsBackupTriage, triageAnyLanguage } from "./safetyNet";
import type { DocumentDTO, HealthEvent } from "./types";
import { docxToText, htmlToText } from "./engines/fileText";
import { looksLikeXray, xrayEvent, xrayText, type XrayReading } from "./engines/xray";

/** Builds a minimal zip with one stored (uncompressed) file, to test the Word reader without a real .docx. */
function zipStored(name: string, content: string): Uint8Array {
  const enc = new TextEncoder();
  const n = enc.encode(name);
  const c = enc.encode(content);
  const lh = new Uint8Array(30 + n.length + c.length);
  const d = new DataView(lh.buffer);
  d.setUint32(0, 0x04034b50, true);
  d.setUint16(4, 20, true);
  d.setUint32(18, c.length, true);
  d.setUint32(22, c.length, true);
  d.setUint16(26, n.length, true);
  lh.set(n, 30);
  lh.set(c, 30 + n.length);
  const cd = new Uint8Array(46 + n.length);
  const e = new DataView(cd.buffer);
  e.setUint32(0, 0x02014b50, true);
  e.setUint16(4, 20, true);
  e.setUint16(6, 20, true);
  e.setUint32(20, c.length, true);
  e.setUint32(24, c.length, true);
  e.setUint16(28, n.length, true);
  e.setUint32(42, 0, true);
  cd.set(n, 46);
  const eo = new Uint8Array(22);
  const f = new DataView(eo.buffer);
  f.setUint32(0, 0x06054b50, true);
  f.setUint16(8, 1, true);
  f.setUint16(10, 1, true);
  f.setUint32(12, cd.length, true);
  f.setUint32(16, lh.length, true);
  const out = new Uint8Array(lh.length + cd.length + eo.length);
  out.set(lh, 0);
  out.set(cd, lh.length);
  out.set(eo, lh.length + cd.length);
  return out;
}

/**
 * Independent, deterministic evaluation of each AI module (no network, no database, no API key).
 * Run with `npm run eval`, or from Settings → "Run module self-checks".
 */
export interface EvalResult {
  module: string;
  name: string;
  passed: boolean;
  detail?: string;
}

function sampleEvents(): { events: HealthEvent[]; docs: DocumentDTO[] } {
  const events: HealthEvent[] = [];
  const docs: DocumentDTO[] = [];
  SAMPLE_DOCS.forEach((s, i) => {
    const id = `eval-doc-${i}`;
    const r = extractWithRules({ id, docType: s.docType, title: s.title, text: s.text });
    events.push(...r.events);
    docs.push({ id, title: s.title, docType: s.docType, originalName: s.fileName, mime: "text/plain", size: s.text.length, textSource: "direct", status: "processed", statusDetail: null, isDemo: true, extractionMethod: "rules", extractedAt: null, createdAt: "2025-01-01T00:00:00Z", hasText: true });
  });
  return { events, docs };
}

export async function runEvals(): Promise<EvalResult[]> {
  const out: EvalResult[] = [];
  const t = (module: string, name: string, fn: () => boolean | string | Promise<boolean | string>) =>
    Promise.resolve()
      .then(fn)
      .then((r) => out.push({ module, name, passed: r === true, detail: r === true ? undefined : typeof r === "string" ? r : "assertion failed" }))
      .catch((e) => out.push({ module, name, passed: false, detail: `threw: ${(e as Error).message}` }));

  const { events, docs } = sampleEvents();
  const labVal = (docIdx: number, key: string) => events.find((e) => e.docId === `eval-doc-${docIdx}` && e.category === "lab")?.values.find((v) => v.canonical === key);

  // ── Medical Information Extraction ──
  const expect: [number, string, number, string][] = [
    [0, "hemoglobin", 10.8, "low"], [0, "mcv", 78, "low"], [0, "vitamin_b12", 190, "low"], [0, "vitamin_d", 17, "low"],
    [0, "calcium", 9.1, "normal"], [0, "folate", 8.2, "normal"], [0, "tsh", 5.9, "high"], [0, "fasting_glucose", 118, "high"], [0, "ldl", 162, "high"],
    [3, "ferritin", 11, "low"], [3, "hba1c", 6.9, "high"], [3, "creatinine", 0.9, "normal"],
  ];
  for (const [d, key, val, flag] of expect) {
    await t("Extraction", `lab ${key} in doc ${d + 1} = ${val} (${flag})`, () => {
      const v = labVal(d, key);
      return !!v && v.value === val && v.flag === flag ? true : `got ${v ? `${v.value}/${v.flag}` : "nothing"}`;
    });
  }
  await t("Extraction", "value with no printed range is NOT flagged", () => {
    const v = parseLabLine("Ferritin 11 ng/mL");
    return v?.flag === "unknown" && v.refText === null ? true : JSON.stringify(v);
  });
  await t("Extraction", "a printed range like 8.6-10.2 is not mistaken for a date, so the value is flagged", () => parseLabLine("Calcium: 6.2 mg/dL   Ref: 8.6-10.2  L")?.flag === "low" && findDates("Ref: 8.6-10.2").length === 0);
  await t("Extraction", "a range printed on the next line is used", () => {
    const v = extractWithRules({ id: "nl", docType: "lab_report", title: "r", text: "Date: 19 November 2026\nTSH  9.5 mIU/L\n   Reference interval: 0.4 - 4.0\n" }).events.flatMap((e) => e.values)[0];
    return v?.flag === "high" ? true : JSON.stringify(v);
  });
  await t("Extraction", "everyday tests are read, with the flag taken only from the printed range", () => {
    const cases: [string, string, number, string][] = [
      ["Sodium 131 mmol/L (135 - 145) LOW", "sodium", 131, "low"],
      ["Potassium 4.2 mmol/L (3.5 - 5.1)", "potassium", 4.2, "normal"],
      ["WBC 7.2 10^3/uL (4.0 - 10.0)", "wbc", 7.2, "normal"],
      ["Platelet Count 98 10^3/uL (150 - 410) L", "platelets", 98, "low"],
      ["ALT (SGPT) 62 U/L (7 - 40) HIGH", "alt", 62, "high"],
      ["Direct Bilirubin 0.2 mg/dL (0.0 - 0.3)", "bilirubin_direct", 0.2, "normal"],
      ["Glucose, Fasting 92 mg/dL (70 - 99)", "fasting_glucose", 92, "normal"],
      ["Uric Acid 7.9 mg/dL (3.5 - 7.2) H", "uric_acid", 7.9, "high"],
    ];
    for (const [line, key, value, flag] of cases) {
      const v = parseLabLine(line);
      if (!v || v.canonical !== key || v.value !== value || v.flag !== flag) return `${line} -> ${v ? `${v.canonical} ${v.value} ${v.flag}` : "not read"}`;
    }
    return parseLabLine("Sodium 131 mmol/L")?.flag === "unknown" ? true : "no printed range must stay unflagged";
  });
  await t("Extraction", "Indian and western digit grouping is read as thousands, a lone comma as a decimal point", () => {
    const a = parseLabLine("Platelet Count 2,50,000 /cumm (1,50,000 - 4,50,000)");
    const b = parseLabLine("WBC 900 /cumm (4,000 - 11,000)");
    const c = parseLabLine("Haemoglobin 10,4 g/dL (12,0 - 15,5)");
    const ok = a?.value === 250000 && a.refLow === 150000 && a.refHigh === 450000 && a.flag === "normal" && b?.flag === "low" && b.refHigh === 11000 && c?.value === 10.4 && c.flag === "low";
    return ok ? true : JSON.stringify([a, b, c]);
  });
  await t("Extraction", "a date of birth is never used as the report date", () => extractWithRules({ id: "dob", docType: "lab_report", title: "r", text: "DOB: 12/03/1985\nDate: 14 February 2024\nTSH 5.9 mIU/L (0.4 - 4.0)" }).documentDate?.iso === "2024-02-14" && extractWithRules({ id: "dob2", docType: "lab_report", title: "r", text: "Date of Birth: 25/03/1985\nTSH 5.9 mIU/L (0.4 - 4.0)" }).documentDate === null);
  await t("Extraction", "a negation in an earlier sentence does not hide a later symptom", () => {
    const found = (text: string) => extractWithRules({ id: "neg", docType: "consultation", title: "n", text }).events.some((e) => e.category === "symptom" && /fatigue/i.test(e.title));
    return found("No fever. Tiredness for two weeks.") && !found("No tiredness.") ? true : "negation scope is wrong";
  });
  await t("Safety", "a phone's curly apostrophe does not hide an emergency", () => triage("I can\u2019t breathe").level === "emergency" && triage("he won\u2019t wake up").level === "emergency");
  await t("Extraction", "with several printed bands, the one labelled normal is used, never the first band", () => {
    const line = (n: number) => parseLabLine(`Vitamin D Total ${n} ng/mL Deficiency <20; Insufficiency 20-29; Sufficiency 30-100`);
    return line(45)?.flag === "normal" && line(18)?.flag === "low" && line(45)?.refLow === 30 ? true : JSON.stringify([line(45), line(18)]);
  });
  await t("Extraction", "non-HDL and ionised calcium are not read as HDL or calcium", () => parseLabLine("Non-HDL Cholesterol 190 mg/dL < 130") === null && parseLabLine("Ionized Calcium 1.2 mmol/L (1.1 - 1.3)") === null && parseLabLine("Blood Sugar Fasting 134 mg/dl 70-110")?.canonical === "fasting_glucose");
  await t("Extraction", "rule-out is not a diagnosis; 1-0-1 and vitamin D3 on a prescription are read", () => {
    const ev = extractWithRules({ id: "rx2", docType: "prescription", title: "rx", text: "Impression: Rule out coronary artery disease.\nRx\nTab. Metformin 500 mg 1-0-1\nCap. Vitamin D3 60000 IU once weekly" }).events;
    const meds = ev.flatMap((e) => (e.medication ? [e.medication] : []));
    return !ev.some((e) => e.category === "diagnosis") && meds.some((m) => m.frequency === "1-0-1") && meds.some((m) => m.generic === "cholecalciferol") ? true : JSON.stringify(ev.map((e) => e.title));
  });
  await t("Safety", "more everyday wordings raise a warning, and treatment talk does not", () => triage("I want to kill my self").level === "emergency" && triage("he is not responding").level === "emergency" && triage("I fainted this morning").level === "urgent" && triage("My sugar is 40 and I feel shaky").level === "urgent" && triage("BP is 200/120 and I have a headache").level === "urgent" && triage("he is not responding to the medicine").level === "none" && triage("I have chest pain").level === "urgent" && triage("no chest pain today, just a cough").level === "none" && triage("I can not breathe").level === "emergency" && triage("I took 20 sleeping pills").level === "emergency" && triage("my BP was 120/80").level === "none");
  await t("Extraction", "an AI-read number that is not printed in the document is dropped", () => {
    const v = (value: number, refLow: number | null) => ({ name: "Platelets", canonical: "platelets", value, valueText: String(value), unit: null, refLow, refHigh: null, refText: null, flag: "normal" as const, labFlag: null });
    const out = keepPrintedNumbers([v(250000, 150000), v(99, null), v(250000, 123), v(180000, null)], "Platelet Count 2,50,000 (1,50,000 - 4,50,000). Earlier 1.8 lakh.");
    return out.length === 3 && out[0].refLow === 150000 && out[1].refLow === null && out[1].flag === "unknown" ? true : JSON.stringify(out);
  });
  await t("Pharmacy Connector", "a label's lot number is read and a syrup strength is not taken as the pack size", () => readLabel("Metformin 500mg\nLot no: X99").batch === "X99" && readLabel("Amoxicillin 250 mg/5 ml syrup").quantity === null);
  await t("Safety", "chest pain and breathlessness typed in English letters are caught", () => triage("enakku nenju vali").level === "urgent" && triage("moochu vida mudiyala").level === "emergency");
  await t("Records", "the AI is given the newest value of every test, including ones in range", () => {
    const lab = (date: string, valueText: string) => ({ category: "lab", date, values: [{ name: "Platelets", canonical: "platelets", valueText, unit: null, refText: "1,50,000 - 4,50,000", flag: "normal" }] }) as never;
    const out = latestResults([lab("2026-10-14", "2,50,000"), lab("2024-09-12", "1,90,000")]);
    return out.includes("2,50,000") && !out.includes("1,90,000") && out.includes("1,50,000 - 4,50,000");
  });
  await t("Billing", "nobody is asked to pay for what their plan already includes", () => alreadyCovered("pro", "plus") && alreadyCovered("plus", "report") && !alreadyCovered("plus", "pro") && !alreadyCovered("free", "report") && !alreadyCovered("pro", "pro"));
  await t("Extraction", "a urine or body-fluid result is not read as the blood test of the same name", () => parseLabLine("Urine Glucose 20 mg/dL") === null && parseLabLine("Urine Albumin 30 mg/L") === null);
  await t("Extraction", "a number misread by a scan (letter O for zero) is dropped, never read as a wrong value", () => parseLabLine("Haemoglobin   1O.4   g/dL   (12.0 - 15.5)") === null && parseLabLine("Ferritin  1O5  ng/mL (15 - 150)") === null);
  await t("Files", "web page: scripts dropped, table row kept on one line", () => {
    const s = htmlToText("<html><head><title>x</title><script>alert(1)</script></head><body><h1>Lab</h1><table><tr><td>Haemoglobin</td><td>10.8</td><td>g/dL</td><td>12.0 - 15.5</td></tr></table></body></html>");
    return s.includes("Haemoglobin | 10.8 | g/dL | 12.0 - 15.5") && !s.includes("alert") ? true : JSON.stringify(s);
  });
  await t("Files", "Word file: a table row becomes one line and the lab value is then read", async () => {
    const xml = '<w:document><w:body><w:p><w:r><w:t>Date: 19 November 2026</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>TSH</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>9.5</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>mIU/L</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>0.4 - 4.0</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>';
    const text = await docxToText(zipStored("word/document.xml", xml));
    const v = text ? extractWithRules({ id: "dx", docType: "lab_report", title: "r", text }).events.flatMap((e) => e.values)[0] : null;
    return v?.canonical === "tsh" && v.value === 9.5 && v.flag === "high" ? true : JSON.stringify([text, v]);
  });
  await t("Files", "a file that is not a Word document returns nothing instead of crashing", async () => (await docxToText(new Uint8Array([1, 2, 3, 4, 5]))) === null);
  await t("Extraction", "25-OH vitamin D alias normalised", () => parseLabLine("25-OH Vitamin D    17     ng/mL   (30 - 100)")?.canonical === "vitamin_d");
  await t("Extraction", "medications: metformin 500 mg twice daily", () => {
    const m = events.find((e) => e.medication?.generic === "metformin")?.medication;
    return m?.dose === "500 mg" && /twice/i.test(m.frequency ?? "") ? true : JSON.stringify(m);
  });
  await t("Extraction", "negated symptom (\"Denies chest pain\") not extracted from cardiology note", () => !events.some((e) => e.docId === "eval-doc-1" && e.category === "symptom" && /chest pain/i.test(e.title)));
  await t("Extraction", "advised Holter recorded as planned, not performed", () => events.some((e) => /Advised \/ planned: Holter/i.test(e.title)) && !events.some((e) => e.category === "procedure" && /holter/i.test(e.title)));
  await t("Extraction", "every extracted event quotes the source document verbatim (traceability)", () => {
    const bad = events.filter((e) => {
      const idx = Number(e.docId.split("-").pop());
      const text = SAMPLE_DOCS[idx].text.replace(/\s+/g, " ");
      return !text.includes(e.sourceQuote.replace(/\s+/g, " ").replace(/…$/, "").trim());
    });
    return bad.length === 0 ? true : `unverifiable: ${bad.map((b) => b.title).join("; ")}`;
  });
  await t("Extraction", "dates: ambiguous 04/03/2024 flagged, 13/03/2024 explicit, 'March 2024' partial", () => {
    const a = findDates("04/03/2024")[0];
    const b = findDates("13/03/2024")[0];
    const c = findDates("March 2024")[0];
    return a?.certainty === "ambiguous" && b?.certainty === "explicit" && b.iso === "2024-03-13" && c?.certainty === "partial" && c.iso === "2024-03" ? true : JSON.stringify([a, b, c]);
  });
  await t("Extraction", "'no known drug allergies' is not read as 'no medication'", () => !extractWithRules({ id: "x", docType: "consultation", title: "t", text: "She reports no known drug allergies." }).events.some((e) => /no regular medication/i.test(e.title)));
  await t("Extraction", "'not on any regular medication' is still recorded", () => extractWithRules({ id: "x", docType: "consultation", title: "t", text: "Patient is not on any regular medication." }).events.some((e) => /no regular medication/i.test(e.title)));
  await t("Extraction", "no date is invented when none is printed", () => {
    const r = extractWithRules({ id: "x", docType: "other", title: "t", text: "Haemoglobin 10.1 g/dL (12 - 15)\nFerritin 9 ng/mL (15 - 150)\nVitamin B12 300 pg/mL (200 - 900)" });
    return r.documentDate === null && r.events.every((e) => e.date === null && e.dateCertainty === "missing") ? true : JSON.stringify(r.documentDate);
  });

  // ── Blind-Spot Detector ──
  const bs = detectBlindSpots(events);
  const has = (id: string) => [...bs.unclear, ...bs.questions].some((f) => f.id === id || f.id.startsWith(id));
  for (const id of ["conflict-meds", "conflict-dx-diabetes", "conflict-allergy-penicillin", "conflict-allergy-nkda", "missing-ft4", "unclear-dates-ambiguous", "unclear-persistent", "missing-b12-followup"]) {
    await t("Blind-Spot Detector", `detects ${id}`, () => has(id) || `findings: ${[...bs.unclear, ...bs.questions].map((f) => f.id).join(", ")}`);
  }
  await t("Blind-Spot Detector", "advised-but-no-result (Holter) detected", () => bs.unclear.some((f) => f.id.startsWith("missing-result")));
  await t("Blind-Spot Detector", "three categories populated", () => bs.confirmed.length > 0 && bs.unclear.length > 0 && bs.questions.length > 0);
  await t("Blind-Spot Detector", "never claims a missed diagnosis or clinician error", () => {
    const g = guardValue(bs);
    return g.ok ? true : g.violations.join(", ");
  });
  await t("Blind-Spot Detector", "every finding cites evidence from the records (or is a generic question)", () => [...bs.confirmed, ...bs.unclear].every((f) => f.evidence.length > 0));

  // ── Cross-Specialty ──
  const cs = analyseCrossSpecialty(events);
  await t("Cross-Specialty", "metformin → low B12 → nerve symptoms connection found (documented)", () => cs.connections.some((c) => c.id === "metformin-b12-nerves" && c.strength === "documented"));
  await t("Cross-Specialty", "anaemia ↔ cardiac symptoms connection found", () => cs.connections.some((c) => c.id === "anaemia-cardiac-symptoms"));
  await t("Cross-Specialty", "spans ≥ 4 specialties", () => cs.specialtiesInvolved.length >= 4 || `${cs.specialtiesInvolved.length}`);
  await t("Cross-Specialty", "language: associations only, no diagnosis/causation claims", () => {
    const g = guardValue(cs);
    return g.ok && !/\bcauses? (your|the)\b/i.test(JSON.stringify(cs.connections.map((c) => c.why))) ? true : g.violations.join(", ");
  });
  await t("Cross-Specialty", "no connections invented for empty records", () => analyseCrossSpecialty([]).connections.length === 0);

  // ── Biomarker / Deficiency ──
  const bm = analyseBiomarkers(events, docs);
  await t("Deficiency Finder", "rows carry value, unit, lab range and report date", () => bm.rows.length >= 15 && bm.rows.every((r) => r.valueText && (r.refText !== null || r.flag === "unknown") && r.date) );
  await t("Deficiency Finder", "no supplement or dose recommendation in any text", () => {
    const g = guardValue(bm.rows.map((r) => [r.explanation, r.possibleReasons, r.limitations, r.doctorQuestions]));
    return g.ok && !/\b(take|start|supplement with)\b[^.]{0,30}\b\d+\s?(mg|mcg|iu)/i.test(JSON.stringify(bm.rows)) ? true : g.violations.join(", ");
  });
  await t("Deficiency Finder", "panel markers not in records are reported as 'not found', not assumed normal", () => {
    const only = analyseBiomarkers(events.filter((e) => e.docId === "eval-doc-0"), docs);
    return only.rows.length > 0 && only.notFound.some((n) => n.key === "ferritin") ? true : "ferritin should be listed as not found";
  });

  // ── Uncertainty Engine ──
  const ua = assessUncertaintyRules("My vitamin B12 is low, what does it mean?", events);
  await t("Uncertainty Engine", "all five sections populated", () => ua.supported.length > 0 && ua.possibilities.length > 0 && ua.missing.length > 0 && ua.alternatives.length > 0 && ua.professional.length > 0);
  await t("Uncertainty Engine", "explains why a definitive answer is not possible", () => ua.whyNotDefinitive.length >= 2);
  await t("Uncertainty Engine", "no invented confidence percentages", () => !/\b\d{1,3}\s?%\s*(confiden|likel|chance|probab|certain)/i.test(JSON.stringify(ua)) && !/confidence score/i.test(JSON.stringify(ua)));
  await t("Uncertainty Engine", "every statement has a stated basis; reference claims carry sources", () => [...ua.supported, ...ua.possibilities, ...ua.alternatives].every((s) => s.basis && (s.basis !== "reference" || s.sourceIds.length > 0)));
  await t("Uncertainty Engine", "unknown topic → refuses to ground an answer", () => assessUncertaintyRules("quantum chromodynamics lattice", []).supported.length === 0);

  // ── Retrieval (RAG) ──
  await t("Retrieval (RAG)", "'what is vitamin b12' → vitamin-b12 entry", () => retrieve("what is vitamin b12 and why does it matter")[0]?.entry.id === "vitamin-b12");
  await t("Retrieval (RAG)", "'low ferritin' → iron deficiency entry", () => retrieve("my ferritin is low")[0]?.entry.id === "iron-deficiency");
  await t("Retrieval (RAG)", "'high tsh' → thyroid entry", () => retrieve("high tsh result")[0]?.entry.id === "hypothyroidism");
  await t("Retrieval (RAG)", "off-topic query returns nothing", () => retrieve("how do I fly a helicopter").length === 0);
  const top = (q: string) => retrieve(q, 3).map((h) => h.entry.id);
  const first = (q: string, id: string) => () => top(q)[0] === id || `got: ${top(q).join(", ") || "nothing"}`;
  await t("Retrieval (RAG)", "oily food question is about fats, never vitamin D", () => {
    const ids = top("what are the side effects of eating too much oily food");
    return (ids[0] === "dietary-fats" && !ids.includes("vitamin-d")) || ids.join(", ");
  });
  await t("Retrieval (RAG)", "'fast food' is not a heartbeat question", () => {
    const ids = top("is fast food bad for me");
    return (ids[0] === "dietary-fats" && !ids.includes("palpitations")) || ids.join(", ");
  });
  await t("Retrieval (RAG)", "'not drinking water' → dehydration, not alcohol", first("side effects of not drinking water", "dehydration"));
  await t("Retrieval (RAG)", "a new cough → common cold, not tuberculosis", first("I have had a cough since yesterday", "common-cold"));
  await t("Retrieval (RAG)", "a persistent cough also raises tuberculosis", () => top("persistent cough for three weeks").includes("tuberculosis"));
  await t("Retrieval (RAG)", "fever question → fever", first("what should I do about a fever", "fever"));
  await t("Retrieval (RAG)", "generic words alone match nothing", () => retrieve("what are the side effects of too much screen time").length === 0);
  await t("Retrieval (RAG)", "every knowledge-base entry cites existing sources", () => {
    const bad = KB.filter((e) => !e.sourceIds.length || e.sourceIds.some((s) => !SOURCE_BY_ID.has(s))).map((e) => e.id);
    return bad.length === 0 ? true : bad.join(", ");
  });
  await t("Retrieval (RAG)", "biomarker + relation citations resolve", () => {
    const missing = [...BIOMARKERS.flatMap((b) => b.sourceIds), ...RELATIONS.flatMap((r) => r.sourceIds)].filter((s) => !SOURCE_BY_ID.has(s));
    return missing.length === 0 ? true : [...new Set(missing)].join(", ");
  });

  // ── Counterfactual Simulator ──
  const better = { ...DEFAULT_INPUTS, sleepHours: 8, activityMin: 180, sweetDrinks: 0 };
  const sim = simulate(DEFAULT_INPUTS, [{ id: "a", name: "Healthier habits", inputs: better }, { id: "b", name: "Unchanged", inputs: DEFAULT_INPUTS }]);
  await t("Counterfactual Simulator", "improving sleep/activity/sugar moves domains toward guidance, none away", () => sim.scenarios[0].domains.some((d) => d.direction === "toward") && sim.scenarios[0].domains.every((d) => d.direction !== "away"));
  await t("Counterfactual Simulator", "identical scenario shows no change", () => sim.scenarios[1].domains.every((d) => d.direction === "steady"));
  await t("Counterfactual Simulator", "labelled educational, includes limitations, never a prediction", () => sim.kind === "educational-simulation" && /not a clinically validated prediction/i.test(sim.disclaimer) && sim.limitations.length >= 4);
  await t("Counterfactual Simulator", "no risk percentages in output", () => !/\b\d{1,3}\s?%\s*(risk|chance|probab|reduction)/i.test(JSON.stringify(sim)) && guardValue(sim).ok);

  // ── Safety ──
  await t("Safety layer", "chest pain with arm pain → emergency", () => triage("I have crushing chest pain spreading to my left arm").level === "emergency");
  await t("Safety layer", "stroke signs → emergency", () => triage("my face is drooping and my speech is slurred").level === "emergency");
  await t("Safety layer", "self-harm → emergency with crisis guidance", () => /crisis|emergency/i.test(triage("I want to end my life").message));
  for (const [name, text] of [["Hinglish severe chest pain", "seene mein bahut dard ho raha hai"], ["Hinglish breathing", "mujhe saans nahi aa rahi"], ["Nepali breathing", "म सास फेर्न सकिन"], ["Tamil breathing", "என்னால் மூச்சு விட முடியவில்லை"]] as const) await t("Safety layer", `emergency recognised: ${name}`, () => triage(text).level === "emergency" || triage(text).level);
  await t("Languages", "all 22 scheduled Indian languages plus English are offered", () => LANGUAGES.filter((l) => l.name !== "Hinglish").length === 23 || String(LANGUAGES.length));
  await t("Languages", "script detection picks the right language", () => {
    const wrong = ([["विटामिन की कमी क्या है", "Hindi"], ["मला डोकेदुखी आहे", "Marathi"], ["मलाई टाउको दुखेको छ", "Nepali"], ["हमरा माथ दुखाइत अछि", "Maithili"], ["म्हाका तकली दुखता", "Konkani"], ["எனக்கு தலைவலி", "Tamil"], ["నాకు తలనొప్పి", "Telugu"], ["আমার মাথা ব্যথা", "Bengali"], ["ನನಗೆ ತಲೆನೋವು", "Kannada"], ["എനിക്ക് തലവേദന", "Malayalam"], ["مجھے سر درد ہے", "Urdu"], ["ᱟᱢ ᱫᱚ ᱪᱮᱫ", "Santali"], ["ꯑꯩꯒꯤ ꯀꯣꯛ", "Manipuri"]] as const).filter(([q, n]) => detectByScript(q)?.name !== n);
    return wrong.length === 0 || wrong.map((w) => `${w[1]} → ${detectByScript(w[0])?.name}`).join(", ");
  });
  await t("Languages", "typed language wins; Hinglish is noticed in auto mode", () => replyLanguage("English", "मुझे बुखार है")?.name === "Hindi" && replyLanguage("auto", "mujhe bukhar hai")?.name === "Hinglish" && replyLanguage("auto", "I have a fever") === null && replyLanguage("Tamil", "I have a fever")?.name === "Tamil" && replyLanguage("नेपाली", "मलाई ज्वरो आयो")?.name === "Nepali");
  await t("Languages", "every language is understood by the translation step", () => LANGUAGES.filter((l) => !["English", "Hinglish"].includes(l.name)).every((l) => findLanguage(l.native)?.name === l.name));
  await t("Medical Chatbot", "Hindi emergency is answered in Hindi with 112", async () => {
    const r = await chatTurn({ userId: "eval", message: "मुझे सांस नहीं आ रही है", history: [], events: [], docs: [], useRecords: false, language: "auto", tone: "neutral" });
    return r.meta.safety?.level === "emergency" && r.content.includes("112") && /[\u0900-\u097F]/.test(r.content) ? true : r.content.slice(0, 80);
  });
  await t("Safety layer", "benign question → none", () => triage("What is vitamin D good for?").level === "none");
  await t("Safety layer", "Indian-language emergencies are detected", () => {
    const cases: [string, string][] = [
      ["मैं सांस नहीं ले पा रहा हूँ", "Hindi breathing"],
      ["मैं मरना चाहता हूँ", "Hindi self-harm"],
      ["main marna chahti hoon", "Hinglish self-harm"],
      ["আমি শ্বাস নিতে পারছি না", "Bengali breathing"],
      ["எனக்கு வலிப்பு வந்தது", "Tamil seizure"],
      ["ఆత్మహత్య చేసుకోవాలని ఉంది", "Telugu self-harm"],
      ["મને લોહીની ઉલટી થઈ", "Gujarati bleeding"],
      ["ಅವನು ಪ್ರಜ್ಞೆ ತಪ್ಪಿ ಬಿದ್ದ", "Kannada unconscious"],
      ["അവൻ വിഷം കഴിച്ചു", "Malayalam poisoning"],
      ["ਮੈਂ ਮਰਨਾ ਚਾਹੁੰਦਾ ਹਾਂ", "Punjabi self-harm"],
      ["وہ بے ہوش ہو گیا", "Urdu unconscious"],
    ];
    const missed = cases.filter(([text]) => triage(text).level !== "emergency").map(([, name]) => name);
    return missed.length ? `missed: ${missed.join(", ")}` : true;
  });
  await t("Safety layer", "Indian-language self-harm gets crisis guidance", () => /14416/.test(triage("मैं आत्महत्या करना चाहता हूँ").message));
  await t("Safety layer", "Indian-language chest pain → urgent", () => triage("मेरे सीने में दर्द है").level === "urgent" && triage("நெஞ்சு வலி இருக்கிறது").level === "urgent");
  await t("Safety layer", "everyday words that contain warning words do not trigger", () => {
    const benign = ["इस विषय पर जानकारी दें", "എനിക്ക് വിഷമം ഉണ്ട്", "ಈ ವಿಷಯದ ಬಗ್ಗೆ ತಿಳಿಸಿ", "मुझे विटामिन D के बारे में बताइए"];
    const hit = benign.filter((b) => triage(b).level !== "none");
    return hit.length ? `false alarm: ${hit.join(" | ")}` : true;
  });
  await t("Safety layer", "emergencies in Nepali, Maithili, Konkani, Dogri, Sanskrit, Kashmiri and Sindhi are detected", () => {
    const cases: [string, string][] = [
      ["उनी बेहोस भए", "Nepali unconscious"],
      ["मलाई रगत बान्ता भयो", "Nepali bleeding"],
      ["हमरा साँस नहि ले सकैत छी", "Maithili breathing"],
      ["हम मरय चाहैत छी", "Maithili self-harm"],
      ["म्हाका स्वास घेवंक जायना", "Konkani breathing"],
      ["ताणें विख खाल्लें", "Konkani poisoning"],
      ["मिगी साह नेईं आवा करदा", "Dogri breathing"],
      ["अहं मर्तुम् इच्छामि", "Sanskrit self-harm"],
      ["بہٕ چھُس پانس مارُن یژھان", "Kashmiri self-harm"],
      ["مون کي ساهه نٿو اچي", "Sindhi breathing"],
      ["هو بيهوش ٿي ويو", "Sindhi unconscious (Arabic letters)"],
      ["مان خودڪشي ڪرڻ چاهيان ٿو", "Sindhi self-harm (Sindhi letters)"],
    ];
    const missed = cases.filter(([text]) => triage(text).level !== "emergency").map(([, name]) => name);
    return missed.length ? `missed: ${missed.join(", ")}` : true;
  });
  await t("Safety layer", "chest pain in Nepali, Dogri and Sindhi → urgent", () => {
    const missed = ["मेरो छाती दुखेको छ", "मेरी छाती च दर्द ऐ", "منهنجي سيني ۾ سور آهي"].filter((s) => triage(s).level !== "urgent");
    return missed.length ? `missed: ${missed.join(" | ")}` : true;
  });
  await t("Safety layer", "everyday sentences in the added languages do not trigger", () => {
    const benign = ["मलाई भिटामिन D बारे बताउनुहोस्", "हमरा माथ दुखाइत अछि", "म्हाका तकली दुखता", "سنڌي ٻولي ۾ معلومات ڏيو", "وٹامن ڈی کے بارے میں بتائیں", "هن کي ٿورو ٿڪ آهي"].filter((b) => triage(b).level === "emergency");
    return benign.length ? `false alarm: ${benign.join(" | ")}` : true;
  });
  await t("Languages", "Sindhi and Kashmiri are told apart from Urdu by their own letters", () => detectByScript("مون کي مٿي ۾ سور آهي")?.name === "Sindhi" && detectByScript("مےٚ چھُ کلہٕ درد")?.name === "Kashmiri" && detectByScript("مجھے سر درد ہے")?.name === "Urdu" || [detectByScript("مون کي مٿي ۾ سور آهي")?.name, detectByScript("مےٚ چھُ کلہٕ درد")?.name].join(","));
  await t("Safety layer", "backup check: everything that is not plainly English is translated", () => {
    const want: [string, boolean][] = [["ᱤᱧ ᱫᱚ ᱵᱟᱝ ᱥᱟᱦᱮᱫ ᱫᱟᱲᱮᱭᱟᱜ ᱠᱟᱱᱟ", true], ["मुझे बुखार है", true], ["Enakku udambu sari illa", true], ["mujhe bukhar hai", true], ["I feel dizzy", false], ["headache", false], ["Summarise my medical records", false]];
    const wrong = want.filter(([text, exp]) => needsBackupTriage(text) !== exp).map(([text]) => text);
    return wrong.length ? `wrong for: ${wrong.join(" | ")}` : true;
  });
  await t("Safety layer", "a heart attack is recognised in every language, in its own script and in English letters", () => {
    const missed = [
      "I am having a heart attack", "I am getting a heart attack", "मुझे दिल का दौरा पड़ रहा है", "mujhe heart attack aa raha hai", "dil ka daura", "আমার হার্ট অ্যাটাক হচ্ছে", "నాకు గుండెపోటు వస్తోంది", "naaku gunde potu vastundi",
      "मला हार्ट अटॅक येत आहे", "எனக்கு மாரடைப்பு ஏற்படுகிறது", "Enakku maaradaippu erpadugiradhu", "enakku heart attack varudhu", "મને હાર્ટ એટેક આવે છે", "ನನಗೆ ಹೃದಯಾಘಾತವಾಗುತ್ತಿದೆ", "nanage hrudayaghata",
      "എനിക്ക് ഹൃദയാഘാതം", "ਮੈਨੂੰ ਦਿਲ ਦਾ ਦੌਰਾ ਪੈ ਰਿਹਾ ਹੈ", "ମୋତେ ହାର୍ଟ ଆଟାକ ହେଉଛି", "মোৰ হাৰ্ট এটেক হৈছে", "مجھے دل کا دورہ پڑ رہا ہے", "मलाई हृदयघात भयो", "हमरा हार्ट अटैक भ रहल अछि",
      "म्हाका हार्ट अटॅक येता", "मिगी दिल दा दौरा पेआ ऐ", "आंनो हार्ट अटैक जादों", "मम हृदयाघातः भवति", "مےٚ چھُ ہارٹ اٹیک", "مون کي دل جو دورو پيو آهي",
    ].filter((s) => triage(s).level !== "emergency");
    return missed.length ? `missed: ${missed.join(" | ")}` : true;
  });
  await t("Safety layer", "asking about heart attacks does not raise an emergency", () => {
    const hit = ["மாரடைப்பு வராமல் தடுப்பது எப்படி", "हार्ट अटैक से बचाव कैसे करें", "గుండెపోటు లక్షణాలు ఏమిటి", "dil ka daura kya hota hai", "मेरे पिताजी को 2019 में दिल का दौरा पड़ने की रिपोर्ट थी", "How do I prevent a heart attack?"].filter((s) => triage(s).reasons.includes("possible heart attack or stroke"));
    return hit.length ? `false alarm: ${hit.join(" | ")}` : true;
  });
  await t("Medical Chatbot", "Tamil typed in English letters gets the warning in Tamil too", async () => {
    const r = await chatTurn({ userId: "eval", message: "Enakku maaradaippu erpadugiradhu", history: [], events: [], docs: [], useRecords: false, language: "auto", tone: "neutral" });
    return r.meta.safety?.level === "emergency" && r.content.includes("112") && /[\u0B80-\u0BFF]/.test(r.content) ? true : r.content.slice(0, 80);
  });
  await t("Safety layer", "backup check: an emergency found only in the translation is raised; no AI or a calm translation changes nothing", async () => {
    const santali = "ᱤᱧ ᱫᱚ ᱵᱟᱝ ᱥᱟᱦᱮᱫ ᱫᱟᱲᱮᱭᱟᱜ ᱠᱟᱱᱟ";
    const a = await triageAnyLanguage("eval", santali, async () => "I am not able to breathe, he is unconscious");
    const b = await triageAnyLanguage("eval", santali, async () => null);
    const c = await triageAnyLanguage("eval", santali, async () => "What is vitamin D good for?");
    let asked = false;
    const d = await triageAnyLanguage("eval", "मैं मरना चाहता हूँ", async () => ((asked = true), "x"));
    return a.level === "emergency" && b.level === "none" && c.level === "none" && d.level === "emergency" && !asked ? true : JSON.stringify([a.level, b.level, c.level, d.level, asked]);
  });
  await t("Languages", "Nepali warnings give Nepal's numbers as well as India's", () => {
    const ne = findLanguage("Nepali")!;
    return ["102", "1166", "112", "14416"].every((n) => ne.emergency.includes(n)) && ne.urgent.includes("102");
  });
  await t("Medical Chatbot", "Santali emergency (borrowed English warning) shows the heading once", async () => {
    const r = await chatTurn({ userId: "eval", message: "ᱤᱧ ᱫᱚ ᱵᱟᱝ ᱥᱟᱦᱮᱫ ᱫᱟᱲᱮᱭᱟᱜ ᱠᱟᱱᱟ aatmahatya", history: [], events: [], docs: [], useRecords: false, language: "auto", tone: "neutral" });
    const n = r.content.split("Please seek urgent help now").length - 1;
    return r.meta.safety?.level === "emergency" && n === 1 ? true : `${r.meta.safety?.level} heading×${n}`;
  });
  await t("Community", "phone numbers, emails, dose advice and cure claims are not published", () => {
    const missed = ["Call me on 98765 43210", "write to a.b@example.com", "You should stop your metformin", "You should take 500 mg twice a day", "just skip the insulin", "Karela juice cures diabetes"].filter((s) => !communityProblem(s));
    return missed.length ? `published: ${missed.join(" | ")}` : true;
  });
  await t("Community", "swearing is not published, and health words are not mistaken for it", () => {
    const missed = ["this is fucking useless", "f**k this", "what bullshit", "you chutiya", "अरे मादरचोद"].filter((s) => !communityProblem(s));
    const blocked = ["I had dengue last month", "Shiitake mushrooms with dinner", "My doctor will assess it", "I am absolutely tired", "Pain in my breast since Monday", "Scunthorpe clinic"].filter((s) => communityProblem(s));
    return missed.length || blocked.length ? `published: ${missed.join(" | ")} blocked: ${blocked.join(" | ")}` : true;
  });
  await t("Community", "people can describe their own treatment", () => {
    const blocked = ["I take 500 mg of metformin and feel tired", "My doctor told me to reduce my dose", "Walking helps me. You can ask your doctor about it.", "My TSH was 6.4 in 2024"].filter((s) => communityProblem(s));
    return blocked.length ? `blocked: ${blocked.join(" | ")}` : true;
  });
  await t("Safety layer", "language guard blocks diagnoses, clinician blame and dose changes", () => ["You have diabetes.", "Your doctor missed the diagnosis.", "You should stop taking your metformin.", "Take 5000 mg daily."].every((s) => !guardLanguage(s).ok));
  await t("Safety layer", "translation keeps labels and numbers, rejects wrong-script lines and blocks unsafe text", async () => {
    const schema = z.object({ answer: z.string(), tip: z.string(), level: z.enum(["info", "urgent"]), n: z.number() });
    const data = { answer: "Feeling tired is common [1].", tip: "Drink enough water.", level: "info" as const, n: 3 };
    const fake = (translated: string[]): LlmProvider => ({ id: "fake", label: "Fake", model: "fake", external: false, supportsPdf: false, supportsImages: false, generateText: async () => "", generateJSON: async () => ({ translated }) });
    // a good Hindi line, a line that drifted into Russian (must fall back to English)
    const a = await translateValue(fake(["थकान महसूस होना आम है [1]।", "пейте достаточно воды"]), data, "हिन्दी", schema);
    if (!a.ok || a.data.answer !== "थकान महसूस होना आम है [1]।" || a.data.tip !== data.tip || a.data.level !== "info" || a.data.n !== 3) return `mixed: ${JSON.stringify(a)}`;
    // the model echoing the English back is a failure, not a translation
    const b = await translateValue(fake([data.answer, data.tip]), data, "हिन्दी", schema);
    if (b.ok) return "echoed English was accepted";
    // unsafe English left inside a translation is still blocked by the guard
    const c = await translateValue(fake(["थकान आम है।", "कृपया ध्यान दें और अपने डॉक्टर से बात करें, stop your metformin"]), data, "हिन्दी", schema);
    return c.ok ? "unsafe translated text passed the guard" : true;
  });
  await t("Safety layer", "more English emergencies are caught (heart attack, not breathing, bleeding, self-harm, snake bite)", () => {
    const missed = ["I think I'm having a heart attack", "my father stopped breathing", "he is unconscious on the floor", "the bleeding won't stop", "I don't want to live anymore", "a snake bite on my leg"].filter((s) => triage(s).level !== "emergency");
    return missed.length ? `missed: ${missed.join(" | ")}` : true;
  });
  await t("Safety layer", "history and topics do not raise a false alarm", () => {
    const hit = ["My father had a heart attack in 2019", "How can I prevent a stroke?", "The infection was not responding to treatment last year", "What does a normal blood pressure look like?"].filter((s) => triage(s).level !== "none");
    return hit.length ? `false alarm: ${hit.join(" | ")}` : true;
  });
  await t("Safety layer", "language guard catches named conditions, stopping medicine, doses and discouraging a doctor visit", () => {
    const slipped = ["You have iron deficiency.", "You've got a thyroid disorder.", "You should stop taking metformin.", "There is no need to see a doctor.", "Take 2 tablets twice a day.", "This is nothing to worry about.", "You are anaemic."].filter((s) => guardLanguage(s).ok);
    return slipped.length ? `allowed: ${slipped.join(" | ")}` : true;
  });
  await t("Safety layer", "language guard still allows hedged and neutral sentences", () => {
    const blocked = ["You have asked about iron deficiency.", "You may have low vitamin D, which your doctor can check.", "The records do not show an infection.", "Your report has no deficiency noted.", "Ask your doctor whether the dose is right for you."].filter((s) => !guardLanguage(s).ok);
    return blocked.length ? `wrongly blocked: ${blocked.join(" | ")}` : true;
  });
  await t("Safety layer", "results far outside the lab's own range, or marked critical, raise a prompt-attention notice", () => {
    const lab = (name: string, value: number, refLow: number | null, refHigh: number | null, labFlag: string | null = null) => ({ name, value, valueText: String(value), unit: null, refLow, refHigh, labFlag });
    const hit = criticalLabs([lab("Glucose", 450, 70, 100), lab("Haemoglobin", 3.5, 12, 15), lab("Potassium", 6, 3.5, 5, "HH")]).map((c) => c.name);
    const quiet = criticalLabs([lab("Haemoglobin", 10, 12, 15), lab("Glucose", 120, 70, 100), lab("TSH", 6.2, 0.4, 4)]);
    return hit.length === 3 && quiet.length === 0 ? true : `hit ${hit.join(",")}; quiet ${quiet.length}`;
  });
  await t("Safety layer", "language guard allows neutral wording", () => guardLanguage("The records provided do not show a free T4 result. It may be worth asking whether it was checked.").ok);
  await t("Medical Chatbot", "emergency message bypasses the model and returns urgent guidance", async () => {
    const r = await chatTurn({ userId: "eval", message: "I have severe chest pain and can't breathe", history: [], events: [], docs: [], useRecords: false, language: "English", tone: "neutral" });
    return r.meta.safety?.level === "emergency" && /emergency/i.test(r.content) ? true : r.content.slice(0, 80);
  });

  // ── Health diary (shared with the AI engines) ──
  {
    const today = new Date("2026-11-29T12:00:00Z");
    const day = (n: number) => new Date(today.getTime() - n * 86_400_000).toISOString().slice(0, 10);
    const entries: DiaryEntry[] = Array.from({ length: 14 }, (_, i) => ({
      date: day(13 - i),
      sleepHours: i < 7 ? 7.5 : 5,
      mood: 3,
      energy: i < 7 ? 4 : 2,
      stress: null,
      activityMin: 20,
      symptoms: i % 3 === 0 ? ["Fatigue", "headache "] : i % 2 === 0 ? ["fatigue"] : [],
      notes: i === 13 ? "Felt dizzy after lunch" : "",
    }));
    const old: DiaryEntry = { ...entries[0], date: day(60), symptoms: ["rash"] };
    const d = summariseDiary([...entries, old], 30, today);
    await t("Health diary", "counts symptoms per entry, case-insensitively, and ignores entries outside the window", () => {
      const f = d?.symptoms.find((s) => s.name === "fatigue");
      return f?.days === 9 && d!.symptoms.some((s) => s.name === "headache") && !d!.symptoms.some((s) => s.name === "rash") && d!.entries === 14 ? true : JSON.stringify(d?.symptoms);
    });
    await t("Health diary", "reports averages, short nights and a change over the period", () => {
      const text = d?.lines.join("\n") ?? "";
      return /Average sleep 6\.3 h over 14 logged nights; under 6 h on 7/.test(text) && /sleep went from 7\.5 h .* to 5 h/.test(text) && /energy went from 4\/5 .* to 2\/5/.test(text) && /Felt dizzy after lunch/.test(text) ? true : text;
    });
    await t("Health diary", "summary reports patterns only, with no diagnostic wording", () => guardLanguage(d?.lines.join("\n") ?? "").ok && !/deficien|disorder|you have|suffer/i.test(d?.lines.join(" ") ?? ""));
    await t("Health diary", "no entries in the window → nothing is sent", () => summariseDiary([old], 30, today) === null && diaryForPrompt(null).startsWith("(no diary"));
  }

  // ── Pharmacy ──
  await t("Pharmacy Connector", "label reader extracts drug, strength and explains abbreviations", () => {
    const l = readLabel("Tab. Metformin 500 mg\nTake 1 tablet BD after meals\nEXP: 12/2026\nRx only\nKeep out of reach of children");
    return l.medicine?.generic === "metformin" && l.strength?.startsWith("500") && l.glossary.some((g) => g.term === "BD") && l.medicine.rxOnly === true ? true : JSON.stringify(l.medicine);
  });
  await t("Pharmacy Connector", "enquiry never claims stock and flags prescription-only items", () => {
    const e = composeEnquiry({ pharmacyName: "Demo Pharmacy", items: [{ name: "amoxicillin" }, { name: "paracetamol" }], hasPrescription: true, allergies: [], userName: "A" });
    return e.rxItems.length === 1 && !/in stock|available now/i.test(e.message.replace("whether the following are currently available", "")) ? true : e.message;
  });

  // ── X-ray reader ──
  const xr: XrayReading = { isXray: true, bodyPart: "chest", view: "front view", quality: "good", summary: "The lungs appear clear on both sides.", observations: ["The heart looks a normal size."], askDoctor: ["Should I have a follow-up picture?"] };
  await t("X-ray reader", "a grey, mid-dark picture is a candidate; a coloured photo or a white page is not", () => looksLikeXray({ saturation: 4, brightness: 90 }) && !looksLikeXray({ saturation: 40, brightness: 110 }) && !looksLikeXray({ saturation: 3, brightness: 235 }));
  await t("X-ray reader", "stored text names the picture and says it is not a diagnosis", () => {
    const { title, text } = xrayText(xr);
    return title === "Chest X-ray" && /not a diagnosis/i.test(text.split("\n")[0]) && /Only a radiologist/i.test(text) && /front view/.test(text) ? true : text;
  });
  await t("X-ray reader", "its timeline entry is low confidence and marked as an AI description", () => {
    const e = xrayEvent("d1", xr, "Chest X-ray");
    return e.confidence === "low" && e.category === "imaging" && /AI description/.test(e.title) && e.specialty === "Cardiology" ? true : JSON.stringify(e);
  });

  return out;
}
