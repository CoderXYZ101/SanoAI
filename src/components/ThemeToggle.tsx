"use client";
import { Check, Flame, Moon, Palette, Sparkles, Sun, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { isTheme, THEME_KEY, THEMES, type ThemeId } from "@/lib/theme";

const ICONS: Record<ThemeId, LucideIcon> = { midnight: Moon, daylight: Sun, aurora: Sparkles, ember: Flame };

/** Class sets for the two places the button lives: the dark landing header, and the light app / page headers. */
const LOOK = {
  site: {
    button: "text-navy-100 hover:bg-white/10 aria-expanded:bg-white/10",
    panel: "border border-white/10 bg-navy-900",
    name: "text-white",
    blurb: "text-navy-300",
    item: "hover:bg-white/10",
    on: "bg-white/[0.08]",
    check: "text-sano-300",
    ring: "border-white/15",
  },
  app: {
    button: "text-navy-500 hover:bg-navy-50 aria-expanded:bg-navy-50",
    panel: "border border-navy-100 bg-white",
    name: "text-navy-900",
    blurb: "text-navy-400",
    item: "hover:bg-navy-50",
    on: "bg-navy-50",
    check: "text-sano-600",
    ring: "border-navy-200",
  },
} as const;

const nameOf = (id: ThemeId) => THEMES.find((t) => t.id === id)?.name ?? "";

/** The theme in force: what the page carries, or the look it has before anything is chosen. */
function readTheme(fallback: ThemeId): ThemeId {
  const v = document.documentElement.getAttribute("data-theme");
  return isTheme(v) ? v : fallback;
}

/** Applies a theme to the whole page, fading the colours instead of snapping. */
function paint(id: ThemeId) {
  const root = document.documentElement;
  const info = THEMES.find((t) => t.id === id);
  root.classList.add("theme-transition");
  window.setTimeout(() => root.classList.remove("theme-transition"), 500);
  root.setAttribute("data-theme", id);
  if (info) {
    root.setAttribute("data-mode", info.mode);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", info.chrome);
  }
}

/**
 * Theme menu button for any navigation bar. Keyboard: Enter, Space or Down opens it, arrows / Home / End move,
 * Enter or Space picks, Escape closes and returns focus. The choice is saved in localStorage and applied on the
 * next visit before the page paints (see THEME_INIT_SCRIPT in src/lib/theme.ts).
 *
 * variant "site": for the dark landing header. variant "app": for light bars (signed-in app, sign-in, legal pages).
 * fallback: which theme to show as current before the visitor has chosen one (Midnight on the landing page,
 * Daylight everywhere else, matching how those pages look by default).
 */
export default function ThemeToggle({ variant = "app", fallback = "daylight" }: { variant?: "site" | "app"; fallback?: ThemeId }) {
  const look = LOOK[variant];
  const [theme, setTheme] = useState<ThemeId | null>(null); // null until mounted, so the server and first client render match
  const [open, setOpen] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [place, setPlace] = useState<{ left: number; width: number } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);

  // read what the init script applied, and keep other open tabs in step
  useEffect(() => {
    setTheme(readTheme(fallback));
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY && isTheme(e.newValue)) {
        paint(e.newValue);
        setTheme(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [fallback]);

  // keep the panel inside the screen: it is right-aligned to the button, then pulled in if it would run off an edge
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const r = wrap.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.min(288, window.innerWidth - 32);
      const leftInViewport = Math.min(Math.max(r.right - width, 16), window.innerWidth - width - 16);
      setPlace({ left: leftInViewport - r.left, width });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open]);

  // close on outside press or Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // move focus to the current theme when the menu opens
  useEffect(() => {
    if (!open) return;
    const i = Math.max(0, THEMES.findIndex((t) => t.id === theme));
    items.current[i]?.focus();
  }, [open, theme]);

  const choose = useCallback((id: ThemeId) => {
    paint(id);
    setTheme(id);
    try {
      localStorage.setItem(THEME_KEY, id);
    } catch {
      /* storage blocked: the theme still applies for this visit */
    }
    setAnnounce(`${nameOf(id)} theme selected`);
    setOpen(false);
    button.current?.focus();
  }, []);

  function onMenuKey(e: React.KeyboardEvent<HTMLDivElement>) {
    const n = THEMES.length;
    const cur = items.current.findIndex((el) => el === document.activeElement);
    let next = -1;
    if (e.key === "ArrowDown") next = (cur + 1) % n;
    else if (e.key === "ArrowUp") next = (cur - 1 + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    else if (e.key === "Tab") {
      setOpen(false);
      return;
    }
    if (next >= 0) {
      e.preventDefault();
      items.current[next]?.focus();
    }
  }

  const Icon = theme ? ICONS[theme] : Palette;

  return (
    <div ref={wrap} className="no-print relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="theme-menu"
        aria-label={theme ? `Colour theme: ${nameOf(theme)}. Change theme` : "Change colour theme"}
        title="Colour theme"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${look.button}`}
      >
        <Icon className="h-[18px] w-[18px]" aria-hidden />
      </button>

      {open && (
        <div
          id="theme-menu"
          role="menu"
          aria-label="Colour theme"
          onKeyDown={onMenuKey}
          style={place ? { left: place.left, width: place.width } : { visibility: "hidden" }}
          className={`absolute top-[calc(100%+0.5rem)] z-50 rounded-2xl p-1.5 shadow-lift ${look.panel}`}
        >
          {THEMES.map((t, i) => {
            const selected = t.id === theme;
            return (
              <button
                key={t.id}
                ref={(el) => {
                  items.current[i] = el;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                tabIndex={-1}
                onClick={() => choose(t.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${look.item} ${selected ? look.on : ""}`}
              >
                <span aria-hidden className={`relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border ${look.ring}`} style={{ background: t.swatch[0] }}>
                  <span className="absolute left-1.5 right-1.5 top-2 h-1.5 rounded-full" style={{ background: t.swatch[1] }} />
                  <span className="absolute bottom-2 left-1.5 h-1.5 w-4 rounded-full" style={{ background: t.swatch[2] }} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-medium ${look.name}`}>{t.name}</span>
                  <span className={`block text-[11.5px] leading-snug ${look.blurb}`}>{t.blurb}</span>
                </span>
                {selected && <Check className={`h-4 w-4 shrink-0 ${look.check}`} aria-hidden />}
              </button>
            );
          })}
        </div>
      )}

      <span role="status" aria-live="polite" className="sr-only">
        {announce}
      </span>
    </div>
  );
}
