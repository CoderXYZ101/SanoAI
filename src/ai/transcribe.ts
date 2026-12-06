import { managedAiUrl } from "@/lib/aiKeys";
import { getIdToken } from "@/lib/auth";
import { getSettings, logAudit } from "@/lib/repo";

const PROMPT =
  'Write down exactly what is said in this recording, in the speaker\'s own language and its usual script (any Indian language or English; mixed speech stays mixed). Do not translate, correct or answer it. Reply only with JSON: {"language": "<English name of the language>", "text": "<the words>"}. If nobody speaks, use an empty text.';

/**
 * Speech to text with automatic language detection, through SanoAI AI (the recording goes to the AI provider).
 * Call only when the user has allowed SanoAI AI. Every call is listed in the user's AI log.
 */
export async function transcribeSpeech(userId: string, wavBase64: string): Promise<{ text: string; language: string }> {
  // defence in depth: a recording of someone's voice is health information, so it never leaves the browser without consent
  if (!(await getSettings(userId)).consentExternalAi) throw new Error("Voice typing sends your recording to an AI service. Switch on SanoAI AI in Settings first, or choose your language above the box.");
  let outcome = "failed";
  try {
    const res = await fetch(`${managedAiUrl()}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${(await getIdToken()) ?? ""}` },
      body: JSON.stringify({
        messages: [{ role: "user", content: [{ type: "text", text: PROMPT }, { type: "input_audio", input_audio: { data: wavBase64, format: "wav" } }] }],
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (res.status === 400) throw new Error("Voice auto-detect needs the updated SanoAI AI proxy. Choose your language above the box to speak.");
    if (res.status === 429) throw new Error("The AI is busy or this month's allowance is used up. Choose your language above the box to speak.");
    if (!res.ok) throw new Error("Couldn't understand the recording just now. Try again, or choose your language above the box.");
    const content = String((await res.json()).choices?.[0]?.message?.content ?? "");
    const json = JSON.parse(content.slice(content.indexOf("{"), content.lastIndexOf("}") + 1)) as { text?: unknown; language?: unknown };
    outcome = "ok";
    return { text: String(json.text ?? "").trim().slice(0, 2000), language: String(json.language ?? "") };
  } catch (e) {
    if (e instanceof Error && /Voice|AI is busy|Couldn't/.test(e.message)) throw e;
    throw new Error("Couldn't understand the recording just now. Try again, or choose your language above the box.");
  } finally {
    await logAudit(userId, { module: "voice-typing", provider: "managed", mode: "live", external: true, consent: true, payloadBytes: wavBase64.length, outcome }).catch(() => {});
  }
}
