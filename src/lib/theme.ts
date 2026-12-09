/**
 * Theme list and the tiny script that applies the saved theme before the first paint.
 * The colours themselves live in src/app/globals.css (one block per theme, keyed by html[data-theme]).
 *
 * Until a visitor picks a theme, nothing is set on <html>: the landing page shows its original dark look and the
 * signed-in app shows its original light look. Picking a theme applies it everywhere.
 */

export const THEME_KEY = "sano-theme";

export type ThemeId = "midnight" | "daylight" | "aurora" | "ember";

export interface ThemeInfo {
  id: ThemeId;
  name: string;
  blurb: string;
  /** dark themes also switch native controls and the status colours (see html[data-mode="dark"] in globals.css) */
  mode: "dark" | "light";
  /** browser address-bar / status-bar colour for this theme */
  chrome: string;
  /** background, accent, secondary accent: only used to draw the little preview in the menu */
  swatch: [string, string, string];
}

export const THEMES: ThemeInfo[] = [
  { id: "midnight", name: "Midnight", blurb: "Deep navy and teal. The original dark look.", mode: "dark", chrome: "#0a1428", swatch: ["#0a1428", "#2ccbc8", "#22d3ee"] },
  { id: "daylight", name: "Daylight", blurb: "Clean and bright, easy in sunlight.", mode: "light", chrome: "#f7fafd", swatch: ["#f7fafd", "#0e8f96", "#0891b2"] },
  { id: "aurora", name: "Aurora", blurb: "Indigo night with violet and pink.", mode: "dark", chrome: "#130e2b", swatch: ["#130e2b", "#a67bff", "#f472b6"] },
  { id: "ember", name: "Ember", blurb: "Warm charcoal with amber glow.", mode: "dark", chrome: "#1b120c", swatch: ["#1b120c", "#fb923c", "#fcd34d"] },
];

export function isTheme(value: unknown): value is ThemeId {
  return typeof value === "string" && THEMES.some((t) => t.id === value);
}

const CHROME: Record<string, string> = Object.fromEntries(THEMES.map((t) => [t.id, t.chrome]));
const MODE: Record<string, string> = Object.fromEntries(THEMES.map((t) => [t.id, t.mode]));

/**
 * Runs inline in <head>, before anything is painted, so a returning visitor never sees the wrong theme flash.
 * No saved choice, or a problem reading it (storage blocked, unknown value), leaves the page in its original look.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var d=document.documentElement;var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});var c=${JSON.stringify(CHROME)};var m=${JSON.stringify(MODE)};if(!Object.prototype.hasOwnProperty.call(c,t))return;d.setAttribute("data-theme",t);d.setAttribute("data-mode",m[t]);var e=document.querySelector('meta[name="theme-color"]');if(e)e.setAttribute("content",c[t]);}catch(x){}})();`;
