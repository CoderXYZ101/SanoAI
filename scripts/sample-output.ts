// Prints, for the FICTIONAL sample patient, exactly what SanoAI's built-in engines read and return.
// Offline, no AI service. Run: node node_modules/tsx/dist/cli.mjs scripts/sample-output.ts > submission/SanoAI-Sample-Output.txt
import { SAMPLE_DOCS } from "../src/ai/demo/sampleRecords";
import { extractWithRules } from "../src/ai/engines/rules";
import { detectBlindSpots } from "../src/ai/engines/blindspots";
import { analyseCrossSpecialty } from "../src/ai/engines/crossSpecialty";
import { assessUncertaintyRules } from "../src/ai/engines/uncertainty";
import type { HealthEvent } from "../src/ai/types";

// plain-language wording for how sure the date is (the engine's internal word for the DD/MM case is "ambiguous")
const DATE_WORDS: Record<string, string> = {
  explicit: "date as printed",
  document: "date taken from the document header",
  ambiguous: "written in numbers like 04/03/2024: read as day/month (DD/MM/YYYY); could also be read month/day, so flagged to confirm",
  partial: "month and year only",
  unlabeled: "date not labelled",
  missing: "no date found",
};
const dateWords = (c: string) => DATE_WORDS[c] ?? c;

const out: string[] = [];
const p = (s = "") => out.push(s);
const line = "=".repeat(78);

p(line);
p("SANOAI - WHAT IT READ AND WHAT IT GAVE BACK (FICTIONAL SAMPLE PATIENT)");
p("No real patient data was used. Every record below is invented. Built-in rule engines only (no AI service).");
p("SanoAI gives information, not diagnosis. A doctor has given first feedback, but it has not had a full clinical review.");
p(line);

const events: HealthEvent[] = [];
SAMPLE_DOCS.forEach((d, i) => {
  p();
  p(`INPUT ${i + 1}: ${d.title}  [${d.docType}]`);
  p("-".repeat(78));
  p(d.text.trim());
  const r = extractWithRules({ id: `d${i}`, docType: d.docType, title: d.title, text: d.text });
  events.push(...r.events);
  p();
  p(`WHAT SANOAI READ FROM INPUT ${i + 1} (document date: ${r.documentDate?.iso ?? "not found"}${r.documentDate ? ", " + dateWords(r.documentDate.certainty) : ""})`);
  for (const e of r.events) {
    p(`  * [${e.category} / ${e.specialty}] ${e.title}${e.date ? "  (" + e.date + ", " + dateWords(e.dateCertainty) + ")" : "  (no date printed)"}`);
    for (const v of e.values) p(`      - ${v.name}: ${v.valueText} ${v.unit ?? ""}  range ${v.refText ?? "not printed"}  -> ${v.flag.toUpperCase()}`);
    if (e.medication) p(`      - medicine: ${e.medication.name} ${e.medication.dose ?? ""} ${e.medication.frequency ?? ""}`);
    p(`      source line: "${e.sourceQuote.replace(/\s+/g, " ").slice(0, 160)}"`);
  }
});

p();
p(line);
p("OUTPUT A - WHAT THE RECORDS DO NOT SAY (blind-spot detector; questions to ask a doctor)");
p(line);
const bs = detectBlindSpots(events);
for (const [name, list] of [["Unclear / missing / conflicting", bs.unclear], ["Questions worth raising", bs.questions]] as const) {
  p(`\n${name}:`);
  if (!list.length) p("  (none)");
  list.forEach((f, i) => { p(`  ${i + 1}. ${f.title}`); p(`     ${f.detail}`); });
}

p();
p(line);
p("OUTPUT B - CONNECTIONS ACROSS SPECIALTIES");
p(line);
const cs = analyseCrossSpecialty(events);
p("Specialties involved: " + cs.specialtiesInvolved.map((s) => s.specialty).join(", "));
cs.connections.forEach((c, i) => {
  p(`\n  ${i + 1}. ${c.title}  [${c.specialties.join(" <-> ")}; ${c.strength}]`);
  p(`     Why: ${c.why}`);
  if (c.notFound.length) p(`     Not found in records: ${c.notFound.join("; ")}`);
  p(`     Caution: ${c.caution}`);
});

p();
p(line);
p('OUTPUT C - HONEST UNCERTAINTY for the question: "Why am I so tired all the time?"');
p(line);
const u = assessUncertaintyRules("Why am I so tired all the time?", events);
for (const [k, list] of [["Supported by the records", u.supported], ["Possible (not confirmed)", u.possibilities], ["Missing", u.missing], ["Other explanations", u.alternatives]] as const) {
  p(`\n${k}:`);
  if (!list.length) p("  (none)");
  list.forEach((s) => p(`  - ${s.text}`));
}
p("\nNeeds a professional: interpretation of all of the above and any next step.");
console.log(out.join("\n"));
