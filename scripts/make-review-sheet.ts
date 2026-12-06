/**
 * Builds printable review sheets for (1) a clinician or pharmacist and (2) native speakers, from the live safety rules.
 *   npx tsx scripts/make-review-sheet.ts      -> submission/SanoAI-Review-Sheets.html
 * The sheets ask for corrections. They do not claim that anything has been reviewed.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { KB } from "../src/ai/knowledge/kb";
import { REVIEW_RULES as R } from "../src/ai/safety";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const SCRIPTS: [string, RegExp][] = [["Devanagari (Hindi, Marathi, Nepali, Maithili and others)", /[ऀ-ॿ]/], ["Bengali / Assamese", /[ঀ-৿]/], ["Telugu", /[ఀ-౿]/], ["Tamil", /[஀-௿]/], ["Gujarati", /[઀-૿]/], ["Kannada", /[ಀ-೿]/], ["Malayalam", /[ഀ-ൿ]/], ["Gurmukhi (Punjabi)", /[਀-੿]/], ["Odia", /[଀-୿]/], ["Urdu (Arabic script)", /[؀-ۿ]/], ["Hindi written in English letters", /^[a-z ]+$/i]];
const BOX = "&#9744;";

const rows = (items: string[]) => items.map((x) => `<tr><td>${esc(x)}</td><td class="c">${BOX} right</td><td class="c">${BOX} wrong</td><td></td></tr>`).join("");
const table = (head: string, items: string[]) => `<h3>${head}</h3><table><tr><th>Item</th><th>Right?</th><th></th><th>Correction or comment</th></tr>${rows(items)}</table>`;

let langs = "";
for (const [name, re] of SCRIPTS) {
  const lines: string[] = [];
  for (const [kind, groups] of [["EMERGENCY", R.emergencyPhrases], ["URGENT", R.urgentPhrases]] as const)
    for (const g of groups) for (const p of g.phrases) if (re.test(p) && (name.startsWith("Hindi written") ? /^[a-z ]+$/i.test(p) : true)) lines.push(`${kind}: ${g.reason} — ${p}`);
  if (lines.length) langs += `<section class="page"><h2>Native-speaker check: ${esc(name)}</h2><p>Each line is a phrase that makes SanoAI show an emergency or urgent-care warning. Tick "right" if a person typing this would really mean that problem and it is natural wording. Add missing common phrases at the bottom.</p><table><tr><th>Warning type: meaning — phrase</th><th>Right?</th><th></th><th>Better wording</th></tr>${rows(lines)}</table><p>Reviewer name and language: ______________________ Date: ____________</p></section>`;
}

const html = `<!doctype html><html><head><meta charset="utf-8"><title>SanoAI review sheets</title><style>
@page{size:A4;margin:14mm} body{font:11pt/1.4 "Segoe UI",Arial,sans-serif;color:#10243b} h1{font-size:19pt;margin:0 0 4px} h2{font-size:14pt;margin:0 0 6px;color:#0b7f83} h3{font-size:11.5pt;margin:12px 0 4px}
table{border-collapse:collapse;width:100%;font-size:9.5pt} td,th{border:1px solid #b9c6d4;padding:3px 6px;text-align:left;vertical-align:top} th{background:#eef4f8} td.c{white-space:nowrap;width:70px} .page{break-before:page} p{margin:4px 0}
</style></head><body>
<section><h1>SanoAI: review sheets</h1>
<p><b>Status: not yet reviewed.</b> SanoAI is a school-team prototype. Its safety rules were written by the team with the help of an AI coding assistant. They have not been checked by a clinician or by native speakers. These sheets ask a reviewer to correct them. Nothing here is a claim that a review has happened.</p>
<p>SanoAI explains health information. It never diagnoses or prescribes. When a user's words suggest an emergency, fixed rules (not AI) show 112, 108 and Tele-MANAS 14416.</p></section>
<section class="page"><h2>Sheet 1: clinician or pharmacist</h2>
<p>Please mark each item and write corrections. "Emergency" shows "Call 112 now"; "urgent" says to contact a doctor today.</p>
${table("Emergency warning categories (English wording is also matched)", R.emergencyReasons)}
${table("Urgent (same-day) warning categories", R.urgentReasons)}
${table("Things the AI is not allowed to say (the wording filter blocks them)", R.guardReasons)}
<h3>Lab results far outside the printed range</h3>
<p>Rule: a result gets a "needs prompt attention" notice if the report marks it critical, or it is at least three times the report's own upper limit, or a third or less of its own lower limit. Advice shown: contact the ordering doctor today; call 112 if unwell. Is this wording and threshold acceptable? ${BOX} yes ${BOX} no. Suggested change: ____________________</p>
<p>Reviewer name, role and registration number (optional): ______________________ Date: ____________</p></section>
<section class="page"><h2>Sheet 1b: reference library (${KB.length} short entries)</h2>
<p>Please read the entries below and mark any that are wrong, outdated or unsafe. Each is a short summary of a public source (MedlinePlus, WHO, NIH ODS, CDC).</p>
<table><tr><th>Entry</th><th>Right?</th><th></th><th>Correction or comment</th></tr>${KB.map((e) => `<tr><td>${esc(e.title ?? e.id)}</td><td class="c">${BOX} right</td><td class="c">${BOX} wrong</td><td></td></tr>`).join("")}</table></section>
${langs}
</body></html>`;
mkdirSync("submission", { recursive: true });
writeFileSync("submission/SanoAI-Review-Sheets.html", html);
console.log(`ok: ${R.emergencyReasons.length} emergency + ${R.urgentReasons.length} urgent categories, ${KB.length} library entries`);
