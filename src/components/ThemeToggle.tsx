"use client";
import { Check, Flame, Moon, Palette, Sparkles, Sun, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_THEME, isTheme, THEME_KEY, THEMES, type ThemeId } from "@/lib/theme";

const ICONS: Record<ThemeId, LucideIcon> = { midnight: Moon, daylight: Sun, aurora: Sparkles, ember: Flame };

const nameOf = (id: ThemeId) => THEMES.find((t) => t.id === id)?.name ?? "";

function readTheme(): ThemeId {
  const v = document.documentElement.getAttribute("data-theme");
  return isTheme(v) ? v : DEFAULT_THEME;
}

/** Applies a theme to the page. `animate` fades the colours instead of snapping. */
function paint(id: ThemeId, animate: boolean) {
  const root = document.documentElement;
  if (animate) {
    root.classList.add("theme-transition");
    window.setTimeout(() => root.classList.remove("theme-transition"), 500);
  }
  root.setAttribute("data-theme", id);
  const chrome = THEMES.find((t) => t.id === id)?.chrome;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && chrome) meta.setAttribute("content", chrome);
}

/**
 * Theme menu button for the navigation bar. Keyboard: Enter, Space or Down opens it, arrows / Home / End move,
 * Enter or Space picks, Escape closes and returns focus. The choice is saved in localStorage and applied on the
 * next visit before the page paints (see THEME_INIT_SCRIPT in src/lib/theme.ts).
 */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeId | null>(null); // null until mounted, so the server and first client render match
  const [open, setOpen] = useState(false);
  const [announce, setAnnounce] = useState("");
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);

  // read what the init script applied, and keep other open tabs in step
  useEffect(() => {
    const current = readTheme();
    setTheme(current);
    paint(current, false);
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY && isTheme(e.newValue)) {
        paint(e.newValue, true);
        setTheme(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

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
    paint(id, true);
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
    <div ref={wrap} className="sm:relative">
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
        className="flex h-10 w-10 items-center justify-center rounded-xl text-navy-100 transition hover:bg-white/10 aria-expanded:bg-white/10"
      >
        <Icon className="h-[18px] w-[18px]" aria-hidden />
      </button>

      {open && (
        <div
          id="theme-menu"
          role="menu"
          aria-label="Colour theme"
          onKeyDown={onMenuKey}
          className="absolute inset-x-4 top-[4.25rem] z-50 rounded-2xl border border-white/10 bg-navy-900 p-1.5 shadow-lift sm:inset-x-auto sm:right-0 sm:top-[calc(100%+0.5rem)] sm:w-72"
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
                className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-white/10 ${selected ? "bg-white/[0.08]" : ""}`}
              >
                <span aria-hidden className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-white/15" style={{ background: t.swatch[0] }}>
                  <span className="absolute left-1.5 right-1.5 top-2 h-1.5 rounded-full" style={{ background: t.swatch[1] }} />
                  <span className="absolute bottom-2 left-1.5 h-1.5 w-4 rounded-full" style={{ background: t.swatch[2] }} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-white">{t.name}</span>
                  <span className="block text-[11.5px] leading-snug text-navy-300">{t.blurb}</span>
                </span>
                {selected && <Check className="h-4 w-4 shrink-0 text-sano-300" aria-hidden />}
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
