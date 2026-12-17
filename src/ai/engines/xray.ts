import { z } from "zod";
import { uuid } from "@/lib/uuid";
import type { Attachment } from "../providers/types";
import { aiStatus, readableAttachments, runStructured } from "../structured";
import type { HealthEvent } from "../types";

/**
 * X-ray reader: spots a picture of an X-ray, says what it is (body part and view) and describes it in plain words.
 *
 * It is an AI's reading of a picture, never a diagnosis. The wording is kept hedged, the stored text says so on its
 * first and last line, and the timeline event is marked low confidence. Needs an AI model that can read images
 * (MedGemma on this computer, or Sano AI). Without one, the picture is handled as before.
 */

const XraySchema = z.object({
  isXray: z.boolean(),
  /** e.g. "Chest", "Left hand", "Knee", "Spine (lower back)". */
  bodyPart: z.string().max(60),
  /** e.g. "front view", "side view". */
  view: z.string().max(60),
  quality: z.enum(["good", "limited", "poor"]),
  summary: z.string().max(500),
  observations: z.array(z.string().max(200)).max(5),
  askDoctor: z.array(z.string().max(160)).max(3),
});
export type XrayReading = z.infer<typeof XraySchema>;

const SYSTEM = [
  "You look at ONE image uploaded to a patient's health record and decide if it is a medical X-ray (radiograph).",
  "Set isXray to false for anything else: a photo of paper, a lab report, a CT or MRI slice, an ultrasound, a selfie, a screenshot. Then leave the other fields short and empty-ish.",
  "If it is an X-ray: name the body part and the view, rate the picture quality, and describe in 2-3 plain sentences what the picture seems to show, for someone with no medical training.",
  "RULES: You are NOT a doctor and must not diagnose. Never say a person has or does not have a disease or a fracture. Use words like 'appears', 'may' and 'seems'. Never say the X-ray is normal or abnormal.",
  "Write 'observations' as at most 5 short things that are visible (for example 'the lungs look clear on both sides', 'a small white mark near the 4th rib'). If you are not sure, say so.",
  "Write 'askDoctor' as at most 3 questions the patient could ask their doctor or radiologist. Do not advise treatment or changing any medicine.",
  "Write in English. Do not invent a patient name, date or hospital.",
].join("\n");

/** Longest side sent to the model. Smaller pictures read faster, which matters most for a model on this computer. */
export const XRAY_MAX_SIDE = 1024;

/**
 * Whether a picture looks like an X-ray at a glance: almost no colour, and mostly dark to mid grey.
 * A photo of a printed report is mostly white and a selfie is coloured, so neither wastes an AI call.
 */
export function looksLikeXray(stats: { saturation: number; brightness: number }): boolean {
  return stats.saturation < 18 && stats.brightness > 25 && stats.brightness < 175;
}

/** Shrinks the picture and measures it, in the browser. Returns null where no canvas is available. */
async function prepare(buf: Uint8Array, mime: string): Promise<{ image: Attachment; candidate: boolean } | null> {
  if (typeof document === "undefined" || typeof createImageBitmap === "undefined") return null;
  try {
    const bmp = await createImageBitmap(new Blob([buf as BlobPart], { type: mime }));
    const scale = Math.min(1, XRAY_MAX_SIDE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    // measure on a small copy
    const probe = document.createElement("canvas");
    probe.width = probe.height = 48;
    const pctx = probe.getContext("2d", { willReadFrequently: true });
    if (!pctx) return null;
    pctx.drawImage(canvas, 0, 0, 48, 48);
    const px = pctx.getImageData(0, 0, 48, 48).data;
    let sat = 0;
    let bright = 0;
    for (let i = 0; i < px.length; i += 4) {
      sat += (Math.abs(px[i] - px[i + 1]) + Math.abs(px[i + 1] - px[i + 2])) / 2;
      bright += (px[i] + px[i + 1] + px[i + 2]) / 3;
    }
    const n = px.length / 4;
    const candidate = looksLikeXray({ saturation: sat / n, brightness: bright / n });
    const base64 = canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
    canvas.width = canvas.height = probe.width = probe.height = 0;
    return { image: { mime: "image/jpeg", base64, name: "xray.jpg" }, candidate };
  } catch {
    return null;
  }
}

const sentence = (s: string) => s.trim().replace(/\s+/g, " ");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The record text stored for the picture, and what the user reads on their records page. */
export function xrayText(r: XrayReading): { title: string; text: string } {
  const what = [r.bodyPart, r.view].map(sentence).filter(Boolean).join(", ");
  const title = `${cap(sentence(r.bodyPart) || "Body")} X-ray`.slice(0, 120);
  const lines = [
    "AI description of an X-ray picture. This is not a diagnosis.",
    `Looks like: X-ray (${what || "body part not clear"})`,
    `Picture quality: ${r.quality}`,
    `Summary: ${sentence(r.summary)}`,
    ...(r.observations.length ? ["What the picture seems to show:", ...r.observations.map((o) => `- ${sentence(o)}`)] : []),
    ...(r.askDoctor.length ? ["Questions to ask your doctor:", ...r.askDoctor.map((q) => `- ${sentence(q)}`)] : []),
    "An AI can miss things, including fractures and small changes. Only a radiologist's report and your doctor's advice count.",
  ];
  return { title, text: lines.join("\n") };
}

export function xrayEvent(docId: string, r: XrayReading, title: string): HealthEvent {
  return {
    id: uuid(),
    docId,
    category: "imaging",
    title: `${title} (AI description)`,
    date: null,
    dateCertainty: "missing",
    specialty: /chest|heart/i.test(r.bodyPart) ? "Cardiology" : /skull|head/i.test(r.bodyPart) ? "Neurology" : /abdom/i.test(r.bodyPart) ? "Gastroenterology" : "General Medicine",
    details: sentence(r.summary),
    values: [],
    medication: null,
    sourceQuote: sentence(r.summary).slice(0, 400),
    confidence: "low",
    method: "llm",
    userEdited: false,
  };
}

export interface XrayResult {
  reading: XrayReading;
  title: string;
  text: string;
  provider: string;
}

/**
 * Looks at an uploaded picture. Returns null when it is not an X-ray, when no image-reading AI is available,
 * or when the AI fails, so the caller carries on with the normal reading of the file.
 */
export async function readXray(userId: string, buf: Uint8Array, mime: string): Promise<XrayResult | null> {
  if (!mime.startsWith("image/")) return null;
  if ((await aiStatus(userId)).effective !== "live" || !(await readableAttachments(userId)).images) return null;
  const prepared = await prepare(buf, mime);
  if (!prepared?.candidate) return null;
  const r = await runStructured({
    userId,
    module: "xray-reader",
    schemaName: "xray_reading",
    schema: XraySchema,
    system: SYSTEM,
    user: "Is this an X-ray? If so, what is it and what does it seem to show?",
    attachments: [prepared.image],
    maxTokens: 700,
  });
  if (!r.ok || !r.data.isXray) return null;
  const { title, text } = xrayText(r.data);
  return { reading: r.data, title, text, provider: r.meta.provider };
}
