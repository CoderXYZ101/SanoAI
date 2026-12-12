import { detectBlindSpots, runBlindSpots } from "@/ai/engines/blindspots";
import type { BlindSpotResult } from "@/ai/types";
import { demoMeta } from "@/ai/structured";
import { hashOf, loadUserContext } from "@/lib/context";
import { authed } from "@/client/http";
import { latestAnalysis, saveAnalysis } from "@/lib/repo";

/** GET: cached/deterministic result (cheap, no AI call). POST: run the full analysis (AI-assisted if consented). */
export const GET = authed(async (_req, { user }) => {
  const { events, profile, docs, ai, diary } = (await loadUserContext(user.id));
  const hash = hashOf({ e: events.map((e) => e.id + e.title + e.category + e.specialty + e.details + JSON.stringify(e.values) + e.date), p: profile, d: diary?.lines });
  const cached = (await latestAnalysis<BlindSpotResult>(user.id, "blind-spots"));
  if (cached && cached.inputHash === hash) return { result: cached.data, cached: true, ai: { effective: ai.effective, reason: ai.reason }, documents: docs.length };
  const result: BlindSpotResult = { ...detectBlindSpots(events, profile), meta: (await demoMeta(user.id)) };
  return { result, cached: false, ai: { effective: ai.effective, reason: ai.reason }, documents: docs.length };
});

export const POST = authed(async (_req, { user }) => {
  const { events, profile, settings, ai, diary } = (await loadUserContext(user.id));
  const hash = hashOf({ e: events.map((e) => e.id + e.title + e.category + e.specialty + e.details + JSON.stringify(e.values) + e.date), p: profile, d: diary?.lines });
  const result = await runBlindSpots(user.id, events, profile, settings.language, diary);
  (await saveAnalysis(user.id, "blind-spots", hash, result.meta.mode, result));
  return { result, cached: false, ai: { effective: ai.effective, reason: ai.reason } };
});
