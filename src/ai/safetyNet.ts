import { z } from "zod";
import { detectByScript, looksHinglish } from "@/lib/languages";
import { triage, type TriageResult } from "./safety";
import { runStructured } from "./structured";

/**
 * Backup for the safety layer in every language other than English, since no phrase list can hold every wording.
 * The message is translated to English by the configured model and the deterministic English checks run again.
 * The model only translates: it never decides whether something is an emergency, and the reply stays rule-based.
 * With no AI available (offline, no consent) this adds nothing, and the phrase lists are the only check.
 */

const Translation = z.object({ english: z.string() });
const SYSTEM =
  "Translate the user's message into plain English. Keep its meaning exactly, including any mention of pain, breathing, bleeding, fainting, fits, poison, self-harm or not wanting to live. Do not answer the message, add advice, or soften it. Return only the translation.";

/** Common English words that Indian languages typed in English letters do not use. */
const ENGLISH_WORDS = /\b(i|i'm|my|the|is|are|am|was|what|how|why|when|which|who|have|has|had|can|could|should|does|did|with|about|and|of|for|it|this|that|not|you|your|she|we|they|please|feel|feeling|pain|explain|tell|show|give|summari[sz]e)\b/i;

/** True for anything not plainly English: an Indian script, or an Indian language typed in English letters. */
export function needsBackupTriage(text: string): boolean {
  if (detectByScript(text) || looksHinglish(text)) return true;
  // a single word such as "headache" or "diabetes" is left alone
  return text.trim().split(/\s+/).length >= 2 && !ENGLISH_WORDS.test(text);
}

type Translate = (text: string) => Promise<string | null>;

const translateWithAi = (userId: string): Translate => async (text) => {
  const r = await runStructured({ userId, module: "safety-check:translate", system: SYSTEM, user: text, schema: Translation, schemaName: "translation", maxTokens: 400, skipGuard: true });
  return r.ok ? r.data.english : null;
};

/**
 * triage(), plus the translated second look when the message is not English. `english` is that translation, which the
 * chat also uses to find references and to help the model understand. `translate` is replaceable for tests.
 */
export async function triageAnyLanguage(userId: string, text: string, translate: Translate = translateWithAi(userId)): Promise<TriageResult & { english?: string }> {
  const tri = triage(text);
  if (tri.level === "emergency" || !needsBackupTriage(text)) return tri;
  const english = await translate(text).catch(() => null);
  if (!english) return tri;
  const second = triage(english);
  // keep whichever is more serious (an urgent phrase hit stays urgent unless the translation shows an emergency)
  return { ...(second.level === "emergency" || (second.level === "urgent" && tri.level === "none") ? second : tri), english };
}
