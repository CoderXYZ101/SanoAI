import { fromBase64, toBase64, utf8 } from "@/lib/bytes";
import { docxToText, htmlToText, ocrImages } from "./fileText";
import { uuid } from "@/lib/uuid";
import { z } from "zod";
import { ALIAS_INDEX } from "../knowledge/biomarkers";
import { DRUG_NAME_INDEX } from "../knowledge/drugs";
import { SAMPLE_DOCS } from "../demo/sampleRecords";
import type { Attachment } from "../providers/types";
import { aiStatus, readableAttachments, runStructured, runText } from "../structured";
import type { DocType, HealthEvent, LabValue, LlmExtraction } from "../types";
import { LlmExtractionSchema } from "../types";
import { findDates } from "./dates";
import { extractWithRules, parseLabLine } from "./rules";
import { getDocumentRow, getSettings, insertDocument, replaceEventsForDoc, updateDocument } from "@/lib/repo";

/**
 * Document Intelligence Engine — turns an uploaded file into (1) original text and (2) structured events.
 *
 *   file ──► text acquisition (text / PDF text layer / AI vision if consented) ──► extraction
 *                                                                                    │
 *            ┌───────────────────────────────────────────────────────────────────────┘
 *            ▼
 *   AI extraction (if live) ─► zod validation ─► VERBATIM-QUOTE VERIFICATION ─► events
 *   (otherwise / on failure)  rule-based extraction ─────────────────────────► events
 *
 * Original text is stored separately from AI interpretation; every event keeps a verbatim quote.
 */

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export function detectDocType(text: string): DocType {
  const labCount = text.split("\n").filter((l) => parseLabLine(l.trim())).length;
  if (/discharge summary|date of discharge/i.test(text)) return "discharge";
  if (labCount >= 2) return "lab_report";
  if (/\b(prescription|rx\b|tab\.|cap\.)/i.test(text) && !/consultation/i.test(text)) return "prescription";
  if (/consultation|outpatient|clinic|presenting complaints|impression/i.test(text)) return "consultation";
  if (/\b(x-?ray|mri|ct scan|ultrasound|echocardiogram)\b.*\b(report|findings)\b/i.test(text)) return "imaging";
  return "other";
}

export async function pdfToText(buf: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: true });
  return (Array.isArray(text) ? text.join("\n") : text).replace(/\u0000/g, "").trim();
}

const TRANSCRIBE_SYSTEM =
  "You transcribe medical documents. Output ONLY the text visible in the document, preserving line breaks and table rows (one row per line). Do not summarise, interpret, correct, translate or add anything. If something is illegible write [illegible].";

/** Scanned pages read at most; more would keep a local model busy for many minutes. */
export const MAX_SCANNED_PAGES = 8;

/**
 * Draws PDF pages as JPEG images, for models that can read images but not PDFs (e.g. MedGemma through Ollama).
 * Browser only: it needs a canvas. Pages are sized for legible small print without sending huge images.
 */
export async function pdfToImages(buf: Uint8Array, maxPages = MAX_SCANNED_PAGES, targetWidth = 1400): Promise<{ images: Attachment[]; totalPages: number }> {
  if (typeof document === "undefined") throw new Error("PDF pages can only be drawn in a browser.");
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const images: Attachment[] = [];
  for (let n = 1; n <= Math.min(pdf.numPages, maxPages); n++) {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(3, Math.max(1, targetWidth / base.width)) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot draw PDF pages.");
    ctx.fillStyle = "#fff"; // scans with transparent backgrounds would otherwise turn black in JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    images.push({ mime: "image/jpeg", base64: canvas.toDataURL("image/jpeg", 0.85).split(",")[1], name: `page-${n}.jpg` });
    page.cleanup();
    canvas.width = canvas.height = 0; // free the pixels straight away
  }
  const totalPages = pdf.numPages;
  await pdf.cleanup();
  return { images, totalPages };
}

/** Pages a cloud model reads at once (kept low so free-tier rate limits are not hit). */
const CLOUD_PAGE_PARALLELISM = 4;

