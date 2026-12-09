/**
 * Theme list and the tiny script that applies the saved theme before the first paint.
 * The colours themselves live in src/app/globals.css (one block per theme, keyed by html[data-theme]).
 */

export const THEME_KEY = "sano-theme";

export type ThemeId = "midnight" | "daylight" | "aurora" | "ember";

export const DEFAULT_THEME: ThemeId = "midnight";

export interface ThemeInfo {
  id: ThemeId;
  name: string;
  blurb: string;
  /** browser address-bar / status-bar colour for this theme */
  chrome: string;
  /** background, accent, secondary accent: only used to draw the little preview in the menu */
  swatch: [string, string, string];
}

export const THEMES: ThemeInfo[] = [
  { id: "midnight", name: "Midnight", blurb: "Deep navy and teal. The original.", chrome: "#0a1428", swatch: ["#0a1428", "#2ccbc8", "#22d3ee"] },
  { id: "daylight", name: "Daylight", blurb: "Clean and bright, easy in sunlight.", chrome: "#f7fafd", swatch: ["#f7fafd", "#0e8f96", "#0891b2"] },
  { id: "aurora", name: "Aurora", blurb: "Indigo night with violet and pink.", chrome: "#130e2b", swatch: ["#130e2b", "#a67bff", "#f472b6"] },
  { id: "ember", name: "Ember", blurb: "Warm charcoal with amber glow.", chrome: "#1b120c", swatch: ["#1b120c", "#fb923c", "#fcd34d"] },
];

export function isTheme(value: unknown): value is ThemeId {
  return typeof value === "string" && THEMES.some((t) => t.id === value);
}

const CHROME: Record<string, string> = Object.fromEntries(THEMES.map((t) => [t.id, t.chrome]));

/**
 * Runs inline in <head>, before anything is painted, so a returning visitor never sees the wrong theme flash.
 * Any problem (storage blocked, unknown value) falls back to the default theme.
 */
export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement;try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});var c=${JSON.stringify(CHROME)};if(!Object.prototype.hasOwnProperty.call(c,t))t=${JSON.stringify(DEFAULT_THEME)};d.setAttribute("data-theme",t);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",c[t]);}catch(e){d.setAttribute("data-theme",${JSON.stringify(DEFAULT_THEME)});}})();`;
