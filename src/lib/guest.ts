/**
 * Demo (guest) mode: lets a visitor, for example a judge, explore the whole app with the fictional sample patient and no sign-in.
 * The guest's data lives only in this browser tab's memory (see lib/store), is never sent to Firebase, and is gone when the tab closes.
 * The guest has no Firebase account, so no AI service can be used: the built-in engines answer instead.
 */
export const GUEST_ID = "guest-demo";
const KEY = "sano.guest";

export const GUEST_USER = { id: GUEST_ID, email: "demo@sanoai.local", name: "Demo visitor", verified: true, provider: "password" as const };

export function isGuest(): boolean {
  try {
    return typeof window !== "undefined" && window.sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
export function startGuest(): void {
  try {
    window.sessionStorage.setItem(KEY, "1");
  } catch {
    /* private mode: demo mode cannot start */
  }
}
export function endGuest(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
