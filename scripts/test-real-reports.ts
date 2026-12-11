/**
 * No-AI test on REAL reports. Runs only SanoAI's built-in rule reader (no AI service, no network),
 * so you can see what it reads and what it misses on real layouts.
 *
 *   1. Put redacted reports in data/real-reports/   (.pdf, .png/.jpg/.webp photos, .docx, .html, .txt)
 *      data/ is git-ignored, so real files never get committed.
 *   2. npx tsx scripts/test-real-reports.ts          (or: npx tsx scripts/test-real-reports.ts --demo   to try it on the fictional sample)
 *   3. Open data/real-reports/results/summary.md, then each <file>.md, and grade against the original report.
 *
 * Same path as the app with no AI on: text PDFs, Word and web pages are read directly; photos and scanned PDFs are read by
 * on-device OCR (Tesseract). OCR is less accurate than an AI vision model, which is exactly what this test measures.
 * The first OCR run downloads the small English language file (needs internet once).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { extractWithRules } from "../src/ai/engines/rules";
import { SAMPLE_DOCS } from "../src/ai/demo/sampleRecords";
import { docxToText, htmlToText, ocrImages } from "../src/ai/engines/fileText";

const IMAGE_MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };

const demo = process.argv.includes("--demo");
const argDir = process.argv.slice(2).find((a) => !a.startsWith("--"));
const DIR = argDir ?? (demo ? "data/demo-reports" : "data/real-reports");
const OUT = join(DIR, "results");
const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

const UNIT = /(g\/dl|mg\/dl|ng\/ml|pg\/ml|miu\/l|uiu\/ml|µiu\/ml|iu\/l|u\/l|mmol\/l|meq\/l|fl\b|pg\b|%|\/cumm|\/ul|\/µl|lakhs?|million|ng\/dl|ug\/dl|mcg\/dl|sec\b)/i;
const RANGE = /\d\s*[-–—]\s*\d|[<>≤≥]\s*\d|\bto\b\s*\d/i;

async function readText(path: string): Promise<{ text: string; note?: string }> {
  const ext = extname(path).toLowerCase();
  if (ext === ".txt" || ext === ".md" || ext === ".csv") return { text: readFileSync(path, "utf8") };
  if (ext === ".html" || ext === ".htm") return { text: htmlToText(readFileSync(path, "utf8")), note: "web page text" };
  if (ext === ".docx") {
    const t = await docxToText(new Uint8Array(readFileSync(path)));
    return t ? { text: t, note: "Word document text" } : { text: "", note: "Could not read this Word file." };
  }
  if (IMAGE_MIME[ext]) {
    const r = await ocrImages([{ data: new Uint8Array(readFileSync(path)), mime: IMAGE_MIME[ext] }]);
    return r ? { text: r.text, note: `Read by on-device OCR (no AI), engine confidence ${r.confidence}/100. This is what the app does with a photo when no AI is on.` } : { text: "", note: "OCR found no readable text in this photo." };
  }
  if (ext === ".pdf") {
    const { extractText, getDocumentProxy, renderPageAsImage } = await import("unpdf");
    const data = new Uint8Array(readFileSync(path));
    const pdf = await getDocumentProxy(data.slice());
    const { text } = await extractText(pdf, { mergePages: true });
    const t = (Array.isArray(text) ? text.join("\n") : text) ?? "";
    if (t.replace(/\s/g, "").length >= 40) return { text: t, note: "PDF text layer" };
    // scanned PDF: draw each page (first 8) and OCR it, like the app does
    try {
      const pages: { data: Uint8Array; mime: string }[] = [];
      for (let n = 1; n <= Math.min(pdf.numPages, 8); n++) {
        const png = await renderPageAsImage(data.slice(), n, { canvasImport: () => import("@napi-rs/canvas"), scale: 2.5 });
        pages.push({ data: new Uint8Array(png), mime: "image/png" });
      }
      const r = await ocrImages(pages);
      return r ? { text: r.text, note: `Scanned PDF, read by on-device OCR (no AI), ${pages.length} page(s), engine confidence ${r.confidence}/100.` } : { text: "", note: "Scanned PDF: OCR found no readable text." };
    } catch (e) {
      return { text: "", note: `Scanned PDF: could not draw the pages for OCR here (${(e as Error).message}). Test it in the app instead.` };
    }
  }
  return { text: "", note: `${ext || "file"}: this file type is not supported by the app. HEIC photos: export as JPEG first.` };
}

interface Row { file: string; chars: number; values: number; meds: number; other: number; candidates: number; note?: string }
const rows: Row[] = [];
mkdirSync(OUT, { recursive: true });

async function main() {
  let inputs: { name: string; text: string; note?: string }[] = [];
  if (demo) {
    mkdirSync(DIR, { recursive: true });
    inputs = SAMPLE_DOCS.map((d, i) => ({ name: `demo-${i + 1}-${d.docType}`, text: d.text }));
  } else {
    if (!existsSync(DIR)) { console.error(`Folder not found: ${DIR}\nCreate it and put your redacted reports (.txt / .pdf) inside, then run again.`); process.exit(1); }
    const files = readdirSync(DIR).filter((f) => !f.startsWith(".") && f !== "results" && /\.[a-z0-9]+$/i.test(f)).sort();
    if (!files.length) { console.error(`No files in ${DIR}. Put your redacted reports there first.`); process.exit(1); }
    for (const f of files) {
      try { const r = await readText(join(DIR, f)); inputs.push({ name: basename(f, extname(f)) + extname(f).replace(".", "-"), ...r }); }
      catch (e) { inputs.push({ name: f, text: "", note: `Could not read this file: ${(e as Error).message}` }); }
    }
  }

  for (const [i, inp] of inputs.entries()) {
    const md: string[] = [`# ${inp.name}`, ""];
    if (inp.note) md.push(`> ${inp.note}`, "");
    const res = inp.text.trim() ? extractWithRules({ id: `r${i}`, docType: "lab_report", title: inp.name, text: inp.text }) : null;
    const events = res?.events ?? [];
    const values = events.flatMap((e) => e.values);
    const meds = events.filter((e) => e.category === "medication");
    const other = events.filter((e) => e.category !== "medication" && e.values.length === 0);

    md.push(`Document date found: ${res?.documentDate ? `${res.documentDate.iso} (${res.documentDate.certainty})` : "none"}`, "");
    md.push(`## Lab values it read (${values.length})`, "", "| Name | Value | Unit | Printed range | Flag it gave | Flag on report | Source line | Right? (Y / N / wrong number / wrong flag) |", "|---|---|---|---|---|---|---|---|");
    for (const v of values) md.push(`| ${v.name} | ${v.valueText} | ${v.unit ?? ""} | ${v.refText ?? "not printed"} | ${v.flag.toUpperCase()} | ${v.labFlag ?? ""} | ${(v.quote ?? "").replace(/\|/g, "/")} | |`);
    md.push("", `## Medicines it read (${meds.length})`, "");
    for (const m of meds) md.push(`- ${m.title}  ←  "${m.sourceQuote.replace(/\s+/g, " ").slice(0, 120)}"   Right? __`);
    md.push("", `## Other things it read (${other.length})`, "");
    for (const e of other) md.push(`- [${e.category}] ${e.title}  (${e.date ?? "no date"}${e.date ? ", " + e.dateCertainty : ""})  ←  "${e.sourceQuote.replace(/\s+/g, " ").slice(0, 120)}"   Right? __`);

    // lines that look like a lab result (a name, a number, and a unit or range) but were not read: likely misses
    const covered = [...events.map((e) => norm(e.sourceQuote)), ...values.map((v) => norm(v.quote ?? ""))].filter(Boolean);
    const cand = (inp.text.replace(/\r/g, "").split("\n")).map((l) => l.trim()).filter((l) => l.length > 5 && /[A-Za-z]{2,}/.test(l) && /\d/.test(l) && (UNIT.test(l) || RANGE.test(l)) && !covered.some((c) => c.includes(norm(l)) || norm(l).includes(c)));
    md.push("", `## Lines that look like results but were NOT read (${cand.length}): check each, these are the likely misses`, "");
    for (const l of cand.slice(0, 80)) md.push(`- ${l}`);
    md.push("", "## Your count for this report (fill in from the original)", "", "- Values printed on the report: ____", "- Read correctly (name, number and unit): ____", "- Read with a wrong number or unit: ____", "- Printed but missed: ____", "- Shown but NOT on the report (invented): ____", "- Flags right of those read correctly: ____");
    writeFileSync(join(OUT, `${inp.name}.md`), md.join("\n"));
    rows.push({ file: inp.name, chars: inp.text.length, values: values.length, meds: meds.length, other: other.length, candidates: cand.length, note: inp.note });
  }

  const sum = ["# No-AI test on real reports: summary", "", "Rule-based reader only. No AI service was used. Grade each report file against the original, then fill the last columns.", "",
    "| Report | Text found (chars) | Values read | Medicines read | Other read | Lines to check (likely misses) | Printed on report | Read correctly | Wrong | Missed | Invented | Note |", "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows.map((r) => `| ${r.file} | ${r.chars} | ${r.values} | ${r.meds} | ${r.other} | ${r.candidates} | | | | | | ${r.note ?? ""} |`),
    "", "How to read it: 'Text found = 0' means nothing could be read from the file at all (for example a very blurry photo). Count its values as Missed; do not hide it. A photo read by OCR with wrong numbers counts as Wrong.",
    "'Lines to check' lists result-looking lines the reader skipped. Count the real ones as Missed."];
  writeFileSync(join(OUT, "summary.md"), sum.join("\n"));
  console.log(sum.slice(4, 4 + 2 + rows.length).join("\n"));
  console.log(`\nWrote ${rows.length} report file(s) + summary.md to ${OUT}`);
}
main();
