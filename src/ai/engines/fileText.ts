/**
 * Turns files that are not plain text into text, entirely on the user's own device (no AI service, no network
 * for the file itself): web pages, Word documents, and photos / scanned pages (OCR).
 *
 * Pure helpers, no database or UI imports, so the same code runs in the browser and in the test script.
 */

const MAX_UNZIPPED = 8 * 1024 * 1024; // refuse a Word file that inflates to more than 8 MB (zip-bomb guard)

// ───────────────────────── web pages ─────────────────────────

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", deg: "°", micro: "µ" };
function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

function tidy(s: string): string {
  return s
    .replace(/ /g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\| ?(?=\n|$)/g, "") // a table row should not end with a stray separator
    .split("\n")
    .map((l) => l.trim())
    .filter((l, i, a) => l.length > 0 || (a[i - 1] ?? "").length > 0)
    .join("\n")
    .trim();
}

/** Text of an HTML page: scripts and styles dropped, table cells joined with " | ", one block per line. */
export function htmlToText(html: string): string {
  const s = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript|head|svg)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|ul|ol|h[1-6]|table|section|article|header|footer|pre)>/gi, "\n")
    .replace(/<\/t[dh]>/gi, " | ")
    .replace(/<[^>]+>/g, " ");
  return tidy(decodeEntities(s));
}

// ───────────────────────── Word (.docx) ─────────────────────────

/** Reads one file out of a zip archive (stored or deflate). Returns null if it is missing or unreadable. */
async function unzipEntry(buf: Uint8Array, name: string): Promise<Uint8Array | null> {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || dv.getUint32(p, true) !== 0x02014b50) return null;
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true);
    const elen = dv.getUint16(p + 30, true);
    const clen = dv.getUint16(p + 32, true);
    const lho = dv.getUint32(p + 42, true);
    const fname = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nlen));
    if (fname === name) {
      if (lho + 30 > buf.length) return null;
      const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
      const data = buf.subarray(start, start + csize);
      if (method === 0) return data.length <= MAX_UNZIPPED ? data : null;
      if (method !== 8) return null;
      const DS = (globalThis as unknown as { DecompressionStream?: new (format: string) => unknown }).DecompressionStream;
      if (!DS) return null;
      const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DS("deflate-raw") as never) as unknown as ReadableStream<Uint8Array>;
      const reader = stream.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > MAX_UNZIPPED) {
          await reader.cancel();
          return null;
        }
        chunks.push(value);
      }
      const out = new Uint8Array(total);
      let o = 0;
      for (const c of chunks) {
        out.set(c, o);
        o += c.length;
      }
      return out;
    }
    p += 46 + nlen + elen + clen;
  }
  return null;
}

/** Text of a .docx file. Table cells are joined with " | " and each row is one line, like a printed lab table. */
export async function docxToText(buf: Uint8Array): Promise<string | null> {
  try {
    const xmlBytes = await unzipEntry(buf, "word/document.xml");
    if (!xmlBytes) return null;
    const xml = new TextDecoder("utf-8").decode(xmlBytes);
    const s = xml
      .replace(/<w:tab\s*\/>/g, "\t")
      .replace(/<w:br\b[^>]*\/>/g, "\n")
      .replace(/<\/w:p>(?=\s*<\/w:tc>)/g, "")
      .replace(/<\/w:tc>/g, " | ")
      .replace(/<\/w:tr>/g, "\n")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<[^>]+>/g, "");
    const t = tidy(decodeEntities(s));
    return t.length ? t : null;
  } catch {
    return null;
  }
}

// ───────────────────────── photos and scanned pages (OCR) ─────────────────────────

export interface OcrResult {
  text: string;
  /** Average confidence the OCR engine reports, 0 to 100. */
  confidence: number;
  pages: number;
}

const inBrowser = () => typeof window !== "undefined" && typeof document !== "undefined";

/** In a browser: enlarge small photos, convert to grey and raise contrast, which helps OCR on phone photos. */
async function prepare(data: Uint8Array, mime: string): Promise<unknown> {
  if (!inBrowser() || typeof createImageBitmap === "undefined") {
    const B = (globalThis as unknown as { Buffer?: { from(d: Uint8Array): unknown } }).Buffer;
    return B ? B.from(data) : new Blob([data as BlobPart], { type: mime });
  }
  const raw = new Blob([data as BlobPart], { type: mime });
  try {
    const bmp = await createImageBitmap(raw);
    const target = 2000;
    const scale = bmp.width < target ? Math.min(target / bmp.width, 3) : bmp.width > 3200 ? 3200 / bmp.width : 1;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return raw;
    ctx.filter = "grayscale(1) contrast(1.25)";
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    return blob ?? raw;
  } catch {
    return raw;
  }
}

/**
 * Reads the text of one or more page images on the user's own device with Tesseract (English).
 * Returns null if nothing readable was found or the OCR engine could not start (for example, offline on first use,
 * because the small language file is downloaded once and then cached by the browser).
 */
export async function ocrImages(images: { data: Uint8Array; mime: string }[]): Promise<OcrResult | null> {
  if (!images.length) return null;
  type OcrWorker = { recognize(i: never): Promise<{ data: { text: string; confidence: number } }>; setParameters(p: Record<string, string>): Promise<unknown>; terminate(): Promise<unknown> };
  let worker: OcrWorker | null = null;
  try {
    const { createWorker } = await import("tesseract.js");
    worker = (await createWorker("eng")) as unknown as OcrWorker;
    try {
      await worker.setParameters({ preserve_interword_spaces: "1" }); // keeps table columns apart
    } catch {
      /* optional */
    }
    const parts: string[] = [];
    let conf = 0;
    for (const [i, img] of images.entries()) {
      const input = await prepare(img.data, img.mime);
      const r = await Promise.race([worker.recognize(input as never), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("The photo took too long to read.")), 120_000))]);
      const text = (r.data.text ?? "").replace(/\r/g, "").replace(/\u0000/g, "").trim();
      if (text) parts.push(images.length > 1 ? `--- Page ${i + 1} ---\n${text}` : text);
      conf += r.data.confidence ?? 0;
    }
    const text = parts.join("\n\n");
    if (text.replace(/\s/g, "").length < 20) return null;
    return { text, confidence: Math.round(conf / images.length), pages: images.length };
  } catch {
    return null;
  } finally {
    try {
      await worker?.terminate();
    } catch {
      /* ignore */
    }
  }
}
