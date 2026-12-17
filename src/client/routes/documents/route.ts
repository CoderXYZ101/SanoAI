import { z } from "zod";
import { acquireText, detectDocType, extractAndStore } from "@/ai/engines/documentIntelligence";
import { DOC_TYPES, type DocType } from "@/ai/constants";
import { ApiError, authed, rateLimit } from "@/client/http";
import { assertWithin, PlanLimitError } from "@/lib/billing";
import { deleteStored, MAX_UPLOAD_BYTES, saveFile, validateUpload } from "@/lib/files";
import { readXray, xrayEvent } from "@/ai/engines/xray";
import { getDocument, insertDocument, listDocuments, replaceEventsForDoc, updateDocument } from "@/lib/repo";

export const GET = authed(async (_req, { user }) => ({ documents: await listDocuments(user.id) }));

const TypeSchema = z.enum(DOC_TYPES.map((d) => d.value) as [DocType, ...DocType[]]).or(z.literal("auto"));

export const POST = authed(async (req, { user }) => {
  if (!rateLimit(`upload:${user.id}`, 30, 60_000)) throw new ApiError(429, "You're uploading quickly — please wait a moment.");
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "Choose a file to upload.");
  if (file.size > MAX_UPLOAD_BYTES) throw new ApiError(413, "The file is larger than the 10 MB limit.");
  const typeParsed = TypeSchema.safeParse(form.get("docType") ?? "auto");
  if (!typeParsed.success) throw new ApiError(400, "Unknown document type.");
  const title = String(form.get("title") ?? "").trim().slice(0, 120) || file.name.replace(/\.[^.]+$/, "").slice(0, 120);

  try {
    await assertWithin(user.id, "documents", (await listDocuments(user.id)).filter((d) => !d.isDemo).length); // the built-in sample records do not use up the plan's document slots
  } catch (e) {
    if (e instanceof PlanLimitError) throw new ApiError(402, e.message);
    throw e;
  }

  const buf = new Uint8Array(await file.arrayBuffer());
  const v = validateUpload(file.name, file.type, buf);
  if ("error" in v) throw new ApiError(400, v.error);

  const storageKey = await saveFile(user.id, buf);
  let acquired: Awaited<ReturnType<typeof acquireText>>;
  let id: string;
  let xray: Awaited<ReturnType<typeof readXray>> = null;
  try {
    // a picture that looks like an X-ray is identified and described straight away (only when an image-reading AI is allowed)
    xray = v.isImage && typeParsed.data !== "lab_report" && typeParsed.data !== "prescription" ? await readXray(user.id, buf, v.mime).catch(() => null) : null;
    acquired = xray
      ? { text: xray.text, source: "xray-ai", detail: `Identified as an X-ray and described by AI (${xray.provider}). This is not a diagnosis; ask your doctor about the real report.` }
      : await acquireText(user.id, { buf, isPdf: v.isPdf, isImage: v.isImage, isText: v.isText, isHtml: v.isHtml, isDocx: v.isDocx, mime: v.mime });
    const docType: DocType = xray ? "imaging" : typeParsed.data === "auto" ? (acquired.text ? detectDocType(acquired.text) : "other") : typeParsed.data;
    id = await insertDocument(user.id, {
      title: xray && !String(form.get("title") ?? "").trim() ? xray.title : title,
      docType,
      originalName: file.name.slice(0, 200),
      mime: v.mime,
      size: buf.length,
      storageKey,
      textContent: acquired.text,
      textSource: acquired.source,
      status: acquired.text ? "uploaded" : "needs_text",
      statusDetail: acquired.detail ?? null,
    });
  } catch (e) {
    await deleteStored(user.id, storageKey);
    throw e;
  }
  if (xray) {
    // the description is the AI's own text, so there is nothing to quote-check: one clearly marked low-confidence entry
    await replaceEventsForDoc(user.id, id, [xrayEvent(id, xray.reading, xray.title)]);
    await updateDocument(user.id, id, { status: "processed", statusDetail: acquired.detail ?? null, extractionMethod: "ai-xray", extractedAt: new Date().toISOString() });
  } else if (acquired.text) {
    await extractAndStore(user.id, id);
    // keep reading notes (e.g. "1 page could not be read") that extraction would otherwise replace
    if (acquired.detail) {
      const cur = await getDocument(user.id, id);
      await updateDocument(user.id, id, { statusDetail: [acquired.detail, cur?.statusDetail].filter(Boolean).join(" ") });
    }
  } else await updateDocument(user.id, id, { status: "needs_text", statusDetail: acquired.detail ?? null });
  return { document: await getDocument(user.id, id) };
});