/** Runs `fn` over `items` with at most `limit` in flight; results keep the order of `items`. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
  return out;
}

/** Try AI vision transcription (only when the user consented and a provider is configured). */
async function transcribeWithAi(userId: string, buf: Uint8Array, mime: string): Promise<{ text: string | null; notice?: string }> {
  // A scanned PDF for a model that reads images but not PDFs: send each page as an image, one at a time
  // (one page per request is what small local models read most reliably).
  if (mime === "application/pdf") {
    const can = await readableAttachments(userId);
    if (!can.pdf && can.images) {
      let pages: Awaited<ReturnType<typeof pdfToImages>>;
      try {
        pages = await pdfToImages(buf);
      } catch (e) {
        return { text: null, notice: `The PDF pages could not be turned into images (${(e as Error).message}).` };
      }
      // A local model handles one page at a time (more only queue up and compete for the CPU); a cloud model
      // can read several pages at once, so a long scan takes about as long as a short one.
      const st = await aiStatus(userId);
      const width = st.provider.id === "ollama" && !st.provider.external ? 1 : CLOUD_PAGE_PARALLELISM;
      const results = await mapLimit(pages.images, width, (img, i) =>
        runText({ userId, module: "document-transcription", system: TRANSCRIBE_SYSTEM, user: `Transcribe this document page (page ${i + 1} of ${pages.totalPages}).`, attachments: [img], maxTokens: 6000 }),
      );
      const parts: string[] = [];
      let failed = 0;
      let lastNotice: string | undefined;
      for (const [i, r] of results.entries()) {
        if (r.ok && r.text.trim().length > 20) parts.push(pages.images.length > 1 ? `--- Page ${i + 1} ---\n${r.text.trim()}` : r.text.trim());
        else {
          failed++;
          lastNotice = r.ok ? "The AI returned too little text." : r.meta.notice;
        }
      }
      if (!parts.length) return { text: null, notice: lastNotice };
      const skipped = pages.totalPages - pages.images.length;
      const notes = [failed ? `${failed} page${failed === 1 ? "" : "s"} could not be read.` : "", skipped > 0 ? `Only the first ${pages.images.length} of ${pages.totalPages} pages were read; paste the rest below.` : ""].filter(Boolean);
      return { text: parts.join("\n\n"), notice: notes.join(" ") || undefined };
    }
  }
  const r = await runText({ userId, module: "document-transcription", system: TRANSCRIBE_SYSTEM, user: "Transcribe this document.", attachments: [{ mime, base64: toBase64(buf) }], maxTokens: 6000 });
  if (r.ok && r.text.trim().length > 20) return { text: r.text.trim() };
  return { text: null, notice: r.ok ? "The AI returned too little text." : r.meta.notice };
}

/** Photos and scanned pages read on the user's own device (OCR). Works with no AI key and sends nothing anywhere. */
async function readOnDevice(file: { buf: Uint8Array; isPdf: boolean; mime: string }): Promise<{ text: string; detail: string } | null> {
  let images: { data: Uint8Array; mime: string }[];
  let extra = "";
  if (file.isPdf) {
    try {
      const pages = await pdfToImages(file.buf, MAX_SCANNED_PAGES, 2000);
      images = pages.images.map((a) => ({ data: fromBase64(a.base64), mime: a.mime }));
      if (pages.totalPages > pages.images.length) extra = ` Only the first ${pages.images.length} of ${pages.totalPages} pages were read.`;
    } catch {
      return null;
    }
  } else images = [{ data: file.buf, mime: file.mime }];
  const r = await ocrImages(images);
  if (!r) return null;
  const low = r.confidence < 60 ? " The picture was hard to read, so some numbers may be wrong." : "";
  return { text: r.text, detail: `Read on your device, without AI (text recognition), so it can be less accurate than AI reading.${low} Please check every number against your original.${extra}` };
}

export async function acquireText(userId: string, file: { buf: Uint8Array; isPdf: boolean; isImage: boolean; isText: boolean; mime: string; isHtml?: boolean; isDocx?: boolean }): Promise<{ text: string | null; source: string; detail?: string }> {
  if (file.isHtml) {
    const t = htmlToText(utf8(file.buf));
    return t.length >= 10 ? { text: t, source: "web-page" } : { text: null, source: "none", detail: "No readable text was found in this web page. Paste the text below." };
  }
  if (file.isDocx) {
    const t = await docxToText(file.buf);
    return t ? { text: t, source: "word-document" } : { text: null, source: "none", detail: "This Word file could not be read. Save it as PDF or paste the text below." };
  }
  if (file.isText) return { text: utf8(file.buf).replace(/^﻿/, ""), source: "direct" };
  if (file.isPdf) {
    try {
      const t = await pdfToText(file.buf);
      if (t.length >= 40) return { text: t, source: "pdf-text" };
    } catch {
      /* fall through to vision / on-device reading */
    }
  }
  // scanned PDF or photo → AI vision when allowed (most accurate), otherwise read on the device
  let aiNote = "";
  const st = await aiStatus(userId);
  if (st.effective === "live") {
    const r = await transcribeWithAi(userId, file.buf, file.mime);
    if (r.text) return { text: r.text, source: "ai-vision", detail: r.notice };
    aiNote = `The AI could not read it (${r.notice ?? "unknown reason"}), so it was read on your device instead. `;
  }
  const local = await readOnDevice(file);
  if (local) return { text: local.text, source: "on-device-ocr", detail: aiNote + local.detail };
  return {
    text: null,
    source: "none",
    detail: `${aiNote}No text could be read from this ${file.isPdf ? "PDF" : "photo"}. Try a clearer, straight-on photo in good light, or paste the text below.`,
  };
}

