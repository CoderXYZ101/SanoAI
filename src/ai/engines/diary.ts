/**
 * Health-diary summary for the AI engines. Deterministic: every line is counted or averaged straight from the
 * user's own diary entries, so the model gets patterns, not raw logs, and nothing in it is invented.
 * The text never interprets ("you are sleep-deprived"); it only reports what was logged.
 */

export interface DiaryEntry {
  date: string; // YYYY-MM-DD
  sleepHours: number | null;
  mood: number | null; // 1–5
  energy: number | null; // 1–5
  stress: number | null; // 1–5
  activityMin: number | null;
  symptoms: string[];
  notes: string;
}

export interface DiarySummary {
  /** Days covered (from the first to the last entry in the window). */
  fromDate: string;
  toDate: string;
  entries: number;
  /** Plain sentences, e.g. "Fatigue logged on 9 of 14 entries (most recently 2026-11-27)." */
  lines: string[];
  /** Symptom → number of entries it was logged on, most frequent first. */
  symptoms: { name: string; days: number; lastDate: string }[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? round1(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
const label = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Summarises the most recent `days` days of entries (default 30). Returns null when there is nothing to say,
 * so callers can leave the diary out of prompts entirely.
 */
export function summariseDiary(all: DiaryEntry[], days = 30, today = new Date()): DiarySummary | null {
  const cutoff = new Date(today.getTime() - days * 86_400_000).toISOString().slice(0, 10);
  const entries = all.filter((e) => e.date >= cutoff).sort((a, b) => a.date.localeCompare(b.date));
  if (!entries.length) return null;

  const n = entries.length;
  const of = (k: number) => `${k} of ${n} ${n === 1 ? "entry" : "entries"}`;
  const lines: string[] = [`${n} diary ${n === 1 ? "entry" : "entries"} between ${entries[0].date} and ${entries[n - 1].date}.`];

  // symptoms: how often, and when last
  const sx = new Map<string, { name: string; days: number; lastDate: string }>();
  for (const e of entries) {
    for (const s of new Set(e.symptoms.map(label).filter(Boolean))) {
      const cur = sx.get(s) ?? { name: s, days: 0, lastDate: e.date };
      cur.days++;
      cur.lastDate = e.date;
      sx.set(s, cur);
    }
  }
  const symptoms = [...sx.values()].sort((a, b) => b.days - a.days || b.lastDate.localeCompare(a.lastDate));
  for (const s of symptoms.slice(0, 8)) lines.push(`${s.name[0].toUpperCase()}${s.name.slice(1)} logged on ${of(s.days)} (most recently ${s.lastDate}).`);

  // numeric measures: average, plus how often they were at the low/high end
  const nums = (f: (e: DiaryEntry) => number | null) => entries.map(f).filter((x): x is number => x != null);
  const sleep = nums((e) => e.sleepHours);
  if (sleep.length) {
    const short = sleep.filter((h) => h < 6).length;
    lines.push(`Average sleep ${avg(sleep)} h over ${sleep.length} logged nights${short ? `; under 6 h on ${short}` : ""}.`);
  }
  const scale = (name: string, xs: number[], lowWord: string, highWord: string) => {
    if (!xs.length) return;
    const low = xs.filter((x) => x <= 2).length;
    const high = xs.filter((x) => x >= 4).length;
    const parts = [low ? `${lowWord} (1–2) on ${low}` : "", high ? `${highWord} (4–5) on ${high}` : ""].filter(Boolean);
    lines.push(`Average ${name} ${avg(xs)} out of 5 over ${xs.length} entries${parts.length ? `; ${parts.join(", ")}` : ""}.`);
  };
  scale("mood", nums((e) => e.mood), "low", "good");
  scale("energy", nums((e) => e.energy), "low", "high");
  scale("stress", nums((e) => e.stress), "low", "high");
  const act = nums((e) => e.activityMin);
  if (act.length) lines.push(`Average activity ${Math.round(avg(act)!)} minutes a day over ${act.length} entries.`);

  // a simple before/after change in the window, only when both halves have enough data
  const half = (f: (e: DiaryEntry) => number | null) => {
    const mid = Math.floor(n / 2);
    const a = entries.slice(0, mid).map(f).filter((x): x is number => x != null);
    const b = entries.slice(mid).map(f).filter((x): x is number => x != null);
    return a.length >= 3 && b.length >= 3 ? { a: avg(a)!, b: avg(b)! } : null;
  };
  for (const [name, f, unit] of [["sleep", (e: DiaryEntry) => e.sleepHours, " h"], ["energy", (e: DiaryEntry) => e.energy, "/5"], ["mood", (e: DiaryEntry) => e.mood, "/5"]] as const) {
    const h = half(f);
    if (h && Math.abs(h.b - h.a) >= 1) lines.push(`Average ${name} went from ${h.a}${unit} in the first half of this period to ${h.b}${unit} in the second half.`);
  }

  const notes = entries.filter((e) => e.notes.trim()).slice(-5);
  for (const e of notes) lines.push(`Note on ${e.date}: "${e.notes.trim().slice(0, 160)}"`);

  return { fromDate: entries[0].date, toDate: entries[n - 1].date, entries: n, lines, symptoms };
}

/** One block of text for prompts, or a clear "none" marker. */
export const diaryForPrompt = (d: DiarySummary | null | undefined) => (d ? d.lines.join("\n") : "(no diary entries shared)");

export const DIARY_RULES =
  "The user's health diary summary (their own daily log of sleep, mood, energy, stress, activity and symptoms) may be provided. Treat it as self-reported: refer to it as 'your diary shows…', describe patterns only, never infer a condition from it, do not claim that measures happened on the same days or are linked unless the summary says so, and suggest discussing persistent or worsening patterns with a clinician.";
