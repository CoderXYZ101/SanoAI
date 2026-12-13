/**
 * Carries a question typed on Home into Ask Sano without putting it in the web address,
 * where a health question would stay in browser history and could be copied or logged.
 *
 * Session storage survives a full page load; it is emptied as soon as it is read. The copy kept in memory lets a
 * page that mounts twice during navigation still get the question, for a few seconds only.
 */
const KEY = "sano:ask";
let held: { q: string; at: number } | null = null;

export function setAsk(question: string) {
  held = null;
  try {
    sessionStorage.setItem(KEY, question);
  } catch {
    held = { q: question, at: Date.now() };
  }
}

export function takeAsk(): string | null {
  try {
    const q = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (q) held = { q, at: Date.now() };
  } catch {
    /* storage blocked: use the copy in memory */
  }
  if (held && Date.now() - held.at >= 15_000) held = null;
  return held?.q ?? null;
}

/** Once the question has been sent, do not fill it in again. */
export function clearAsk() {
  held = null;
}