// ───────────────────────── extraction ─────────────────────────

function toLab(v: LlmExtraction["events"][number]["values"][number], docNorm: string): LabValue {
  const key = ALIAS_INDEX.find((a) => norm(v.name).includes(a.alias))?.key ?? null;
  let flag: LabValue["flag"] = "unknown";
  if (v.value != null && (v.refLow != null || v.refHigh != null)) flag = v.refLow != null && v.value < v.refLow ? "low" : v.refHigh != null && v.value > v.refHigh ? "high" : "normal";
  void docNorm;
  return { name: v.name, canonical: key, value: v.value, valueText: v.valueText, unit: v.unit, refLow: v.refLow, refHigh: v.refHigh, refText: v.refText, flag, labFlag: v.labFlag };
}

/** Drops a value whose number is not in the document, and a reference limit that is not in it. */
export function keepPrintedNumbers(values: LabValue[], documentText: string): LabValue[] {
  const printed = new Set<number>();
  for (const m of documentText.matchAll(/\d+(?:[.,]\d+)*/g)) {
    const token = m[0];
    const readings = [token.replace(/,/g, ""), token.replace(",", "."), ...token.split(",")].map(parseFloat);
    if (/^\s*lakhs?\b/i.test(documentText.slice(m.index + token.length))) readings.push(...readings.map((n) => Math.round(n * 100000)));
    readings.forEach((n) => printed.add(n));
  }
  const limit = (n: number | null) => (n != null && printed.has(n) ? n : null);
  return values
    .filter((v) => v.value == null || printed.has(v.value))
    .map((v) => {
      const refLow = limit(v.refLow);
      const refHigh = limit(v.refHigh);
      if (refLow === v.refLow && refHigh === v.refHigh) return v;
      const flag: LabValue["flag"] = v.value == null || (refLow == null && refHigh == null) ? "unknown" : refLow != null && v.value < refLow ? "low" : refHigh != null && v.value > refHigh ? "high" : "normal";
      return { ...v, refLow, refHigh, refText: null, flag };
    });
}

async function extractWithAi(userId: string, doc: { id: string; docType: DocType; title: string; text: string }): Promise<{ events: HealthEvent[]; discarded: number; meta: { provider: string; model?: string } } | null> {
  const r = await runStructured({
    userId,
    module: "medical-information-extraction",
    schemaName: "medical_extraction",
    schema: LlmExtractionSchema as z.ZodType<LlmExtraction>,
    skipGuard: true, // output is quotes of the user's own record, not generated advice
    system: [
      "You are the Medical Information Extraction engine of SanoAI. Extract structured events from ONE patient document.",
      "RULES: (1) Extract only what is explicitly written. (2) NEVER invent or infer dates, values, diagnoses or medicines. If a date is not printed, use null. (3) Every event MUST include sourceQuote: an exact, verbatim substring copied from the document. (4) Dates must be ISO (YYYY-MM-DD, or YYYY-MM if the day is missing) and dateQuote must be the verbatim text containing the date. (5) For lab values copy the unit and the reference range printed on the report; do not use outside knowledge for ranges. (6) Categories: lab (group all values of one report date in ONE event), medication, symptom, diagnosis, visit, procedure, imaging, allergy, other. (7) Do not interpret results or add advice.",
      "If the document states that something is advised/planned but not done, use category 'other' with a title starting 'Advised / planned:'.",
    ].join("\n"),
    user: `Document title: ${doc.title}\nDocument type (user-selected): ${doc.docType}\n\n--- DOCUMENT START ---\n${doc.text.slice(0, 24000)}\n--- DOCUMENT END ---`,
    maxTokens: 6000,
  });
  if (!r.ok) return null;

  const docNorm = norm(doc.text);
  const verified = (q: string | null | undefined) => !!q && q.trim().length >= 3 && docNorm.includes(norm(q));
  const docDateOk = r.data.documentDate && verified(r.data.documentDateQuote) ? r.data.documentDate : null;
  let discarded = 0;
  const events: HealthEvent[] = [];
  for (const e of r.data.events) {
    if (!verified(e.sourceQuote)) {
      discarded++;
      continue; // anti-fabrication: unverifiable events are dropped
    }
    let date: string | null = null;
    let dateCertainty: HealthEvent["dateCertainty"] = "missing";
    if (e.date && verified(e.dateQuote)) {
      const found = findDates(e.dateQuote!)[0];
      date = found ? found.iso : e.date;
      dateCertainty = found?.certainty ?? "explicit";
    } else if (docDateOk) {
      date = docDateOk;
      dateCertainty = "document";
    }
    const medLookup = e.medication ? DRUG_NAME_INDEX.find((d) => norm(e.medication!.name).includes(d.name)) : null;
    events.push({
      id: uuid(),
      docId: doc.id,
      category: e.category,
      title: e.title,
      date,
      dateCertainty,
      specialty: e.specialty,
      details: e.details,
      values: e.values.map((v) => toLab(v, docNorm)),
      medication: e.medication ? { name: e.medication.name, generic: medLookup?.def.generic ?? null, drugClass: medLookup?.def.drugClass ?? null, dose: e.medication.dose, frequency: e.medication.frequency, status: e.medication.status } : null,
      sourceQuote: e.sourceQuote.slice(0, 400),
      confidence: e.confidence,
      method: "llm",
      userEdited: false,
    });
  }
  // a real quote does not prove the numbers: every value and range the model gives must be printed in the document
  for (const ev of events) {
    const kept = keepPrintedNumbers(ev.values, doc.text);
    discarded += ev.values.length - kept.length;
    ev.values = kept;
  }
  return { events, discarded, meta: { provider: r.meta.provider, model: r.meta.model } };
}

