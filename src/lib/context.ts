import { summariseDiary, type DiaryEntry, type DiarySummary } from "@/ai/engines/diary";
import { aiStatus } from "@/ai/structured";
import { getEntitlements } from "./billing";
import { getProfile, getSettings, listDocuments, listEvents } from "./repo";
import { store } from "./store";

interface DiaryRow {
  date: string;
  sleep_hours: number | null;
  mood: number | null;
  energy: number | null;
  stress: number | null;
  activity_min: number | null;
  symptoms: string[] | null;
  notes: string | null;
}

/** The user's diary as the engines see it: only the days their plan lets them view, summarised. */
async function loadDiarySummary(userId: string): Promise<DiarySummary | null> {
  const [{ limits }, rows] = await Promise.all([getEntitlements(userId), store.where("daily_logs", { user_id: userId }) as unknown as Promise<DiaryRow[]>]);
  const windowDays = limits.logDays < 0 ? 30 : Math.min(30, limits.logDays);
  const entries: DiaryEntry[] = rows.map((r) => ({ date: r.date, sleepHours: r.sleep_hours, mood: r.mood, energy: r.energy, stress: r.stress, activityMin: r.activity_min, symptoms: r.symptoms ?? [], notes: r.notes ?? "" }));
  return summariseDiary(entries, windowDays);
}

/** Everything an engine needs about ONE user, loaded with user-scoped queries. */
export async function loadUserContext(userId: string) {
  const [events, docs, profile, settings, ai, diary] = await Promise.all([listEvents(userId), listDocuments(userId), getProfile(userId), getSettings(userId), aiStatus(userId), loadDiarySummary(userId).catch(() => null)]);
  return { events, docs, profile, settings, ai, diary };
}

/** Small non-cryptographic hash (cache keys only). */
export const hashOf = (v: unknown): string => {
  const s = JSON.stringify(v);
  let h1 = 0xdeadbeef ^ s.length;
  let h2 = 0x41c6ce57 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
};