/**
 * Whether the rule-based reader already got what the document holds, so a second (slow) AI call is not needed.
 * Three or more events is plenty. A short prescription often has only one or two medicines, so for those: if every
 * prescription line ("Tab. …", "Cap. …", "Syp. …") produced a medicine, the rules found them all.
 */
const RX_LINE = /^\s*(?:\d+\s*[.)-]\s*)?(?:tab|tabs|tablet|cap|caps|capsule|syp|syrup|susp|suspension|inj|injection|oint|ointment|cream|gel|drops?|inhaler|sachet)\b\.?/i;
export function rulesSuffice(text: string, events: HealthEvent[] | null): boolean {
  if (!events || !events.length) return false;
  if (events.length >= 3) return true;
  const rxLines = text.split(/\r?\n/).filter((l) => RX_LINE.test(l)).length;
  const meds = events.filter((e) => e.category === "medication").length;
  return rxLines > 0 && meds >= rxLines;
}

export async function extractAndStore(userId: string, docId: string): Promise<{ events: number; method: "llm" | "rules"; discarded: number }> {
  const row = (await getDocumentRow(userId, docId));
  if (!row) throw new Error("Document not found");
  if (!row.text_content) {
    (await updateDocument(userId, docId, { status: "needs_text" }));
    return { events: 0, method: "rules", discarded: 0 };
  }
  const raw = { id: row.id, docType: row.doc_type as DocType, title: row.title, text: row.text_content };
  let events: HealthEvent[] | null = null;
  let method: "llm" | "rules" = "rules";
  let discarded = 0;
  let detail: string | null = null;

  // Economy mode: rule-based extraction first; spend AI tokens only when it finds (almost) nothing.
  const ruleFirst = true /* economy mode: don't spend AI calls when rules suffice */ ? extractWithRules(raw).events : null;
  if ((await aiStatus(userId)).effective === "live" && !rulesSuffice(raw.text, ruleFirst)) {
    const ai = await extractWithAi(userId, raw);
    if (ai && ai.events.length) {
      events = ai.events;
      method = "llm";
      discarded = ai.discarded;
      detail = discarded ? `${discarded} AI-proposed item${discarded === 1 ? " was" : "s were"} discarded because its source text could not be found in the document.` : null;
    } else {
      detail = "AI extraction was unavailable or returned nothing verifiable; rule-based extraction was used.";
    }
  }
  if (!events) events = ruleFirst ?? extractWithRules(raw).events;

  (await replaceEventsForDoc(userId, docId, events));
  (await updateDocument(userId, docId, { status: "processed", statusDetail: detail, extractionMethod: method === "llm" ? "ai-verified" : "rules", extractedAt: new Date().toISOString() }));
  return { events: events.length, method, discarded };
}

// ───────────────────────── demo records ─────────────────────────
export async function loadDemoRecords(userId: string): Promise<number> {
  let n = 0;
  for (const s of SAMPLE_DOCS) {
    const id = await insertDocument(userId, {
      title: s.title,
      docType: s.docType,
      originalName: s.fileName,
      mime: "text/plain",
      size: new TextEncoder().encode(s.text).length,
      storageKey: null,
      textContent: s.text,
      textSource: "direct",
      status: "uploaded",
      isDemo: true,
    });
    await extractAndStore(userId, id);
    n++;
  }
  return n;
}

export { getSettings };
